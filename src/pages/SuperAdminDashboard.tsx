import { useEffect, useState, useRef, lazy, Suspense } from "react";
import { createSocket } from "../services/socket";
import type { Socket } from "socket.io-client";
import { supabase } from "../lib/supabase";
const SuperAdminMap = lazy(() => import("../features/fleet-tracking/SuperAdminMap"));

interface GlobalIncident {
  patientId: string;
  hospitalName: string;
  status: string;
  etaMinutes: number | null;
  location: { lat: number; lng: number };
  routeCoordinates?: [number, number][];
}

interface HospitalCapacity {
  id: string;
  name: string;
  available_beds: number;
  total_beds: number;
}

export default function SuperAdminDashboard() {
  const [incidents, setIncidents] = useState<GlobalIncident[]>([]);
  const [hospitals, setHospitals] = useState<HospitalCapacity[]>([]);
  const [liveAmbulances, setLiveAmbulances] = useState<
    Record<string, { lat: number; lng: number; heading?: number }>
  >({});

  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const fetchGlobalState = async () => {
      const { data: hospitalData } = await supabase.from("hospitals").select("*");
      if (hospitalData) setHospitals(hospitalData as HospitalCapacity[]);

      const { data: incidentData } = await supabase
        .from("EmergencyIncident")
        .select("*")
        .eq("status", "PENDING");

      if (incidentData) {
        const mapped: GlobalIncident[] = incidentData.map(
          (inc: Record<string, unknown>) => ({
            patientId: (inc.patientId ?? inc.patient_id ?? "UNKNOWN") as string,
            hospitalName: (inc.assigned_hospital_name ?? "Facility") as string,
            status: (inc.status ?? "PENDING") as string,
            etaMinutes: (inc.etaMinutes ?? inc.eta_minutes ?? 5) as number,
            location: {
              lat: (inc.latitude ?? inc.lat ?? 13.0827) as number,
              lng: (inc.longitude ?? inc.lng ?? 80.2707) as number,
            },
            routeCoordinates: (inc.routeCoordinates || []) as [number, number][],
          })
        );
        setIncidents(mapped);
      }
    };
    fetchGlobalState();
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    const socket = createSocket(token);
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("JOIN_SUPER_ADMIN");
    });

    const handleGlobalEmergency = (incident: GlobalIncident) => {
      setIncidents((prev) => [incident, ...prev]);
    };

    const handleGlobalTelemetry = (payload: {
      patientId: string;
      lat: number;
      lng: number;
      heading?: number;
    }) => {
      setLiveAmbulances((prev) => ({
        ...prev,
        [payload.patientId]: {
          lat: payload.lat,
          lng: payload.lng,
          heading: payload.heading,
        },
      }));
    };

    socket.on("GLOBAL_EMERGENCY_BROADCAST", handleGlobalEmergency);
    socket.on("GLOBAL_AMBULANCE_LOCATION_UPDATE", handleGlobalTelemetry);

    return () => {
      socket.off("GLOBAL_EMERGENCY_BROADCAST", handleGlobalEmergency);
      socket.off("GLOBAL_AMBULANCE_LOCATION_UPDATE", handleGlobalTelemetry);
      socket.disconnect();
    };
  }, []);

  const totalBedsAvailable = hospitals.reduce(
    (acc, h) => acc + Number(h.available_beds || 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-900 p-8 text-white">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <span className="rounded bg-red-600 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
            🛡️ Command Center Mode
          </span>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-100">
            KAIROS Global Super Admin Dispatch
          </h1>
          <p className="text-slate-400">
            Multi-facility oversight and real-time fleet telemetry
          </p>
        </div>
        <div className="flex gap-4">
          <div className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Regional Bed Pool
            </p>
            <p className="text-2xl font-bold text-blue-400">
              {totalBedsAvailable} Beds Available
            </p>
          </div>
        </div>
      </div>

      <div className="mb-8 overflow-hidden rounded-2xl border border-slate-700 bg-slate-800 shadow-xl">
        <Suspense
          fallback={
            <div className="flex h-96 w-full items-center justify-center bg-slate-800 text-slate-400">
              <div className="flex items-center space-x-2 text-sm font-medium">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                <span>Loading Regional Fleet Radar...</span>
              </div>
            </div>
          }
        >
          <SuperAdminMap emergencies={incidents} liveAmbulances={liveAmbulances} />
        </Suspense>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {hospitals.map((h) => (
          <div
            key={h.id}
            className="rounded-xl border border-slate-700 bg-slate-800 p-6 shadow"
          >
            <h3 className="text-lg font-bold text-slate-100">{h.name}</h3>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm text-slate-400">Capacity Status</span>
              <span className="rounded-full bg-blue-500/20 px-3 py-1 font-mono text-sm font-semibold text-blue-400">
                {h.available_beds} Open Beds
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}