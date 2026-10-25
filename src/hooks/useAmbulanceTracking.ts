import { useEffect, useState, useRef, useCallback } from "react";
import type { Socket } from "socket.io-client";
import {
  AmbulanceDeduplicator,
  type AmbulanceLocation,
  type AmbulanceLocationMap,
  type LocationUpdatePayload,
  type DeduplicatorMetrics,
} from "../services/AmbulanceDeduplicator";
import { supabase } from "../lib/supabase";

export type { AmbulanceLocation, AmbulanceLocationMap, LocationUpdatePayload };

export interface UseAmbulanceTrackingOptions {
  enableSupabaseCdc?: boolean;
  maxTrackedEventIds?: number;
}

export function useAmbulanceTracking(
  socket: Socket | null,
  activePatientId?: string,
  activeIncidentId?: string,
  options: UseAmbulanceTrackingOptions = {}
) {
  const [liveAmbulances, setLiveAmbulances] = useState<AmbulanceLocationMap>({});
  const deduplicatorRef = useRef<AmbulanceDeduplicator>(
    new AmbulanceDeduplicator(options.maxTrackedEventIds || 1000)
  );

  const applyUpdate = useCallback((payload: LocationUpdatePayload) => {
    setLiveAmbulances((prev) => {
      const result = deduplicatorRef.current.processUpdate(prev, payload);
      if (result.accepted) {
        return result.nextMap;
      }
      return prev;
    });
  }, []);

  // Socket.IO Telemetry Subscription
  useEffect(() => {
    if (!socket) return;

    const handleSocketLocation = (data: any) => {
      if (!data) return;
      applyUpdate({
        ...data,
        source: 'socket',
        lat: Number(data.lat ?? data.latitude),
        lng: Number(data.lng ?? data.longitude),
      });
    };

    const handleTelemetryStream = (data: any) => {
      if (!data || !data.currentLocation) return;
      applyUpdate({
        patientId: data.patientId,
        incidentId: data.incidentId,
        hospitalId: data.hospitalId,
        lat: Number(data.currentLocation.latitude),
        lng: Number(data.currentLocation.longitude),
        heading: data.currentLocation.heading,
        speed: data.currentLocation.speed,
        timestampMs: data.timestampMs,
        seq: data.sequenceNumber ?? data.seq,
        source: 'socket',
      });
    };

    socket.on("AMBULANCE_LOCATION_UPDATE", handleSocketLocation);
    socket.on("HOSPITAL_TELEMETRY_TRACK_STREAM", handleTelemetryStream);

    if (activePatientId) {
      socket.on(`AMBULANCE_LOCATION_${activePatientId}`, handleSocketLocation);
    }
    if (activeIncidentId) {
      socket.on(`AMBULANCE_LOCATION_${activeIncidentId}`, handleSocketLocation);
    }

    return () => {
      socket.off("AMBULANCE_LOCATION_UPDATE", handleSocketLocation);
      socket.off("HOSPITAL_TELEMETRY_TRACK_STREAM", handleTelemetryStream);
      if (activePatientId) {
        socket.off(`AMBULANCE_LOCATION_${activePatientId}`, handleSocketLocation);
      }
      if (activeIncidentId) {
        socket.off(`AMBULANCE_LOCATION_${activeIncidentId}`, handleSocketLocation);
      }
    };
  }, [socket, activePatientId, activeIncidentId, applyUpdate]);

  // Supabase CDC Realtime Subscription (Dual-Dispatch Ingestion)
  useEffect(() => {
    if (!options.enableSupabaseCdc) return;

    const channel = supabase
      .channel('realtime-ambulance-tracking-cdc')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ambulances' },
        (payload: any) => {
          const row = payload.new;
          if (!row || !row.current_lat || !row.current_lng) return;

          applyUpdate({
            ambulanceId: row.id,
            patientId: row.current_patient_id,
            incidentId: row.current_incident_id,
            lat: Number(row.current_lat),
            lng: Number(row.current_lng),
            heading: row.heading ? Number(row.heading) : undefined,
            speed: row.speed ? Number(row.speed) : undefined,
            seq: row.version ?? row.sequence_number,
            updated_at: row.updated_at,
            eventId: `cdc_amb_${row.id}_${row.version || row.updated_at || Date.now()}`,
            source: 'supabase_cdc',
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [options.enableSupabaseCdc, applyUpdate]);

  const resetTracking = useCallback(() => {
    deduplicatorRef.current.reset();
    setLiveAmbulances({});
  }, []);

  const getMetrics = useCallback((): Readonly<DeduplicatorMetrics> => {
    return deduplicatorRef.current.getMetrics();
  }, []);

  return {
    liveAmbulances,
    setLiveAmbulances,
    applyUpdate,
    resetTracking,
    getMetrics,
    deduplicator: deduplicatorRef.current,
  };
}
