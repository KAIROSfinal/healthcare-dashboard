import { describe, it, expect, beforeEach } from 'vitest';
import {
  AmbulanceDeduplicator,
  type AmbulanceLocationMap,
  type LocationUpdatePayload,
} from './AmbulanceDeduplicator';

describe('AmbulanceDeduplicator - Real-Time Telemetry Deduplication & Synchronization Suite', () => {
  let deduplicator: AmbulanceDeduplicator;
  let state: AmbulanceLocationMap;

  beforeEach(() => {
    deduplicator = new AmbulanceDeduplicator();
    state = {};
  });

  // 1. Initial State
  it('1. accepts initial valid location and establishes baseline position', () => {
    const payload: LocationUpdatePayload = {
      patientId: 'patient-101',
      ambulanceId: 'amb-alpha',
      lat: 13.0827,
      lng: 80.2707,
      heading: 90,
      speed: 45,
      seq: 1,
      timestampMs: 1000,
      eventId: 'evt-001',
      source: 'socket',
    };

    const result = deduplicator.processUpdate(state, payload);

    expect(result.accepted).toBe(true);
    expect(result.reason).toBe('INITIAL_STATE_ACCEPTED');
    expect(result.nextMap['patient-101'].lat).toBe(13.0827);
    expect(result.nextMap['patient-101'].lng).toBe(80.2707);
    expect(result.nextMap['patient-101'].seq).toBe(1);
  });

  // 2. Exact Event ID Deduplication
  it('2. rejects duplicate eventId immediately and prevents state mutation', () => {
    const payload: LocationUpdatePayload = {
      patientId: 'patient-101',
      lat: 13.0827,
      lng: 80.2707,
      seq: 1,
      timestampMs: 1000,
      eventId: 'evt-unique-01',
    };

    const res1 = deduplicator.processUpdate(state, payload);
    state = res1.nextMap;

    // Send identical eventId again
    const res2 = deduplicator.processUpdate(state, {
      ...payload,
      lat: 13.0900, // even with different coords, duplicate eventId must be blocked
    });

    expect(res2.accepted).toBe(false);
    expect(res2.reason).toBe('DUPLICATE_EVENT_ID');
    expect(state['patient-101'].lat).toBe(13.0827); // remains at initial position
    expect(deduplicator.getMetrics().droppedDuplicateIdCount).toBe(1);
  });

  // 3. Monotonic Sequence Ordering (Ascending)
  it('3. accepts newer monotonic sequence numbers and advances vehicle position', () => {
    const p1: LocationUpdatePayload = {
      patientId: 'patient-101',
      lat: 13.0800,
      lng: 80.2700,
      seq: 1,
      timestampMs: 1000,
    };
    state = deduplicator.processUpdate(state, p1).nextMap;

    const p2: LocationUpdatePayload = {
      patientId: 'patient-101',
      lat: 13.0850,
      lng: 80.2750,
      seq: 2,
      timestampMs: 1500,
    };
    const res2 = deduplicator.processUpdate(state, p2);

    expect(res2.accepted).toBe(true);
    expect(res2.reason).toBe('NEWER_SEQUENCE_ACCEPTED');
    expect(res2.nextMap['patient-101'].lat).toBe(13.0850);
    expect(res2.nextMap['patient-101'].seq).toBe(2);
  });

  // 4. Out-of-Order Sequence Rejection (Regression Prevention)
  it('4. rejects out-of-order sequence (seq: 1 arriving after seq: 2) and prevents regression', () => {
    // Initial seq 1
    state = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0800,
      lng: 80.2700,
      seq: 1,
      timestampMs: 1000,
    }).nextMap;

    // Advanced seq 2
    state = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0900,
      lng: 80.2800,
      seq: 2,
      timestampMs: 2000,
    }).nextMap;

    // Stale delayed seq 1 arrives now
    const staleResult = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0750, // older regression coordinate
      lng: 80.2650,
      seq: 1,
      timestampMs: 1100,
    });

    expect(staleResult.accepted).toBe(false);
    expect(staleResult.reason).toContain('OUT_OF_ORDER_SEQUENCE');
    expect(state['patient-101'].lat).toBe(13.0900); // position remains at seq 2
    expect(deduplicator.getMetrics().droppedOutOfOrderSeqCount).toBe(1);
  });

  // 5. Duplicate Sequence Rejection
  it('5. rejects duplicate sequence numbers and suppresses state flicker', () => {
    state = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0800,
      lng: 80.2700,
      seq: 5,
      timestampMs: 5000,
    }).nextMap;

    const dupResult = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0810,
      lng: 80.2710,
      seq: 5, // duplicate sequence
      timestampMs: 5050,
    });

    expect(dupResult.accepted).toBe(false);
    expect(dupResult.reason).toContain('DUPLICATE_SEQUENCE');
    expect(state['patient-101'].lat).toBe(13.0800);
  });

  // 6. Robust Timestamp Fallback Ordering
  it('6. uses timestamp ordering when sequence is absent and accepts newer timestamp', () => {
    state = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0800,
      lng: 80.2700,
      timestampMs: 1000,
    }).nextMap;

    const res = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0850,
      lng: 80.2750,
      timestampMs: 2000,
    });

    expect(res.accepted).toBe(true);
    expect(res.reason).toBe('NEWER_TIMESTAMP_ACCEPTED');
    expect(res.nextMap['patient-101'].lat).toBe(13.0850);
  });

  // 7. Out-of-Order Timestamp Rejection
  it('7. rejects out-of-order timestamp (t=1000 arriving after t=2000) and preserves latest position', () => {
    state = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0900,
      lng: 80.2800,
      timestampMs: 2000,
    }).nextMap;

    const staleRes = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0700,
      lng: 80.2600,
      timestampMs: 1000, // delayed packet from earlier
    });

    expect(staleRes.accepted).toBe(false);
    expect(staleRes.reason).toContain('OUT_OF_ORDER_TIMESTAMP');
    expect(state['patient-101'].lat).toBe(13.0900);
    expect(deduplicator.getMetrics().droppedOutOfOrderTimestampCount).toBe(1);
  });

  // 8. Concurrent Dual-Dispatch Conflict Resolution (Socket.IO vs Supabase CDC)
  it('8. resolves identical timestamp dual-dispatch conflict in favor of higher priority Socket.IO', () => {
    // Current state from Socket.IO at t=3000
    state = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0888,
      lng: 80.2777,
      timestampMs: 3000,
      source: 'socket',
    }).nextMap;

    // Supabase CDC arrives with conflicting coordinates at the exact same timestamp t=3000
    const cdcRes = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0800,
      lng: 80.2700,
      timestampMs: 3000,
      source: 'supabase_cdc',
    });

    expect(cdcRes.accepted).toBe(false);
    expect(cdcRes.reason).toContain('DUPLICATE_TIMESTAMP_LOWER_PRIORITY');
    expect(state['patient-101'].lat).toBe(13.0888); // Socket.IO position preserved!
    expect(deduplicator.getMetrics().droppedDualDispatchConflictCount).toBe(1);
  });

  // 9. Coordinate Jitter & Redundant Render Suppression
  it('9. suppresses state mutation when stationary ambulance sends identical coordinates', () => {
    state = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0800,
      lng: 80.2700,
      heading: 0,
      speed: 0,
      timestampMs: 1000,
    }).nextMap;

    // Ambulance is stationary at red light, sends heartbeat update at t=2000
    const stationaryRes = deduplicator.processUpdate(state, {
      patientId: 'patient-101',
      lat: 13.0800,
      lng: 80.2700,
      heading: 0,
      speed: 0,
      timestampMs: 2000,
    });

    expect(stationaryRes.accepted).toBe(true);
    expect(stationaryRes.isPositionJitterSuppressed).toBe(true);
    // Unchanged map object reference prevents React component / Leaflet canvas re-rendering
    expect(stationaryRes.nextMap).toBe(state);
    expect(state['patient-101'].timestampMs).toBe(2000); // Heartbeat timestamp updated
    expect(deduplicator.getMetrics().suppressedJitterCount).toBe(1);
  });

  // 10. Replayed Batch Stream
  it('10. drops replayed past events without vehicle regression', () => {
    // Vehicle moves through seq 1, 2, 3, 4, 5
    for (let s = 1; s <= 5; s++) {
      state = deduplicator.processUpdate(state, {
        patientId: 'patient-101',
        lat: 13.0800 + s * 0.001,
        lng: 80.2700 + s * 0.001,
        seq: s,
        timestampMs: 1000 * s,
      }).nextMap;
    }

    expect(state['patient-101'].seq).toBe(5);
    expect(state['patient-101'].lat).toBeCloseTo(13.0850);

    // Stale batch replay: seq 1, 2, 3 re-delivered
    const replayedSeqs = [1, 2, 3];
    for (const rSeq of replayedSeqs) {
      const res = deduplicator.processUpdate(state, {
        patientId: 'patient-101',
        lat: 13.0800,
        lng: 80.2700,
        seq: rSeq,
        timestampMs: 1000 * rSeq,
      });
      expect(res.accepted).toBe(false);
      expect(res.reason).toContain('OUT_OF_ORDER_SEQUENCE');
    }

    // Current state unchanged at seq 5
    expect(state['patient-101'].seq).toBe(5);
    expect(state['patient-101'].lat).toBeCloseTo(13.0850);
  });

  // 11. Multi-Entity Isolation
  it('11. manages independent sequence tracking per ambulance entity', () => {
    state = deduplicator.processUpdate(state, {
      patientId: 'patient-A',
      lat: 13.0100,
      lng: 80.2100,
      seq: 10,
      timestampMs: 10000,
    }).nextMap;

    state = deduplicator.processUpdate(state, {
      patientId: 'patient-B',
      lat: 13.0500,
      lng: 80.2500,
      seq: 1, // lower sequence than A, but valid for B!
      timestampMs: 2000,
    }).nextMap;

    expect(state['patient-A'].seq).toBe(10);
    expect(state['patient-B'].seq).toBe(1);
    expect(state['patient-A'].lat).toBe(13.0100);
    expect(state['patient-B'].lat).toBe(13.0500);
  });
});
