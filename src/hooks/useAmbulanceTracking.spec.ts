import { describe, it, expect } from 'vitest';
import { AmbulanceDeduplicator } from '../services/AmbulanceDeduplicator';

describe('useAmbulanceTracking - Hook Logic & Deduplication Integration', () => {
  it('instantiates AmbulanceDeduplicator and tracks lifecycle events', () => {
    const deduplicator = new AmbulanceDeduplicator(500);
    expect(deduplicator.getMetrics().totalReceived).toBe(0);

    let map = {};
    const res1 = deduplicator.processUpdate(map, {
      patientId: 'patient-test',
      lat: 13.0827,
      lng: 80.2707,
      seq: 1,
      source: 'socket',
    });
    map = res1.nextMap;

    expect(res1.accepted).toBe(true);
    expect(deduplicator.getMetrics().acceptedCount).toBe(1);

    // Duplicate socket emission
    const res2 = deduplicator.processUpdate(map, {
      patientId: 'patient-test',
      lat: 13.0827,
      lng: 80.2707,
      seq: 1,
      source: 'socket',
    });

    expect(res2.accepted).toBe(false);
    expect(deduplicator.getMetrics().droppedDuplicateIdCount).toBe(1);
    expect(deduplicator.getMetrics().acceptedCount).toBe(1);
  });
});
