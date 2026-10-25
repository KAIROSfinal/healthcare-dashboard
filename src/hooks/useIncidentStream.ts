import { useState, useEffect, useCallback, useRef } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import {
  type IncidentWithAction,
  type DemoEmergencyType,
  GENERATE_DEMO_INCIDENT,
  DEFAULT_DEMO_INCIDENTS,
  getAutoAcceptDemos,
  setAutoAcceptDemos as persistAutoAcceptDemos,
  isDemoIncident,
} from '../services/DemoOrchestrator';

interface UseIncidentStreamProps {
  hospitalName?: string;
  onAutoAccept?: (incident: IncidentWithAction) => void;
}

// State Machine Order for monotonic progression
export const STATE_HIERARCHY: Record<string, number> = {
  PENDING: 1,
  REROUTED: 1,
  ACCEPTED: 2,
  EN_ROUTE: 3,
  ARRIVED: 4,
  COMPLETED: 5,
  RESOLVED: 6,
};

export function shouldDropIncomingState(
  currentState: string | undefined,
  currentEpoch: number | undefined,
  incomingState: string | undefined,
  incomingEpoch: number | undefined
): boolean {
  const currRank = currentState ? (STATE_HIERARCHY[currentState] || 0) : 0;
  const incomingRank = incomingState ? (STATE_HIERARCHY[incomingState] || 0) : 0;
  const currEp = currentEpoch || 0;
  const inEp = incomingEpoch || 0;

  return currRank > incomingRank || (currEp > 0 && inEp > 0 && inEp < currEp);
}

export function reconcileRestSnapshot(
  inMemoryList: IncidentWithAction[],
  restList: IncidentWithAction[]
): IncidentWithAction[] {
  const resultMap = new Map<string, IncidentWithAction>();

  restList.forEach((item) => {
    const key = item.id || item.incidentId || item.patientId;
    resultMap.set(key, item);
  });

  inMemoryList.forEach((inMem) => {
    const key = inMem.id || inMem.incidentId || inMem.patientId;
    const fromRest = resultMap.get(key);

    if (!fromRest) {
      if (inMem.status === 'COMPLETED' || inMem.status === 'RESOLVED') {
        return;
      }
      resultMap.set(key, inMem);
    } else {
      const inMemRank = inMem.status ? (STATE_HIERARCHY[inMem.status] || 0) : 0;
      const restRank = fromRest.status ? (STATE_HIERARCHY[fromRest.status] || 0) : 0;
      const inMemEpoch = inMem.updatedAtEpochMs || 0;

      // If in memory state is newer or further in lifecycle, preserve in-memory state
      if (inMemRank > restRank || inMemEpoch > (fromRest.updatedAtEpochMs || 0)) {
        resultMap.set(key, {
          ...fromRest,
          ...inMem,
        });
      }
    }
  });

  return Array.from(resultMap.values());
}

