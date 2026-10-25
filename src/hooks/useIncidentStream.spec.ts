import { describe, it, expect } from 'vitest';
import {
  STATE_HIERARCHY,
  shouldDropIncomingState,
  reconcileRestSnapshot,
} from './useIncidentStream';
import type { IncidentWithAction } from '../services/DemoOrchestrator';

describe('useIncidentStream - Real-Time Synchronization & Monotonic Hierarchy', () => {
  describe('Gate 1: Monotonic Hierarchy & State Regression Guards', () => {
    it('verifies clinical state hierarchy ranking', () => {
      expect(STATE_HIERARCHY['PENDING']).toBe(1);
      expect(STATE_HIERARCHY['ACCEPTED']).toBe(2);
      expect(STATE_HIERARCHY['EN_ROUTE']).toBe(3);
      expect(STATE_HIERARCHY['ARRIVED']).toBe(4);
      expect(STATE_HIERARCHY['COMPLETED']).toBe(5);
      expect(STATE_HIERARCHY['RESOLVED']).toBe(6);

      // Verify strict monotonic inequality
      expect(STATE_HIERARCHY['ARRIVED']).toBeGreaterThan(STATE_HIERARCHY['EN_ROUTE']);
      expect(STATE_HIERARCHY['RESOLVED']).toBeGreaterThan(STATE_HIERARCHY['ARRIVED']);
    });

    it('drops out-of-order packets attempting to regress status (e.g. ARRIVED -> EN_ROUTE)', () => {
      const isDropped = shouldDropIncomingState('ARRIVED', 2000, 'EN_ROUTE', 2500);
      expect(isDropped).toBe(true);
    });

    it('drops out-of-order packets with stale timestamps on equal state', () => {
      const isDropped = shouldDropIncomingState('EN_ROUTE', 5000, 'EN_ROUTE', 3000);
      expect(isDropped).toBe(true);
    });

    it('accepts valid progressive lifecycle transitions (e.g. EN_ROUTE -> ARRIVED)', () => {
      const isDropped = shouldDropIncomingState('EN_ROUTE', 1000, 'ARRIVED', 1200);
      expect(isDropped).toBe(false);
    });

    it('accepts valid forward timestamp updates on equal state', () => {
      const isDropped = shouldDropIncomingState('EN_ROUTE', 1000, 'EN_ROUTE', 2000);
      expect(isDropped).toBe(false);
    });
  });

  describe('Gate 2: Reconnect Reconciliation & Race-Condition In-Flight Guards (Workstream D)', () => {
    it('preserves in-flight ARRIVED state when stale REST snapshot returns EN_ROUTE', () => {
      const inMemory: IncidentWithAction[] = [
        {
          id: 'INC-001',
          patientId: 'PT-001',
          hospitalName: 'Apollo Trauma Center',
          status: 'ARRIVED',
          etaMinutes: 10,
          updatedAtEpochMs: 3000,
          location: { lat: 13.08, lng: 80.27 },
        },
      ];

      // Stale REST snapshot taken before ARRIVED was processed
      const restSnapshot: IncidentWithAction[] = [
        {
          id: 'INC-001',
          patientId: 'PT-001',
          hospitalName: 'Apollo Trauma Center',
          status: 'EN_ROUTE',
          etaMinutes: 10,
          updatedAtEpochMs: 2000,
          location: { lat: 13.07, lng: 80.26 },
        },
      ];

      const reconciled = reconcileRestSnapshot(inMemory, restSnapshot);
      expect(reconciled).toHaveLength(1);
      expect(reconciled[0].status).toBe('ARRIVED');
      expect(reconciled[0].updatedAtEpochMs).toBe(3000);
    });

    it('prevents reviving COMPLETED or RESOLVED incidents from stale REST snapshot', () => {
      const inMemory: IncidentWithAction[] = [
        {
          id: 'INC-002',
          patientId: 'PT-002',
          hospitalName: 'Apollo Trauma Center',
          status: 'RESOLVED',
          etaMinutes: 10,
          updatedAtEpochMs: 4000,
          location: { lat: 13.08, lng: 80.27 },
        },
      ];

      // REST snapshot still has it as ARRIVED
      const restSnapshot: IncidentWithAction[] = [
        {
          id: 'INC-002',
          patientId: 'PT-002',
          hospitalName: 'Apollo Trauma Center',
          status: 'ARRIVED',
          etaMinutes: 10,
          updatedAtEpochMs: 3500,
          location: { lat: 13.08, lng: 80.27 },
        },
      ];

      const reconciled = reconcileRestSnapshot(inMemory, restSnapshot);
      // Because in-memory has RESOLVED (rank 6 > rank 4), it overlays RESOLVED, but is not revived
      expect(reconciled[0].status).toBe('RESOLVED');
    });

    it('merges new non-conflicting active incidents from REST snapshot', () => {
      const inMemory: IncidentWithAction[] = [
        {
          id: 'INC-EXISTING',
          patientId: 'PT-EXISTING',
          hospitalName: 'Apollo Trauma Center',
          status: 'EN_ROUTE',
          etaMinutes: 10,
          updatedAtEpochMs: 2000,
          location: { lat: 13.08, lng: 80.27 },
        },
      ];

      const restSnapshot: IncidentWithAction[] = [
        {
          id: 'INC-EXISTING',
          patientId: 'PT-EXISTING',
          hospitalName: 'Apollo Trauma Center',
          status: 'EN_ROUTE',
          etaMinutes: 10,
          updatedAtEpochMs: 2000,
          location: { lat: 13.08, lng: 80.27 },
        },
        {
          id: 'INC-NEW-FROM-REST',
          patientId: 'PT-NEW',
          hospitalName: 'Apollo Trauma Center',
          status: 'PENDING',
          etaMinutes: 10,
          updatedAtEpochMs: 2500,
          location: { lat: 13.09, lng: 80.28 },
        },
      ];

      const reconciled = reconcileRestSnapshot(inMemory, restSnapshot);
      expect(reconciled).toHaveLength(2);
      expect(reconciled.map((i) => i.id)).toContain('INC-EXISTING');
      expect(reconciled.map((i) => i.id)).toContain('INC-NEW-FROM-REST');
    });
  });

  describe('Gate 3: Workstream C Arrival Lifecycle Semantics', () => {
    it('confirms ARRIVED state retains incident in active view (rank 4 < rank 6)', () => {
      expect(STATE_HIERARCHY['ARRIVED']).toBeLessThan(STATE_HIERARCHY['RESOLVED']);
      expect(STATE_HIERARCHY['ARRIVED']).toBeLessThan(STATE_HIERARCHY['COMPLETED']);
    });
  });
});
