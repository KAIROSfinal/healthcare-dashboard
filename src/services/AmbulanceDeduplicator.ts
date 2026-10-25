/**
 * KAIROS Real-Time Telemetry & Event Deduplication Engine
 *
 * Implements deterministic event-ordering, duplicate suppression, and
 * out-of-order rejection across Socket.IO and Supabase CDC streams.
 *
 * Ordering Strategy:
 * 1. Authoritative Sequence / Version numbers (seq, version, sequenceNumber) are evaluated first.
 *    Any event with seq <= current accepted seq is rejected as a duplicate or out-of-order regression.
 * 2. If sequence IDs are absent, a robust timestamp-based tie-breaker is applied.
 *    Any event with timestampMs < current accepted timestampMs is rejected as a stale/delayed frame.
 * 3. Concurrent events at identical timestamps (e.g. Socket.IO vs Supabase CDC dual-dispatch)
 *    are resolved deterministically using stream priority:
 *    Socket.IO (low-latency primary) > Supabase CDC > manual.
 * 4. Coordinate stability: If an update carries identical coordinates to the current state,
 *    state mutations are suppressed to prevent map marker flickering and unnecessary React re-renders.
 */

export interface AmbulanceLocation {
  lat: number;
  lng: number;
  heading?: number;
  speed?: number;
  incidentId?: string;
  patientId?: string;
  hospitalId?: string;
  ambulanceId?: string;
  seq?: number;
  version?: number;
  timestampMs: number;
  eventId?: string;
  source?: 'socket' | 'supabase_cdc' | 'manual';
}

export interface AmbulanceLocationMap {
  [patientOrIncidentId: string]: AmbulanceLocation;
}

export interface LocationUpdatePayload {
  incidentId?: string;
  patientId?: string;
  hospitalId?: string;
  ambulanceId?: string;
  lat: number;
  lng: number;
  heading?: number;
  speed?: number;
  seq?: number;
  version?: number;
  sequenceNumber?: number;
  timestamp?: string | number;
  timestampMs?: number;
  recordedAt?: string | number;
  createdAt?: string | number;
  created_at?: string | number;
  updatedAt?: string | number;
  updated_at?: string | number;
  eventId?: string;
  id?: string;
  source?: 'socket' | 'supabase_cdc' | 'manual';
}

export type RejectionReason =
  | 'INVALID_COORDINATES'
  | 'DUPLICATE_EVENT_ID'
  | 'OUT_OF_ORDER_SEQUENCE'
  | 'DUPLICATE_SEQUENCE'
  | 'OUT_OF_ORDER_TIMESTAMP'
  | 'DUPLICATE_TIMESTAMP_LOWER_PRIORITY'
  | 'IDENTICAL_COORDINATES_SUPPRESSED';

export interface DeduplicationResult {
  accepted: boolean;
  reason: string;
  entityKey: string;
  nextMap: AmbulanceLocationMap;
  location?: AmbulanceLocation;
  isPositionJitterSuppressed?: boolean;
}

export interface DeduplicatorMetrics {
  totalReceived: number;
  acceptedCount: number;
  droppedDuplicateIdCount: number;
  droppedOutOfOrderSeqCount: number;
  droppedOutOfOrderTimestampCount: number;
  droppedDualDispatchConflictCount: number;
  suppressedJitterCount: number;
}

const SOURCE_PRIORITY: Record<'socket' | 'supabase_cdc' | 'manual', number> = {
  socket: 3,        // Lowest latency, primary active stream
  supabase_cdc: 2,  // High-fidelity DB replication stream
  manual: 1,        // Local fallback / simulation
};

const COORD_EPSILON = 1e-6; // ~0.1 meter resolution

export function parseTimestampToMs(val?: string | number | null): number {
  if (val === undefined || val === null) return Date.now();
  if (typeof val === 'number') {
    // If seconds epoch (e.g. 1.7e9), convert to ms
    return val < 1e11 ? val * 1000 : val;
  }
  const parsed = new Date(val).getTime();
  return Number.isFinite(parsed) ? parsed : Date.now();
}

export class AmbulanceDeduplicator {
  private processedEventIds = new Set<string>();
  private eventIdRingBuffer: string[] = [];
  private readonly maxTrackedEventIds: number;

  private metrics: DeduplicatorMetrics = {
    totalReceived: 0,
    acceptedCount: 0,
    droppedDuplicateIdCount: 0,
    droppedOutOfOrderSeqCount: 0,
    droppedOutOfOrderTimestampCount: 0,
    droppedDualDispatchConflictCount: 0,
    suppressedJitterCount: 0,
  };