export function useIncidentStream({ hospitalName = 'Apollo Trauma Center', onAutoAccept }: UseIncidentStreamProps = {}) {
  const [liveIncidents, setLiveIncidents] = useState<IncidentWithAction[]>([]);
  const [demoIncidents, setDemoIncidents] = useState<IncidentWithAction[]>(DEFAULT_DEMO_INCIDENTS);
  const [autoAcceptDemos, setAutoAcceptState] = useState<boolean>(() => getAutoAcceptDemos());
  const autoAcceptRef = useRef(autoAcceptDemos);
  const onAutoAcceptRef = useRef(onAutoAccept);
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    autoAcceptRef.current = autoAcceptDemos;
    persistAutoAcceptDemos(autoAcceptDemos);
  }, [autoAcceptDemos]);

  useEffect(() => {
    onAutoAcceptRef.current = onAutoAccept;
  }, [onAutoAccept]);

  // State Machine Order for monotonic progression
  // Exported helpers used for monotonic checks and REST reconciliation

  // Initial fetch and reconnect reconciliation of active incidents from Supabase
  const fetchLiveIncidents = useCallback(async () => {
    const fetchStartEpoch = Date.now();
    try {
      const { data, error } = await supabase
        .from('EmergencyIncident')
        .select('id, patient_id, status, assigned_hospital_name, assigned_hospital_id, paramedic_id, latitude, longitude, triage_category, medical_notes, updated_at')
        .in('status', ['PENDING', 'ACCEPTED', 'EN_ROUTE', 'ARRIVED'])
        .order('createdAt', { ascending: false });

      if (!error && data) {
        const mapped: IncidentWithAction[] = data.map((row: any) => ({
          id: row.id,
          incidentId: row.id,
          patientId: row.patient_id,
          status: String(row.status || '').toUpperCase(),
          hospitalName: row.assigned_hospital_name || hospitalName,
          triageCategory: row.triage_category || 'GENERAL',
          medicalNotes: row.medical_notes,
          location: {
            lat: Number(row.latitude || 13.0604),
            lng: Number(row.longitude || 80.2496),
          },
          etaMinutes: 10,
          remainingSeconds: 600,
          targetArrivalEpochMs: Date.now() + 600 * 1000,
          updatedAtEpochMs: row.updated_at ? new Date(row.updated_at).getTime() : fetchStartEpoch,
        }));

        setLiveIncidents((prev) => {
          // RACE CONDITION GUARD:
          // Reconcile each item from REST snapshot against real-time updates received while in-flight
          return reconcileRestSnapshot(prev, mapped);
        });
      }
    } catch (err) {
      console.warn('[useIncidentStream] Error fetching initial live incidents:', err);
    }
  }, [hospitalName]);

  // Set up Supabase Realtime subscription
  useEffect(() => {
    void fetchLiveIncidents();

    if (channelRef.current) {
      void supabase.removeChannel(channelRef.current);
    }

    const channel = supabase
      .channel('dashboard-unified-incident-feed')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'EmergencyIncident' },
        (payload: any) => {
          const newRow = payload.new;
          if (!newRow) return;

          const incId = newRow.id;
          const newStatus = String(newRow.status || '').toUpperCase();
          const pId = newRow.patient_id;
          const notes = String(newRow.medical_notes || newRow.medicalNotes || '');
          const isDemoDispatch = isDemoIncident(newRow);

          // Auto-Accept simulated demo dispatches if toggle is enabled
          if (autoAcceptRef.current && newStatus === 'PENDING' && isDemoDispatch) {
            console.log(`⚡ [useIncidentStream] Auto-Accepting simulated incident: ${incId}`);
            if (onAutoAcceptRef.current) {
              onAutoAcceptRef.current({
                id: incId,
                incidentId: incId,
                patientId: pId,
                hospitalName: newRow.assigned_hospital_name || hospitalName,
                status: 'ACCEPTED',
                triageCategory: newRow.triage_category,
                medicalNotes: notes,
                is_demo: true,
                isDemo: true,
                location: {
                  lat: Number(newRow.latitude || 13.0604),
                  lng: Number(newRow.longitude || 80.2496),
                },
                etaMinutes: 10,
              });
            }
          }

          // Update live incident state with monotonic timestamp and state-machine checks
          setLiveIncidents((prev) => {
            const existingIndex = prev.findIndex((i) => (incId && (i.id === incId || i.incidentId === incId)) || (pId && i.patientId === pId));
            if (newStatus === 'COMPLETED' || newStatus === 'RESOLVED' || newStatus === 'CANCELLED') {
              return prev.filter((i) => i.id !== incId && i.incidentId !== incId && i.patientId !== pId);
            }

            const incomingEpoch = newRow.updated_at ? new Date(newRow.updated_at).getTime() : Date.now();

            if (existingIndex >= 0) {
              const curr = prev[existingIndex];
              const currEpoch = curr.updatedAtEpochMs || 0;

              // Monotonic guard: do not accept stale CDC updates that regress status or timestamp
              if (shouldDropIncomingState(curr.status, currEpoch, newStatus, incomingEpoch)) {
                console.warn(`[useIncidentStream] Dropped stale CDC update for ${incId}: current ${curr.status} (${currEpoch}) > incoming ${newStatus} (${incomingEpoch})`);
                return prev;
              }

              const clone = [...prev];
              clone[existingIndex] = {
                ...curr,
                status: newStatus,
                hospitalName: newRow.assigned_hospital_name || curr.hospitalName || hospitalName,
                triageCategory: newRow.triage_category || curr.triageCategory || 'GENERAL',
                medicalNotes: notes || curr.medicalNotes,
                location: {
                  lat: Number(newRow.latitude || curr.location.lat),
                  lng: Number(newRow.longitude || curr.location.lng),
                },
                action: (newStatus === 'ACCEPTED' || newStatus === 'EN_ROUTE' || newStatus === 'ARRIVED') ? 'Accepted' : curr.action,
                updatedAtEpochMs: incomingEpoch,
              };
              return clone;
            }

            const updatedIncident: IncidentWithAction = {
              id: incId,
              incidentId: incId,
              patientId: pId,
              status: newStatus,
              action: (newStatus === 'ACCEPTED' || newStatus === 'EN_ROUTE' || newStatus === 'ARRIVED') ? 'Accepted' : undefined,
              hospitalName: newRow.assigned_hospital_name || hospitalName,
              triageCategory: newRow.triage_category || 'GENERAL',
              medicalNotes: notes,
              location: {
                lat: Number(newRow.latitude || 13.0604),
                lng: Number(newRow.longitude || 80.2496),
              },
              etaMinutes: 10,
              remainingSeconds: 600,
              targetArrivalEpochMs: Date.now() + 600 * 1000,
              updatedAtEpochMs: incomingEpoch,
            };

            return [updatedIncident, ...prev];
          });
        },
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current);
      }
    };
  }, [fetchLiveIncidents, hospitalName]);

  const ingestSocketIncident = useCallback((raw: any) => {
    const eta = raw.etaMinutes ?? raw.eta_minutes ?? 5;
    const durationSeconds = Number(eta) * 60;
    const mappedIncident: IncidentWithAction = {
      id: String(raw.id || raw.incidentId || ''),
      incidentId: String(raw.id || raw.incidentId || ''),
      patientId: String(raw.patientId || raw.patient_id || 'UNKNOWN'),
      hospitalName: String(raw.hospitalName || hospitalName || 'Hospital'),
      etaMinutes: Number(eta),
      remainingSeconds: durationSeconds,
      targetArrivalEpochMs: Date.now() + durationSeconds * 1000,
      routeCoordinates: raw.routeCoordinates || [],
      triageCategory: String(raw.triageCategory || raw.triage_category || 'GENERAL'),
      medicalNotes: String(raw.medicalNotes || raw.medical_notes || 'None provided'),
      status: String(raw.status || 'PENDING'),
      location: {
        lat: Number(raw.latitude ?? raw.lat ?? raw.location?.lat ?? 0),
        lng: Number(raw.longitude ?? raw.lng ?? raw.location?.lng ?? 0),
      },
      updatedAtEpochMs: Date.now(),
    };

    setLiveIncidents((prev) => {
      const incId = mappedIncident.id;
      const pId = mappedIncident.patientId;
      const existing = prev.find((i) => (incId && (i.id === incId || i.incidentId === incId)) || (pId && i.patientId === pId));
      if (existing) {
        return prev.map((i) =>
          ((incId && (i.id === incId || i.incidentId === incId)) || (pId && i.patientId === pId))
            ? { ...i, ...mappedIncident }
            : i
        );
      }
      return [mappedIncident, ...prev];
    });
  }, [hospitalName]);

  const removeResolvedIncident = useCallback((incidentOrPatientId: string, secondaryId?: string) => {
    const shouldRemove = (i: IncidentWithAction) =>
      i.id === incidentOrPatientId ||
      i.incidentId === incidentOrPatientId ||
      i.patientId === incidentOrPatientId ||
      (secondaryId && (i.id === secondaryId || i.incidentId === secondaryId || i.patientId === secondaryId));

    setLiveIncidents((prev) => prev.filter((i) => !shouldRemove(i)));
    setDemoIncidents((prev) => prev.filter((i) => !shouldRemove(i)));
  }, []);

  const updateIncidentStatus = useCallback((incidentOrPatientId: string, targetStatus: string, extra?: Partial<IncidentWithAction>) => {
    const statusUpper = targetStatus.toUpperCase();
    if (statusUpper === 'COMPLETED' || statusUpper === 'RESOLVED') {
      removeResolvedIncident(incidentOrPatientId);
      return;
    }
    setLiveIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id === incidentOrPatientId || inc.incidentId === incidentOrPatientId || inc.patientId === incidentOrPatientId) {
          return {
            ...inc,
            ...extra,
            status: statusUpper,
            action: (statusUpper === 'ACCEPTED' || statusUpper === 'EN_ROUTE' || statusUpper === 'ARRIVED') ? 'Accepted' : inc.action,
            updatedAtEpochMs: Date.now(),
          };
        }
        return inc;
      })
    );
  }, [removeResolvedIncident]);

  const addDemoIncident = useCallback(
    (type: DemoEmergencyType = 'STEMI') => {
      const demo = GENERATE_DEMO_INCIDENT(type, hospitalName);
      setDemoIncidents((prev) => [demo, ...prev]);
      return demo;
    },
    [hospitalName],
  );

  const clearDemoIncidents = useCallback(() => {
    setDemoIncidents([]);
  }, []);

  const setAutoAcceptDemos = useCallback((enabled: boolean) => {
    setAutoAcceptState(enabled);
  }, []);

  // Unified incidents array: deduplicated combination of live and demo incidents
  const incidents: IncidentWithAction[] = (() => {
    const liveIds = new Set(liveIncidents.map((i) => i.id || i.incidentId));
    const uniqueDemos = demoIncidents.filter((d) => !liveIds.has(d.id || d.incidentId));
    return [...uniqueDemos, ...liveIncidents];
  })();

  return {
    incidents,
    liveIncidents,
    demoIncidents,
    setLiveIncidents,
    autoAcceptDemos,
    setAutoAcceptDemos,
    addDemoIncident,
    clearDemoIncidents,
    refreshIncidents: fetchLiveIncidents,
    ingestSocketIncident,
    updateIncidentStatus,
    removeResolvedIncident,
  };
}