  constructor(maxTrackedEventIds: number = 1000) {
    this.maxTrackedEventIds = maxTrackedEventIds;
  }

  public getMetrics(): Readonly<DeduplicatorMetrics> {
    return { ...this.metrics };
  }

  public reset(): void {
    this.processedEventIds.clear();
    this.eventIdRingBuffer = [];
    this.metrics = {
      totalReceived: 0,
      acceptedCount: 0,
      droppedDuplicateIdCount: 0,
      droppedOutOfOrderSeqCount: 0,
      droppedOutOfOrderTimestampCount: 0,
      droppedDualDispatchConflictCount: 0,
      suppressedJitterCount: 0,
    };
  }

  private recordEventId(id: string): void {
    if (this.processedEventIds.has(id)) return;
    this.processedEventIds.add(id);
    this.eventIdRingBuffer.push(id);
    if (this.eventIdRingBuffer.length > this.maxTrackedEventIds) {
      const oldest = this.eventIdRingBuffer.shift();
      if (oldest) this.processedEventIds.delete(oldest);
    }
  }

  /**
   * Processes an incoming ambulance location payload against current state.
   * Returns whether the update was accepted and the updated location map.
   */
  public processUpdate(
    currentMap: AmbulanceLocationMap,
    payload: LocationUpdatePayload
  ): DeduplicationResult {
    this.metrics.totalReceived++;

    // 1. Basic Coordinate Validation
    if (
      !payload ||
      payload.lat === undefined ||
      payload.lat === null ||
      payload.lng === undefined ||
      payload.lng === null ||
      !Number.isFinite(payload.lat) ||
      !Number.isFinite(payload.lng)
    ) {
      return {
        accepted: false,
        reason: 'INVALID_COORDINATES',
        entityKey: '',
        nextMap: currentMap,
      };
    }

    const primaryKey = payload.patientId || payload.incidentId || payload.ambulanceId;
    if (!primaryKey) {
      return {
        accepted: false,
        reason: 'INVALID_COORDINATES',
        entityKey: '',
        nextMap: currentMap,
      };
    }

    // 2. Exact Event ID Deduplication
    const eventId = payload.eventId || payload.id;
    if (eventId && this.processedEventIds.has(eventId)) {
      this.metrics.droppedDuplicateIdCount++;
      return {
        accepted: false,
        reason: 'DUPLICATE_EVENT_ID',
        entityKey: primaryKey,
        nextMap: currentMap,
      };
    }

    const currentLoc = currentMap[primaryKey];
    const incomingSeq = payload.seq ?? payload.version ?? payload.sequenceNumber;
    const incomingTimestampMs =
      payload.timestampMs ??
      parseTimestampToMs(
        payload.timestamp ??
        payload.recordedAt ??
        payload.createdAt ??
        payload.created_at ??
        payload.updatedAt ??
        payload.updated_at
      );
    const incomingSource = payload.source || 'socket';

    // 3. If no existing state, accept unconditionally as initial position
    if (!currentLoc) {
      if (eventId) this.recordEventId(eventId);
      this.metrics.acceptedCount++;

      const newLoc: AmbulanceLocation = {
        lat: payload.lat,
        lng: payload.lng,
        heading: payload.heading,
        speed: payload.speed,
        incidentId: payload.incidentId,
        patientId: payload.patientId,
        hospitalId: payload.hospitalId,
        ambulanceId: payload.ambulanceId,
        seq: incomingSeq,
        version: incomingSeq,
        timestampMs: incomingTimestampMs,
        eventId,
        source: incomingSource,
      };

      const next = { ...currentMap };
      if (payload.patientId) next[payload.patientId] = newLoc;
      if (payload.incidentId) next[payload.incidentId] = newLoc;
      if (payload.ambulanceId) next[payload.ambulanceId] = newLoc;

      return {
        accepted: true,
        reason: 'INITIAL_STATE_ACCEPTED',
        entityKey: primaryKey,
        nextMap: next,
        location: newLoc,
      };
    }

    // 4. Primary Ordering Strategy: Monotonic Sequence Number
    const currentSeq = currentLoc.seq ?? currentLoc.version;
    if (incomingSeq !== undefined && currentSeq !== undefined) {
      if (incomingSeq < currentSeq) {
        this.metrics.droppedOutOfOrderSeqCount++;
        return {
          accepted: false,
          reason: `OUT_OF_ORDER_SEQUENCE: Incoming seq ${incomingSeq} < current seq ${currentSeq}`,
          entityKey: primaryKey,
          nextMap: currentMap,
        };
      }
      if (incomingSeq === currentSeq) {
        this.metrics.droppedDuplicateIdCount++;
        return {
          accepted: false,
          reason: `DUPLICATE_SEQUENCE: Seq ${incomingSeq} already accepted`,
          entityKey: primaryKey,
          nextMap: currentMap,
        };
      }
      // incomingSeq > currentSeq -> Proceed to position check & acceptance
    } else {
      // 5. Fallback Ordering Strategy: Robust Timestamp-Based Tie-Breaker
      const currentTimestampMs = currentLoc.timestampMs;

      if (incomingTimestampMs < currentTimestampMs) {
        this.metrics.droppedOutOfOrderTimestampCount++;
        return {
          accepted: false,
          reason: `OUT_OF_ORDER_TIMESTAMP: Incoming timestamp ${incomingTimestampMs} < current ${currentTimestampMs}`,
          entityKey: primaryKey,
          nextMap: currentMap,
        };
      }

      if (incomingTimestampMs === currentTimestampMs) {
        const isCoordsIdentical =
          Math.abs(payload.lat - currentLoc.lat) < COORD_EPSILON &&
          Math.abs(payload.lng - currentLoc.lng) < COORD_EPSILON;

        if (isCoordsIdentical) {
          this.metrics.suppressedJitterCount++;
          return {
            accepted: false,
            reason: 'IDENTICAL_COORDINATES_SUPPRESSED',
            entityKey: primaryKey,
            nextMap: currentMap,
            isPositionJitterSuppressed: true,
          };
        }

        // Dual-dispatch tie-breaker: Compare source stream priority
        const currentSourcePriority = SOURCE_PRIORITY[currentLoc.source || 'socket'];
        const incomingSourcePriority = SOURCE_PRIORITY[incomingSource];

        if (incomingSourcePriority < currentSourcePriority) {
          this.metrics.droppedDualDispatchConflictCount++;
          return {
            accepted: false,
            reason: `DUPLICATE_TIMESTAMP_LOWER_PRIORITY: Source ${incomingSource} yields to current ${currentLoc.source}`,
            entityKey: primaryKey,
            nextMap: currentMap,
          };
        }
      }
    }

    // 6. Suppress Redundant Rendering if Coordinates and Direction are Identical
    const isStationaryIdentical =
      Math.abs(payload.lat - currentLoc.lat) < COORD_EPSILON &&
      Math.abs(payload.lng - currentLoc.lng) < COORD_EPSILON &&
      payload.heading === currentLoc.heading &&
      payload.speed === currentLoc.speed;

    if (isStationaryIdentical && incomingSeq === undefined) {
      // Update timestamp / heartbeat without mutating location object reference
      currentLoc.timestampMs = incomingTimestampMs;
      this.metrics.suppressedJitterCount++;
      if (eventId) this.recordEventId(eventId);
      return {
        accepted: true,
        reason: 'HEARTBEAT_ACCEPTED_COORDINATES_UNCHANGED',
        entityKey: primaryKey,
        nextMap: currentMap, // Unmutated map reference prevents React re-render
        location: currentLoc,
        isPositionJitterSuppressed: true,
      };
    }

    // 7. Accept Update
    if (eventId) this.recordEventId(eventId);
    this.metrics.acceptedCount++;

    const updatedLoc: AmbulanceLocation = {
      lat: payload.lat,
      lng: payload.lng,
      heading: payload.heading ?? currentLoc.heading,
      speed: payload.speed ?? currentLoc.speed,
      incidentId: payload.incidentId ?? currentLoc.incidentId,
      patientId: payload.patientId ?? currentLoc.patientId,
      hospitalId: payload.hospitalId ?? currentLoc.hospitalId,
      ambulanceId: payload.ambulanceId ?? currentLoc.ambulanceId,
      seq: incomingSeq ?? (currentLoc.seq !== undefined ? currentLoc.seq + 1 : undefined),
      version: incomingSeq ?? currentLoc.version,
      timestampMs: incomingTimestampMs,
      eventId,
      source: incomingSource,
    };

    const next = { ...currentMap };
    if (payload.patientId || currentLoc.patientId) {
      next[(payload.patientId || currentLoc.patientId)!] = updatedLoc;
    }
    if (payload.incidentId || currentLoc.incidentId) {
      next[(payload.incidentId || currentLoc.incidentId)!] = updatedLoc;
    }
    if (payload.ambulanceId || currentLoc.ambulanceId) {
      next[(payload.ambulanceId || currentLoc.ambulanceId)!] = updatedLoc;
    }

    return {
      accepted: true,
      reason: incomingSeq !== undefined ? 'NEWER_SEQUENCE_ACCEPTED' : 'NEWER_TIMESTAMP_ACCEPTED',
      entityKey: primaryKey,
      nextMap: next,
      location: updatedLoc,
    };
  }
}
