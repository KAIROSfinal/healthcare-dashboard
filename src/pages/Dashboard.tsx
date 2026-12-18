// filepath: F:\Work\Projects\KAIROS\healthcare-dashboard\src\pages\Dashboard.tsx
import { useEffect, useState, useCallback, useMemo, memo, useRef, lazy, Suspense } from "react";
import { createSocket } from "../services/socket";
import type { Socket } from "socket.io-client";
import type { EmergencyIncident } from "../types/emergency";
const EmergencyMap = lazy(() => import("../features/fleet-tracking/EmergencyMap"));
const FleetHeatmap = lazy(() => import("../features/fleet-tracking/FleetHeatmap"));
const TelemetryReplayModal = lazy(() => import("../components/TelemetryReplayModal"));
import { useIncidentStream } from "../hooks/useIncidentStream";
import { useAmbulanceTracking } from "../hooks/useAmbulanceTracking";
import ResourceChecklistPanel from "../components/ResourceChecklistPanel";

// Core Telemetry & Diagnostics
import LiveEcgMonitor from "../features/clinical-telemetry/LiveEcgMonitor";
import LiveMedicationLedger from "../features/clinical-telemetry/LiveMedicationLedger";
import LivePocusViewer from "../features/clinical-telemetry/LivePocusViewer";
import LiveShockIndexMonitor from "../features/clinical-telemetry/LiveShockIndexMonitor";
import LiveStrokeMonitor from "../features/clinical-telemetry/LiveStrokeMonitor";
import LiveVentilatorMonitor from "../features/clinical-telemetry/LiveVentilatorMonitor";
import LiveBloodProductMonitor from "../features/clinical-telemetry/LiveBloodProductMonitor";
import LiveAbgMonitor from "../features/clinical-telemetry/LiveAbgMonitor";

// 25 Modular Clinical Domain Monitors
import LiveBurnResuscitationTile from "../features/clinical-telemetry/LiveBurnResuscitationTile";
import LivePediatricBroselowTile from "../features/clinical-telemetry/LivePediatricBroselowTile";
import LiveTbiProtocolTile from "../features/clinical-telemetry/LiveTbiProtocolTile";
import LiveThermoregulationTile from "../features/clinical-telemetry/LiveThermoregulationTile";
import LiveObstetricTile from "../features/clinical-telemetry/LiveObstetricTile";
import LiveToxicologyTile from "../features/clinical-telemetry/LiveToxicologyTile";
import LiveSepsisPressorTile from "../features/clinical-telemetry/LiveSepsisPressorTile";
import LiveBehavioralCrisisTile from "../features/clinical-telemetry/LiveBehavioralCrisisTile";
import LiveThoracicDecompressionTile from "../features/clinical-telemetry/LiveThoracicDecompressionTile";
import LiveAcsCathLabTile from "../features/clinical-telemetry/LiveAcsCathLabTile";
import LiveAnaphylaxisAirwayTile from "../features/clinical-telemetry/LiveAnaphylaxisAirwayTile";
import LiveReboaTile from "../features/clinical-telemetry/LiveReboaTile";
import LiveLvadEcmocTile from "../features/clinical-telemetry/LiveLvadEcmocTile";
import LivePulmonaryEmbolismTile from "../features/clinical-telemetry/LivePulmonaryEmbolismTile";
import LiveDkaHhsTile from "../features/clinical-telemetry/LiveDkaHhsTile";
import LiveStatusEpilepticusTile from "../features/clinical-telemetry/LiveStatusEpilepticusTile";
import LiveHyperkalemiaTile from "../features/clinical-telemetry/LiveHyperkalemiaTile";
import LiveScapeAdhfTile from "../features/clinical-telemetry/LiveScapeAdhfTile";
import LiveEndocrineCrisisTile from "../features/clinical-telemetry/LiveEndocrineCrisisTile";
import LiveDrowningTile from "../features/clinical-telemetry/LiveDrowningTile";
import LiveMciCbrnTile from "../features/clinical-telemetry/LiveMciCbrnTile";
import LiveExtremityBlastTile from "../features/clinical-telemetry/LiveExtremityBlastTile";
import LiveSpineExtricationTile from "../features/clinical-telemetry/LiveSpineExtricationTile";

import TraumaBayReadinessModal from "../components/TraumaBayReadinessModal";
import LiveTeleTriageModal from "../components/LiveTeleTriageModal";
import { supabase } from "../lib/supabase";
import { soundService } from "../services/audio";
import type { ClinicalAuditRecord } from "../services/pdfService";
import { decryptTelemetryPayload } from "../utils/phiDecryptor";
import { isDemoIncident, type DemoEmergencyType } from "../services/DemoOrchestrator";
import { api } from "../services/api";
import TopCommandBar, { type DashboardView } from "../components/TopCommandBar";

type IncidentAction = "Accepted" | "Rejected";

interface IncidentWithAction extends EmergencyIncident {
  action?: IncidentAction;
  remainingSeconds?: number;
  targetArrivalEpochMs?: number;
  routeCoordinates?: [number, number][];
  triageCategory?: string;
  medicalNotes?: string;
}

interface RawIncidentPayload {
  id?: string;
  patientId?: string;
  patient_id?: string;
  assigned_hospital_name?: string;
  hospitalName?: string;
  etaMinutes?: number;
  eta_minutes?: number;
  eta_seconds?: number;
  routeCoordinates?: [number, number][];
  triageCategory?: string;
  triage_category?: string;
  medicalNotes?: string;
  medical_notes?: string;
  latitude?: number;
  lat?: number;
  longitude?: number;
  lng?: number;
  location?: { lat?: number; lng?: number };
  [key: string]: unknown;
}

interface HospitalAnalytics {
  assigned_hospital_name: string;
  total_emergencies: number;
  accepted_cases: number;
  rejected_cases: number;
}

interface VitalsAnalysis {
  isCritical: boolean;
  score: number;
  alerts: string[];
  severity: "NORMAL" | "WARNING" | "CRITICAL";
  suggestedAction: string;
}

interface PatientVitalsData {
  heartRate?: string;
  bloodPressure?: string;
  spo2?: string;
  isEncrypted?: boolean;
  analysis?: VitalsAnalysis;
  lastUpdatedMs?: number;
}

interface TraumaBayAlertPayload {
  patientId: string;
  handoffBrief: string;
  alertedStaff: { staff_name: string; phone_number: string }[];
  timestamp: string;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || "";

const CountdownBadge = memo(({ targetEpochMs }: { targetEpochMs?: number }) => {
  const computeRemaining = useCallback(() => {
    if (!targetEpochMs) return 0;
    const diff = Math.round((targetEpochMs - Date.now()) / 1000);
    return Math.max(0, diff);
  }, [targetEpochMs]);

  const [secondsLeft, setSecondsLeft] = useState<number>(computeRemaining);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft(computeRemaining());
    }, 1000);

    return () => clearInterval(timer);
  }, [computeRemaining]);

  if (!targetEpochMs) {
    return (
      <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-sm font-semibold text-slate-700">
        ⏱️ Calculating...
      </span>
    );
  }

  if (secondsLeft <= 0) {
    return (
      <span className="rounded-full bg-amber-100 px-3 py-1 font-mono text-sm font-bold text-amber-700 animate-pulse">
        🏁 Arriving Now
      </span>
    );
  }

  const m = Math.floor(secondsLeft / 60);
  const s = secondsLeft % 60;

  return (
    <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-sm font-semibold text-slate-700">
      ⏱️ {m}m {s < 10 ? "0" : ""}{s}s
    </span>
  );
});

CountdownBadge.displayName = "CountdownBadge";

const MetricStatCard = memo(
  ({
    title,
    value,
    colorClass,
    subtitle,
  }: {
    title: string;
    value: number;
    colorClass: string;
    subtitle?: string;
  }) => {
    const valueColor = colorClass === "text-slate-900" ? "text-slate-900 dark:text-white" : colorClass;
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">{title}</p>
        <p className={`mt-2 text-3xl font-black tracking-tight ${valueColor}`}>{value}</p>
        {subtitle && <p className="mt-1 text-[11px] font-medium text-slate-400 dark:text-slate-400">{subtitle}</p>}
      </div>
    );
  }
);

MetricStatCard.displayName = "MetricStatCard";

interface IncidentCardProps {
  incident: IncidentWithAction;
  hospitalId: string;
  socket: Socket | null;
  selectedDomainFilter: string;
  vitals?: PatientVitalsData;
  clinicalUpdates?: any[];
  criticalAlarm?: { alerts: string[]; suggestedAction: string; score: number };
  chats?: { sender: string; text: string; time: string }[];
  replyValue: string;
  onReplyChange: (val: string) => void;
  onSendReply: () => void;
  onAccept: () => void;
  onReject: () => void;
  onAckTrauma: () => void;
  onStartTeleTriage: (patientId: string) => void;
  nowTick?: number;
}

const IncidentCard = memo(
  ({
    incident,
    hospitalId,
    socket,
    selectedDomainFilter,
    vitals,
    clinicalUpdates,
    criticalAlarm,
    chats,
    replyValue,
    onReplyChange,
    onSendReply,
    onAccept,
    onReject,
    onAckTrauma,
    onStartTeleTriage,
    nowTick,
  }: IncidentCardProps) => {
    // --- Demo UI Highlighting ---
    const isDemo = isDemoIncident(incident);
    
    return (
      <div
        className={`rounded-2xl border-l-8 p-6 shadow-md transition-all ${
          incident.action === "Accepted"
            ? "bg-white border-green-600 shadow-green-900/5"
            : incident.action === "Rejected"
            ? "bg-white border-red-600 opacity-60"
            : isDemo 
            ? "bg-indigo-50 border-indigo-500 shadow-indigo-900/10" 
            : "bg-white border-red-600"
        }`}
      >
        {isDemo && (
          <div className="mb-3 inline-flex items-center gap-2 rounded-lg bg-amber-500/15 border border-amber-500/40 px-3 py-1 font-mono text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <span>⚠️</span>
            <span>SYNTHETIC DEMO MODE — NON-OPERATIONAL SIMULATION</span>
          </div>
        )}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2
            className={`text-xl font-black tracking-wide ${
              incident.action === "Accepted"
                ? "text-green-600"
                : incident.action === "Rejected"
                ? "text-red-600"
                : isDemo
                ? "text-indigo-600"
                : "text-red-600"
            }`}
          >
            {incident.status === "COMPLETED" || incident.status === "RESOLVED"
              ? "🏁 Emergency Completed & Finalized"
              : incident.status === "ARRIVED"
              ? "🏥 Ambulance Arrived at Trauma Bay"
              : incident.status === "EN_ROUTE"
              ? "🚑 Ambulance En Route to Hospital"
              : incident.action === "Accepted" || incident.status === "ACCEPTED"
              ? "✅ Emergency Accepted by Facility"
              : incident.action === "Rejected" || incident.status === "REJECTED"
              ? "❌ Emergency Diverted"
              : "🚨 Active Dispatch Request"}
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onStartTeleTriage(incident.patientId)}
              className="rounded-xl bg-purple-600/10 px-3 py-1 text-xs font-bold text-purple-600 border border-purple-200 hover:bg-purple-600 hover:text-white transition flex items-center gap-1.5"
            >
              <span>📹</span> Launch Live Video Tele-Triage
            </button>
            <CountdownBadge targetEpochMs={incident.targetArrivalEpochMs} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4 border-t border-slate-100 pt-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Patient Identifier</p>
            <p className="font-mono text-sm font-bold text-slate-800">{incident.patientId}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Triage Tag</p>
            <span
              className={`inline-block mt-0.5 rounded px-2.5 py-0.5 text-xs font-black tracking-wide ${
                isDemo
                  ? "bg-indigo-500/10 text-indigo-700 border border-indigo-200"
                  : incident.triageCategory === "CARDIAC" || incident.triageCategory === "TRAUMA"
                  ? "bg-red-500/10 text-red-600 border border-red-200"
                  : incident.triageCategory === "STROKE"
                  ? "bg-amber-500/10 text-amber-600 border border-amber-200"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {incident.triageCategory || "GENERAL"} {isDemo && "(SIMULATION)"}
            </span>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Paramedic Notes</p>
            <p className="font-medium text-slate-700 text-sm truncate">{incident.medicalNotes || "None provided"}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Coordinates & Status</p>
            <p className="font-mono text-xs font-semibold text-slate-600">
              {incident.location?.lat ? incident.location.lat.toFixed(4) : "0.0000"},{" "}
              {incident.location?.lng ? incident.location.lng.toFixed(4) : "0.0000"}
            </p>
            <span
              className={`inline-block mt-1 rounded px-2 py-0.5 text-[10px] font-black tracking-wide ${
                incident.status === "COMPLETED" || incident.status === "RESOLVED"
                  ? "bg-purple-500/10 text-purple-600 border border-purple-200"
                  : incident.status === "ARRIVED"
                  ? "bg-blue-500/10 text-blue-600 border border-blue-200"
                  : incident.status === "EN_ROUTE"
                  ? "bg-cyan-500/10 text-cyan-600 border border-cyan-200"
                  : incident.action === "Accepted" || incident.status === "ACCEPTED"
                  ? "bg-green-500/10 text-green-600 border border-green-200"
                  : "bg-amber-500/10 text-amber-600 border border-amber-200"
              }`}
            >
              {incident.status || (incident.action === "Accepted" ? "ACCEPTED" : "PENDING")}
            </span>
          </div>
        </div>

        {criticalAlarm && (
          <div className="mt-4 rounded-xl border border-red-500 bg-red-950/90 p-4 text-red-200 shadow-lg animate-pulse">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl">⚠️</span>
                  <span className="font-black uppercase tracking-wider text-red-400">
                    CRITICAL DECOMPENSATION (MEWS: {criticalAlarm.score})
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-white">{criticalAlarm.alerts.join(" • ")}</p>
                <p className="mt-1 text-xs text-red-300">{criticalAlarm.suggestedAction}</p>
              </div>
              <button
                onClick={onAckTrauma}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white shadow hover:bg-red-700 transition"
              >
                Acknowledge & Ready Trauma Bay
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 grid gap-3 rounded-xl bg-slate-950 p-3 sm:grid-cols-4 border border-slate-800 text-white relative">
          <div className="absolute top-2 right-3 flex items-center gap-2">
            {vitals?.lastUpdatedMs && nowTick && (nowTick - vitals.lastUpdatedMs > 30000) && (
              <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[9px] font-mono font-bold text-amber-400 border border-amber-500/40 animate-pulse flex items-center gap-1">
                <span>⚠️</span> STALE TELEMETRY (&gt;30s)
              </span>
            )}
            {vitals?.isEncrypted && (
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[9px] font-mono font-bold text-emerald-400 border border-emerald-500/40">
                🔒 E2EE Decrypted (AES-GCM)
              </span>
            )}
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400">Heart Rate</span>
            <p className="font-mono text-lg font-black text-red-400">
              {vitals?.heartRate ? `${vitals.heartRate} bpm` : "-- bpm"}
            </p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400">Blood Pressure</span>
            <p className="font-mono text-lg font-black text-sky-400">
              {vitals?.bloodPressure ? `${vitals.bloodPressure} mmHg` : "--/-- mmHg"}
            </p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400">SpO2 Level</span>
            <p className="font-mono text-lg font-black text-emerald-400">
              {vitals?.spo2 ? `${vitals.spo2}%` : "--%"}
            </p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400">Severity Metric</span>
            {vitals?.analysis?.severity ? (
              <p
                className={`text-sm font-black uppercase ${
                  vitals.analysis.severity === "CRITICAL"
                    ? "text-red-400"
                    : vitals.analysis.severity === "WARNING"
                    ? "text-amber-400"
                    : "text-emerald-400"
                }`}
              >
                {vitals.analysis.severity}
              </p>
            ) : (
              <p className="text-xs font-bold uppercase text-amber-400/90 bg-amber-500/10 rounded px-2 py-0.5 inline-block mt-0.5 border border-amber-500/20">
                Awaiting Telemetry
              </p>
            )}
          </div>
        </div>

        {clinicalUpdates && clinicalUpdates.length > 0 && (
          <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-indigo-800">
              Validated Clinical Updates
            </h4>
            <div className="flex flex-col gap-2">
              {clinicalUpdates.map((update, idx) => (
                <div key={idx} className="rounded-md bg-white p-2 shadow-sm text-sm text-slate-700 border border-indigo-100 flex justify-between">
                    <div className="flex flex-col gap-1 w-full">
                      {Object.entries(update).map(([key, val]) => {
                        if (["id", "patient_id", "hospital_id", "created_at", "updated_at", "incidentId", "recordedAt"].includes(key)) return null;
                        if (val === null || val === undefined) return null;
                        
                        const displayKey = key.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').trim().replace(/^./, str => str.toUpperCase());
                        
                        const renderValue = (value: any): React.ReactNode => {
                          if (Array.isArray(value)) {
                            return (
                              <ul className="list-disc pl-4 mt-1">
                                {value.map((v, i) => (
                                  <li key={i}>{renderValue(v)}</li>
                                ))}
                              </ul>
                            );
                          } else if (typeof value === 'object' && value !== null) {
                            return (
                              <div className="flex flex-col gap-1 mt-1 pl-2 border-l-2 border-indigo-200">
                                {Object.entries(value).map(([k, v]) => (
                                  <div key={k} className="flex flex-row justify-between text-xs">
                                    <span className="font-semibold text-slate-500 mr-2">{k.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').trim().replace(/^./, str => str.toUpperCase())}:</span>
                                    <span className="text-slate-700 max-w-[70%] break-words">{renderValue(v)}</span>
                                  </div>
                                ))}
                              </div>
                            );
                          }
                          
                          if (typeof value === 'boolean') {
                            return <span className={`px-2 py-0.5 rounded text-xs font-bold ${value ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>{value ? 'YES' : 'NO'}</span>;
                          }
                          return String(value);
                        };

                        return (
                          <div key={key} className="flex flex-row justify-between items-start border-b border-indigo-50 pb-1 mb-1 last:border-0 text-sm">
                            <span className="font-semibold text-slate-600 mr-2">{displayKey}:</span>
                            <span className="text-slate-800 text-right break-words max-w-[70%]">{renderValue(val)}</span>
                          </div>
                        );
                      })}
                    </div>
                  <span className="text-[10px] text-slate-400">{new Date(update.created_at || Date.now()).toLocaleTimeString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Primary Field Stream Monitors */}
        <LiveStrokeMonitor patientId={incident.patientId} socket={socket} />
        <LiveShockIndexMonitor patientId={incident.patientId} socket={socket} />
        <LiveAbgMonitor patientId={incident.patientId} socket={socket} />
        <LiveBloodProductMonitor patientId={incident.patientId} socket={socket} />
        <LiveVentilatorMonitor patientId={incident.patientId} socket={socket} />
        <LiveEcgMonitor patientId={incident.patientId} socket={socket} />
        <LivePocusViewer patientId={incident.patientId} socket={socket} />

        {/* 25 Domain Modular Expansion Deck for the Active Patient */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {(selectedDomainFilter === "ALL" || selectedDomainFilter === "TRAUMA") && (
            <>
              <LiveTbiProtocolTile patientId={incident.patientId} socket={socket} />
              <LiveThoracicDecompressionTile patientId={incident.patientId} socket={socket} />
              <LiveReboaTile patientId={incident.patientId} socket={socket} />
              <LiveExtremityBlastTile patientId={incident.patientId} socket={socket} />
              <LiveSpineExtricationTile patientId={incident.patientId} socket={socket} />
              <LiveBurnResuscitationTile patientId={incident.patientId} socket={socket} />
            </>
          )}
          {(selectedDomainFilter === "ALL" || selectedDomainFilter === "CARDIAC") && (
            <>
              <LiveAcsCathLabTile patientId={incident.patientId} socket={socket} />
              <LivePulmonaryEmbolismTile patientId={incident.patientId} socket={socket} />
              <LiveScapeAdhfTile patientId={incident.patientId} socket={socket} />
              <LiveLvadEcmocTile patientId={incident.patientId} socket={socket} />
            </>
          )}
          {(selectedDomainFilter === "ALL" || selectedDomainFilter === "NEURO") && (
            <>
              <LiveStatusEpilepticusTile patientId={incident.patientId} socket={socket} />
              <LiveBehavioralCrisisTile patientId={incident.patientId} socket={socket} />
              <LiveToxicologyTile patientId={incident.patientId} socket={socket} />
            </>
          )}
          {(selectedDomainFilter === "ALL" || selectedDomainFilter === "METABOLIC") && (
            <>
              <LiveDkaHhsTile patientId={incident.patientId} socket={socket} />
              <LiveHyperkalemiaTile patientId={incident.patientId} socket={socket} />
              <LiveEndocrineCrisisTile patientId={incident.patientId} socket={socket} />
              <LiveSepsisPressorTile patientId={incident.patientId} socket={socket} />
              <LiveAnaphylaxisAirwayTile patientId={incident.patientId} socket={socket} />
              <LiveThermoregulationTile patientId={incident.patientId} socket={socket} />
            </>
          )}
          {(selectedDomainFilter === "ALL" || selectedDomainFilter === "PEDS_OB") && (
            <>
              <LivePediatricBroselowTile patientId={incident.patientId} socket={socket} />
              <LiveObstetricTile patientId={incident.patientId} socket={socket} />
              <LiveDrowningTile patientId={incident.patientId} socket={socket} />
              <LiveMciCbrnTile patientId={incident.patientId} socket={socket} />
            </>
          )}
        </div>

        <ResourceChecklistPanel
          patientId={incident.patientId}
          hospitalId={hospitalId}
          triageCategory={incident.triageCategory}
          isCritical={vitals?.analysis?.severity === "CRITICAL"}
          socket={socket}
        />

        <LiveMedicationLedger patientId={incident.patientId} socket={socket} />

        <div className="mt-4 rounded-xl border border-slate-700 bg-slate-900/70 p-4 text-white">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Direct Paramedic Communications
            </span>
            <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-400">
              Live Wire
            </span>
          </div>

          <div className="mb-3 max-h-32 space-y-2 overflow-y-auto rounded-lg bg-slate-950 p-3 border border-slate-800">
            {!chats || chats.length === 0 ? (
              <p className="text-center text-xs text-slate-300">No telemetry communications logged yet.</p>
            ) : (
              chats.map((chat, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${chat.sender === "HOSPITAL" ? "items-end" : "items-start"}`}
                >
                  <span className="text-[10px] text-slate-400">
                    {chat.sender} • {chat.time}
                  </span>
                  <div
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                      chat.sender === "HOSPITAL"
                        ? "bg-blue-600 text-white"
                        : "bg-slate-800 text-slate-100 border border-slate-700"
                    }`}
                  >
                    {chat.text}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={replyValue}
              onChange={(e) => onReplyChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSendReply();
              }}
              placeholder="Type instructions to paramedic en route..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-blue-500"
            />
            <button
              onClick={onSendReply}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 transition"
            >
              Reply
            </button>
          </div>
        </div>

        {(!incident.action && (!incident.status || incident.status === "PENDING")) && (
          <div className="mt-6 flex gap-4">
            <button
              onClick={onAccept}
              className="rounded-xl bg-green-600 px-6 py-3 font-bold text-white shadow-sm hover:bg-green-500 transition"
            >
              ✅ Accept Emergency
            </button>
            <button
              onClick={onReject}
              className="rounded-xl bg-red-600 px-6 py-3 font-bold text-white shadow-sm hover:bg-red-500 transition"
            >
              ❌ Reject - Divert Unit
            </button>
          </div>
        )}
      </div>
    );
  }
);

IncidentCard.displayName = "IncidentCard";

const AuditLedgerTable = memo(
  ({
    auditLogs,
    onReplay,
    onExportPDF,
    onExportFHIR,
    exportingId,
    exportingFhirId,
  }: {
    auditLogs: ClinicalAuditRecord[];
    onReplay: (patientId: string) => void;
    onExportPDF: (record: ClinicalAuditRecord) => Promise<void> | void;
    onExportFHIR?: (record: ClinicalAuditRecord) => Promise<void> | void;
    exportingId: string | null;
    exportingFhirId?: string | null;
  }) => (
    <div className="mt-8 rounded-2xl border border-slate-700 bg-slate-900 p-6 text-white shadow-xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold">📋 Post-Trip Clinical Audit Ledger</h3>
          <p className="text-xs text-slate-400">
            Immutable archival repository across all 25 emergency domains with certified medicolegal PDF output.
          </p>
        </div>
        <span className="rounded bg-blue-600/20 px-3 py-1 font-mono text-xs font-semibold text-blue-400">
          HIPAA & ISO Compliant
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="border-b border-slate-700 text-xs uppercase text-slate-400">
            <tr>
              <th className="py-3">Patient ID</th>
              <th className="py-3">Triage Tag</th>
              <th className="py-3">Medical Notes</th>
              <th className="py-3">Archived Timestamp</th>
              <th className="py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {auditLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-300">
                  No archived audit records match current filter criteria.
                </td>
              </tr>
            ) : (
              auditLogs.map((log, idx) => (
                <tr
                  key={`${log.patient_id}-${idx}`}
                  className="border-b border-slate-700/50 hover:bg-slate-800 transition"
                >
                  <td className="py-3 font-mono font-semibold text-white">{log.patient_id}</td>
                  <td className="py-3">
                    <span className="rounded bg-red-500/20 px-2 py-0.5 text-xs font-bold text-red-400">
                      {log.triage_category || "GENERAL"}
                    </span>
                  </td>
                  <td className="py-3 text-slate-400 text-xs max-w-xs truncate">{log.medical_notes || "None"}</td>
                  <td className="py-3 font-mono text-xs text-slate-400">
                    {new Date(log.resolved_at).toLocaleString()}
                  </td>
                  <td className="py-3 text-right space-x-2">
                    <button
                      onClick={() => onReplay(log.patient_id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-bold text-emerald-400 hover:bg-emerald-600 hover:text-white transition"
                    >
                      <span>🎬</span> Replay Route
                    </button>
                    <button
                      onClick={() => void onExportPDF(log)}
                      disabled={exportingId === log.patient_id}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-600/20 px-3 py-1.5 text-xs font-bold text-sky-400 hover:bg-sky-600 hover:text-white transition disabled:opacity-50"
                    >
                      <span>{exportingId === log.patient_id ? "⏳" : "📄"}</span>
                      {exportingId === log.patient_id ? "Compiling..." : "Export 25-Domain PDF"}
                    </button>
                    <button
                      onClick={() => void onExportFHIR?.(log)}
                      disabled={exportingFhirId === log.patient_id}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600/20 px-3 py-1.5 text-xs font-bold text-indigo-400 hover:bg-indigo-600 hover:text-white transition disabled:opacity-50 border border-indigo-500/20"
                    >
                      <span>{exportingFhirId === log.patient_id ? "⏳" : "📥"}</span>
                      {exportingFhirId === log.patient_id ? "Exporting..." : "Export FHIR R4"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
);

AuditLedgerTable.displayName = "AuditLedgerTable";

export default function Dashboard({
  activeView = "COMMAND",
  onViewChange = () => {},
}: {
  activeView?: DashboardView;
  onViewChange?: (view: DashboardView) => void;
}) {

  const [hospitalName, setHospitalName] = useState("Hospital");
  const [hospitalId, setHospitalId] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<HospitalAnalytics[]>([]);
  const [availableBeds, setAvailableBeds] = useState<number>(0);
  const [updatingBeds, setUpdatingBeds] = useState(false);
  const [patientVitals, setPatientVitals] = useState<Record<string, PatientVitalsData>>({});
  const [criticalAlarms, setCriticalAlarms] = useState<Record<string, { alerts: string[]; suggestedAction: string; score: number }>>({});
  const [auditLogs, setAuditLogs] = useState<ClinicalAuditRecord[]>([]);
  const [replayPatientId, setReplayPatientId] = useState<string | null>(null);
  const [incidentChats, setIncidentChats] = useState<Record<string, { sender: string; text: string; time: string }[]>>({});
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const [traumaEscalationData, setTraumaEscalationData] = useState<TraumaBayAlertPayload | null>(null);
  const [activeVideoCallPatientId, setActiveVideoCallPatientId] = useState<string | null>(null);

  const [triageFilter, setTriageFilter] = useState<string>("ALL");
  const [domainFilter, setDomainFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => localStorage.getItem("KAIROS_AUDIO_MUTED") === "true");
  const isAudioMutedRef = useRef(isAudioMuted);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);

  const [activeSocket, setActiveSocket] = useState<Socket | null>(null);
  const [socketStatus, setSocketStatus] = useState<'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED'>('DISCONNECTED');
  const [nowTick, setNowTick] = useState<number>(Date.now());
  const [clinicalUpdates, setClinicalUpdates] = useState<Record<string, any[]>>({});

  useEffect(() => {
    const tickInterval = setInterval(() => {
      setNowTick(Date.now());
    }, 5000);
    return () => clearInterval(tickInterval);
  }, []);

  const toggleAudio = useCallback(() => {
    setIsAudioMuted((prev) => {
      const next = !prev;
      isAudioMutedRef.current = next;
      localStorage.setItem("KAIROS_AUDIO_MUTED", String(next));
      return next;
    });
  }, []);

  const triggerChime = useCallback(() => {
    if (isAudioMutedRef.current) return;
    try {
      soundService.playEmergencyChime();
    } catch (err) {
      console.warn("Audio chime prevented:", err);
    }
  }, []);

  const fetchAuditLogs = useCallback(async () => {
    const { data, error } = await supabase
      .from("clinical_audit_ledgers")
      .select("*")
      .order("resolved_at", { ascending: false })
      .limit(20);

    if (!error && data) setAuditLogs(data as unknown as ClinicalAuditRecord[]);
  }, []);

  const fetchAnalytics = useCallback(async (uid?: string) => {
    const targetId = uid || hospitalId;
    if (!targetId) return;

    const { data, error } = await supabase
      .from("hospital_analytics")
      .select("*")
      .eq("assigned_hospital_id", targetId);

    if (!error && data) setAnalytics(data as unknown as HospitalAnalytics[]);
  }, [hospitalId]);

  // --- Auto-Accept Demo Dispatch Logic ---
  const executeAcceptIncident = useCallback(async (incidentId: string, patientId: string, hName: string) => {
    activeSocket?.emit("HOSPITAL_ACCEPTED", { patientId, hospitalName: hName, hospitalId });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`${API_BASE_URL}/api/v1/sos/incidents/${incidentId}/transition`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json', 
          Authorization: `Bearer ${session?.access_token}` 
        },
        body: JSON.stringify({ 
          targetStatus: 'ACCEPTED', 
          role: 'HOSPITAL', 
          hospitalId: session?.user?.app_metadata?.hospital_id || hospitalId || 'HOSP-CHENNAI-01',
          hospitalName: hName
        })
      });
      setTimeout(() => void fetchAnalytics(), 1000);
    } catch (err) {
      console.error("Direct auto-accept failed:", err);
    }
  }, [activeSocket, hospitalId, fetchAnalytics]);

  // Unified Incident Stream Hook (Dual-channel CDC, Monotonic Ordering, Reconnect Resilience)
  const {
    incidents,
    autoAcceptDemos,
    setAutoAcceptDemos,
    refreshIncidents,
    ingestSocketIncident,
    updateIncidentStatus,
    removeResolvedIncident,
  } = useIncidentStream({
    hospitalName,
    onAutoAccept: (inc) => executeAcceptIncident(inc.id || inc.incidentId || '', inc.patientId, inc.hospitalName),
  });

  const [isInjectingDemo, setIsInjectingDemo] = useState(false);

  const injectDemoIncident = useCallback(async (type: DemoEmergencyType = 'STEMI') => {
    if (isInjectingDemo) return;
    setIsInjectingDemo(true);

    const patientId = `SYNTH_${type}_${Date.now()}`;
    let triageCategory = 'CARDIAC';
    let medicalNotes = '54M, acute crushing chest pain with radiation to jaw. ST-elevation in V2-V4.';
    let isSuspectedCardiac = false;
    let isSuspectedStroke = false;
    let isSuspectedTrauma = false;

    if (type === 'STEMI') {
      triageCategory = 'CARDIAC / STEMI';
      isSuspectedCardiac = true;
      medicalNotes = '54M, acute crushing chest pain with radiation to jaw. ST-elevation in V2-V4.';
    } else if (type === 'TRAUMA') {
      triageCategory = 'POLYTRAUMA';
      isSuspectedTrauma = true;
      medicalNotes = 'Pedestrian struck by motor vehicle at high speed. Unstable pelvis, GCS 13.';
    } else if (type === 'STROKE') {
      triageCategory = 'CVA / STROKE';
      isSuspectedStroke = true;
      medicalNotes = '68F with sudden left-sided hemiparesis and facial droop. LKW 40 minutes.';
    } else if (type === 'PEDIATRIC') {
      triageCategory = 'PEDIATRIC / RESPIRATORY';
      medicalNotes = '4yo female, severe respiratory distress, wheezing, weight 16kg. Broselow tape: Red.';
    } else if (type === 'OMNI_CRISIS') {
      triageCategory = 'CRITICAL / MULTI-SYSTEM';
      isSuspectedCardiac = true;
      isSuspectedTrauma = true;
      medicalNotes = '[DEMO] 45M, Poly-trauma + STEMI + Sepsis. HR 145, BP 70/40. AI Vision ECG & POCUS required. WebRTC Tele-Triage standing by.';
    }

    try {
      const payload = {
        patientId,
        latitude: 13.0450 + (Math.random() - 0.5) * 0.02,
        longitude: 80.2350 + (Math.random() - 0.5) * 0.02,
        triageCategory,
        medicalNotes,
        isDemo: true,
        isSuspectedCardiac,
        isSuspectedStroke,
        isSuspectedTrauma,
      };

      const res = await api.post('/api/v1/sos', payload, {
        headers: { 'x-kairos-demo-mode': 'true' },
      });

      console.log('⚡ [Dashboard] Real-API Quick Demo dispatched successfully:', res.data);
      await refreshIncidents();
    } catch (err: any) {
      console.error('❌ [Dashboard] Real-API Quick Demo dispatch failed:', err);
      const msg = err.response?.data?.message || err.message || 'Unknown network error';
      alert(`Quick Demo dispatch rejected by state gateway: ${Array.isArray(msg) ? msg.join(', ') : msg}`);
    } finally {
      setIsInjectingDemo(false);
    }
  }, [isInjectingDemo, refreshIncidents]);

  // Ambulance Tracking Hook (Deduplication across Socket.IO and Supabase CDC)
  const {
    liveAmbulances,
  } = useAmbulanceTracking(activeSocket, undefined, undefined, { enableSupabaseCdc: true });

  useEffect(() => {
    let isMounted = true;

    const initDashboard = async () => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user || !isMounted) return;
      const metadataHospId = (user.app_metadata?.hospital_id as string) || (user.user_metadata?.hospital_id as string) || user.id;
      setHospitalId(metadataHospId);

      let { data: hospData } = await supabase
        .from("hospitals")
        .select("id, name, available_beds")
        .eq("id", metadataHospId)
        .maybeSingle();

      if (!hospData) {
        const { data: fallbackHosp } = await supabase
          .from("hospitals")
          .select("id, name, available_beds")
          .limit(1)
          .maybeSingle();
        if (fallbackHosp) {
          hospData = fallbackHosp;
          setHospitalId(fallbackHosp.id);
        }
      }

      if (hospData && isMounted) {
        setHospitalName(hospData.name);
        setAvailableBeds(hospData.available_beds ?? 0);
      }

      const { data: initialAnalytics } = await supabase
        .from("hospital_analytics")
        .select("*")
        .eq("assigned_hospital_id", user.id);

      if (initialAnalytics && isMounted) {
        setAnalytics(initialAnalytics as unknown as HospitalAnalytics[]);
      }

      const { data: initialLogs } = await supabase
        .from("clinical_audit_ledgers")
        .select("*")
        .order("resolved_at", { ascending: false })
        .limit(20);

      if (initialLogs && isMounted) {
        setAuditLogs(initialLogs as unknown as ClinicalAuditRecord[]);
      }
    };

    void initDashboard();
    return () => {
      isMounted = false;
    };
  }, []);

  const callbacksRef = useRef({
    fetchAuditLogs,
    fetchAnalytics,
    refreshIncidents,
    triggerChime,
    ingestSocketIncident,
    updateIncidentStatus,
    removeResolvedIncident,
  });

  useEffect(() => {
    callbacksRef.current = {
      fetchAuditLogs,
      fetchAnalytics,
      refreshIncidents,
      triggerChime,
      ingestSocketIncident,
      updateIncidentStatus,
      removeResolvedIncident,
    };
  });

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    const socketInstance = createSocket(token);

    const timerId = window.setTimeout(() => {
      setActiveSocket(socketInstance);
    }, 0);

    const handleConnect = () => {
      setSocketStatus("CONNECTED");
    };
    const handleDisconnect = () => {
      setSocketStatus("DISCONNECTED");
    };
    const handleConnectError = () => {
      setSocketStatus("RECONNECTING");
    };

    socketInstance.on("connect", handleConnect);
    socketInstance.on("disconnect", handleDisconnect);
    socketInstance.on("connect_error", handleConnectError);
    const handleReconnect = () => {
      setSocketStatus("CONNECTED");
      void callbacksRef.current.refreshIncidents();
      void callbacksRef.current.fetchAuditLogs();
      void callbacksRef.current.fetchAnalytics();
    };

    socketInstance.on("connect", handleConnect);
    socketInstance.on("disconnect", handleDisconnect);
    socketInstance.on("connect_error", handleConnectError);
    socketInstance.io?.on("reconnect_attempt", handleConnectError);
    socketInstance.io?.on("reconnect", handleReconnect);

    if (socketInstance.connected) {
      setSocketStatus("CONNECTED");
    }

    const handleEmergency = (raw: RawIncidentPayload) => {
      callbacksRef.current.triggerChime();
      callbacksRef.current.ingestSocketIncident(raw);
    };

    const handleVitalsUpdate = async (payload: {
      incidentId?: string;
      patientId: string;
      heartRate: string;
      bloodPressure: string;
      spo2: string;
      analysis?: VitalsAnalysis;
    }) => {
      let finalHr = payload.heartRate;
      let finalBp = payload.bloodPressure;
      let finalSpo2 = payload.spo2;
      let isEncrypted = false;

      if (payload.heartRate && payload.heartRate.startsWith("ENC:")) {
        const decrypted = await decryptTelemetryPayload(payload.incidentId || '', payload.heartRate);
        if (decrypted) {
          finalHr = decrypted.heartRate;
          finalBp = decrypted.bloodPressure;
          finalSpo2 = decrypted.spo2;
          isEncrypted = true;
        }
      }

      setPatientVitals((prev) => ({
        ...prev,
        [payload.patientId]: {
          heartRate: finalHr,
          bloodPressure: finalBp,
          spo2: finalSpo2,
          isEncrypted,
          analysis: payload.analysis,
          lastUpdatedMs: Date.now(),
        },
      }));
    };

    const handleTelemetryTrackStream = async (payload: {
      incidentId?: string;
      patientId: string;
      hospitalId: string;
      currentLocation?: { latitude: number; longitude: number; speed?: number; heading?: number };
      latestVitals?: { heartRate?: string; bloodPressure?: string; spo2?: string };
    }) => {
      if (payload.latestVitals) {
        let finalHr = payload.latestVitals.heartRate;
        let finalBp = payload.latestVitals.bloodPressure;
        let finalSpo2 = payload.latestVitals.spo2;
        let isEncrypted = false;

        if (finalHr && finalHr.startsWith("ENC:")) {
          const decrypted = await decryptTelemetryPayload(payload.incidentId || '', finalHr);
          if (decrypted) {
            finalHr = decrypted.heartRate;
            finalBp = decrypted.bloodPressure;
            finalSpo2 = decrypted.spo2;
            isEncrypted = true;
          }
        }

        setPatientVitals((prev) => ({
          ...prev,
          [payload.patientId]: {
            ...prev[payload.patientId],
            heartRate: finalHr,
            bloodPressure: finalBp,
            spo2: finalSpo2,
            isEncrypted,
            lastUpdatedMs: Date.now(),
          },
        }));
      }
    };

    const handleCriticalVitalsAlarm = (data: {
      patientId: string;
      alerts: string[];
      suggestedAction: string;
      score: number;
    }) => {
      callbacksRef.current.triggerChime();
      setCriticalAlarms((prev) => ({
        ...prev,
        [data.patientId]: { alerts: data.alerts, suggestedAction: data.suggestedAction, score: data.score },
      }));
    };

    const handleHospitalChat = (payload: {
      patientId: string;
      senderRole: string;
      message: string;
      timestamp: string;
    }) => {
      callbacksRef.current.triggerChime();
      setIncidentChats((prev) => ({
        ...prev,
        [payload.patientId]: [
          ...(prev[payload.patientId] || []),
          {
            sender: payload.senderRole,
            text: payload.message,
            time: new Date(payload.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ],
      }));
    };

    const handlePatientArrived = (payload: { patientId: string }) => {
      // Workstream C: ARRIVED state stays visible until HANDOVER_FINALIZED / RESOLVED
      callbacksRef.current.updateIncidentStatus(payload.patientId, 'ARRIVED', { remainingSeconds: 0 });
      setTimeout(() => {
        void callbacksRef.current.fetchAuditLogs();
      }, 1200);
    };

    const handleHandoverFinalized = (payload: { patientId: string; incidentId?: string }) => {
      // Authoritative dismissal upon handover completion
      callbacksRef.current.removeResolvedIncident(payload.patientId, payload.incidentId);
      void callbacksRef.current.fetchAuditLogs();
      void callbacksRef.current.fetchAnalytics();
    };

    const handleIncidentStateChanged = (payload: { patientId: string; incidentId?: string; status: string }) => {
      if (payload.status === 'COMPLETED' || payload.status === 'RESOLVED') {
        callbacksRef.current.removeResolvedIncident(payload.patientId, payload.incidentId);
        void callbacksRef.current.fetchAuditLogs();
        void callbacksRef.current.fetchAnalytics();
      } else {
        callbacksRef.current.updateIncidentStatus(payload.patientId, payload.status);
      }
    };

    const handleTraumaBayEscalated = (data: TraumaBayAlertPayload) => {
      callbacksRef.current.triggerChime();
      setTraumaEscalationData(data);
    };

    const handleIncomingCall = (payload: { patientId: string }) => {
      callbacksRef.current.triggerChime();
      setActiveVideoCallPatientId(payload.patientId);
    };

    socketInstance.on("EMERGENCY_BROADCAST", handleEmergency);
    socketInstance.on("HOSPITAL_VITALS_UPDATE", handleVitalsUpdate);
    socketInstance.on("HOSPITAL_TELEMETRY_TRACK_STREAM", handleTelemetryTrackStream);
    socketInstance.on("CRITICAL_VITALS_ALARM", handleCriticalVitalsAlarm);
    socketInstance.on("HOSPITAL_CHAT_MESSAGE", handleHospitalChat);
    socketInstance.on("HOSPITAL_PATIENT_ARRIVED", handlePatientArrived);
    socketInstance.on("HANDOVER_FINALIZED", handleHandoverFinalized);
    socketInstance.on("INCIDENT_STATE_CHANGED", handleIncidentStateChanged);
    socketInstance.on("TRAUMA_BAY_ESCALATED", handleTraumaBayEscalated);
    socketInstance.on("WEBRTC_INCOMING_CALL", handleIncomingCall);
    socketInstance.on("CLINICAL_UPDATE", (data) => {
      console.log('CLINICAL_UPDATE received', data);
      const record = data?.payload?.record || data?.record || data;
      const pId = record?.patient_id || record?.patientId || Object.keys(patientVitals)[0];
      if (pId) {
        setClinicalUpdates((prev) => ({ ...prev, [pId]: [...(prev[pId] || []), record] }));
      }
    });

    return () => {
      socketInstance.off("connect", handleConnect);
      socketInstance.off("disconnect", handleDisconnect);
      socketInstance.off("connect_error", handleConnectError);
      socketInstance.io?.off("reconnect_attempt", handleConnectError);
      socketInstance.io?.off("reconnect", handleReconnect);
      socketInstance.off("EMERGENCY_BROADCAST", handleEmergency);
      socketInstance.off("HOSPITAL_VITALS_UPDATE", handleVitalsUpdate);
      socketInstance.off("HOSPITAL_TELEMETRY_TRACK_STREAM", handleTelemetryTrackStream);
      socketInstance.off("CRITICAL_VITALS_ALARM", handleCriticalVitalsAlarm);
      socketInstance.off("HOSPITAL_CHAT_MESSAGE", handleHospitalChat);
      socketInstance.off("HOSPITAL_PATIENT_ARRIVED", handlePatientArrived);
      socketInstance.off("HANDOVER_FINALIZED", handleHandoverFinalized);
      socketInstance.off("INCIDENT_STATE_CHANGED", handleIncidentStateChanged);
      socketInstance.off("TRAUMA_BAY_ESCALATED", handleTraumaBayEscalated);
      socketInstance.off("WEBRTC_INCOMING_CALL", handleIncomingCall);
      socketInstance.off("CLINICAL_UPDATE");
      window.clearTimeout(timerId);
      socketInstance.disconnect();
      setActiveSocket(null);
    };
  }, []);


  const updateBedCapacity = useCallback(
    async (newCount: number) => {
      if (newCount < 0 || !hospitalId) return;
      setUpdatingBeds(true);
      setAvailableBeds(newCount);

      try {
        const token = localStorage.getItem("access_token");
        await fetch(`${API_BASE_URL}/api/v1/sos/hospital/${hospitalId}/capacity`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ availableBeds: newCount }),
        });
      } catch (err) {
        console.error("Failed to sync bed capacity:", err);
      } finally {
        setUpdatingBeds(false);
      }
    },
    [hospitalId]
  );

  const handleAccept = useCallback(
    async (patientId: string, hospitalNameParam: string, index: number) => {
      const inc = incidents[index];
      if (inc?.id) {
        await executeAcceptIncident(inc.id, patientId, hospitalNameParam || hospitalName);
      }

      void updateBedCapacity(Math.max(0, availableBeds - 1));

      updateIncidentStatus(inc?.id || patientId, "ACCEPTED", { action: "Accepted" });
    },
    [availableBeds, updateBedCapacity, hospitalName, incidents, updateIncidentStatus, executeAcceptIncident]
  );

  const handleReject = useCallback(
    (patientId: string, hospitalNameParam: string, index: number) => {
      const inc = incidents[index];
      activeSocket?.emit("HOSPITAL_REJECTED", { patientId, hospitalName: hospitalNameParam });

      updateIncidentStatus(inc?.id || patientId, "REJECTED", { action: "Rejected" });
      setTimeout(() => {
        void fetchAnalytics();
      }, 1000);
    },
    [activeSocket, fetchAnalytics, incidents, updateIncidentStatus]
  );

  const handleSendReply = useCallback(
    (patientId: string) => {
      const text = replyText[patientId];
      if (!text?.trim() || !hospitalId) return;

      activeSocket?.emit("EMERGENCY_CHAT_MESSAGE", {
        patientId,
        hospitalId,
        senderRole: "HOSPITAL",
        message: text,
        timestamp: new Date().toISOString(),
      });

      setIncidentChats((prev) => ({
        ...prev,
        [patientId]: [
          ...(prev[patientId] || []),
          {
            sender: "HOSPITAL",
            text,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ],
      }));

      setReplyText((prev) => ({ ...prev, [patientId]: "" }));
    },
    [replyText, hospitalId, activeSocket]
  );

  const handleAcknowledgeTrauma = useCallback(
    (patientId: string) => {
      if (!hospitalId) return;

      activeSocket?.emit("TRAUMA_TEAM_ACKNOWLEDGED", {
        patientId,
        hospitalId,
        bayNumber: "01",
        leadDoctor: "S. Rao (Trauma Lead)",
      });

      setCriticalAlarms((prev) => {
        const copy = { ...prev };
        delete copy[patientId];
        return copy;
      });

      alert("✅ Trauma Bay #01 confirmed prepped. Paramedic alerted.");
    },
    [hospitalId, activeSocket]
  );

  const [exportingFhirId, setExportingFhirId] = useState<string | null>(null);

  const handleExportPdf = useCallback(async (record: ClinicalAuditRecord) => {
    try {
      setExportingPdfId(record.patient_id);
      const { generateTraumaHandoverPDF } = await import("../services/pdfService");
      await generateTraumaHandoverPDF(record);
    } catch (err) {
      console.error("Failed to generate PDF handover:", err);
      alert("Error generating certified PDF report. Please verify record history.");
    } finally {
      setExportingPdfId(null);
    }
  }, []);

  const handleExportFhir = useCallback(async (record: ClinicalAuditRecord) => {
    try {
      setExportingFhirId(record.patient_id);
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || localStorage.getItem("access_token");

      const res = await fetch(`${API_BASE_URL}/api/v1/sos/fhir/incident/${record.patient_id}`, {
        headers: {
          Authorization: `Bearer ${token || ''}`,
        },
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }

      const bundle = await res.json();
      const jsonStr = JSON.stringify(bundle, null, 2);
      const blob = new Blob([jsonStr], { type: "application/fhir+json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `KAIROS_FHIR_R4_${record.patient_id}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      console.error("Failed to export FHIR R4 bundle:", err);
      alert("Error exporting FHIR R4 transaction bundle. Please verify API Gateway connectivity.");
    } finally {
      setExportingFhirId(null);
    }
  }, []);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      const matchesCategory =
        triageFilter === "ALL" || (inc.triageCategory || "GENERAL").toUpperCase() === triageFilter;
      const matchesSearch =
        inc.patientId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (inc.medicalNotes || "").toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [incidents, triageFilter, searchQuery]);

  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      const matchesCategory =
        triageFilter === "ALL" || (log.triage_category || "GENERAL").toUpperCase() === triageFilter;
      const matchesSearch =
        log.patient_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (log.medical_notes || "").toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [auditLogs, triageFilter, searchQuery]);

  const totalEmergencies = analytics.reduce((acc, h) => acc + Number(h.total_emergencies || 0), 0);
  const totalAccepted = analytics.reduce((acc, h) => acc + Number(h.accepted_cases || 0), 0);
  const totalRejected = analytics.reduce((acc, h) => acc + Number(h.rejected_cases || 0), 0);

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 dark:text-slate-100 p-4 sm:p-6 md:p-8 font-sans transition-colors">
      <div className="max-w-[1600px] mx-auto">
        {socketStatus !== "CONNECTED" && (
          <div className="sticky top-0 z-50 mb-4 flex items-center justify-between rounded-2xl border border-red-500 bg-red-600 px-4 py-3 text-white shadow-xl animate-pulse">
            <div className="flex items-center gap-3">
              <span className="text-xl">⚠️</span>
              <div>
                <p className="font-mono text-xs font-black uppercase tracking-wider">
                  TELEMETRY GATEWAY DISCONNECTED — DISPLAYED DATA IS FROZEN
                </p>
                <p className="text-[11px] text-red-100">
                  {socketStatus === "RECONNECTING"
                    ? "Attempting automatic reconnection to API Gateway (:3005)..."
                    : "Socket link severed. Check network connectivity or API Gateway service."}
                </p>
              </div>
            </div>
            <span className="rounded-lg bg-black/30 px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider">
              {socketStatus}
            </span>
          </div>
        )}
        <TopCommandBar
          activeView={activeView}
          onViewChange={onViewChange}
          hospitalName={hospitalName}
          availableBeds={availableBeds}
          updatingBeds={updatingBeds}
          onUpdateBedCapacity={(b) => void updateBedCapacity(b)}
          isAudioMuted={isAudioMuted}
          onToggleAudio={toggleAudio}
          autoAcceptDemos={autoAcceptDemos}
          onToggleAutoAcceptDemos={setAutoAcceptDemos}
          onQuickDemoIncident={injectDemoIncident}
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-3">
          <MetricStatCard
            title="Total Dispatches"
            value={totalEmergencies}
            colorClass="text-slate-900"
            subtitle="Archived + active field requests"
          />
          <MetricStatCard
            title="Confirmed Cases Accepted"
            value={totalAccepted}
            colorClass="text-green-600"
            subtitle="In-transit & pre-hospital care"
          />
          <MetricStatCard
            title="Diverted Facilities"
            value={totalRejected}
            colorClass="text-red-600"
            subtitle="Re-routed via auto failover"
          />
        </section>

        {/* Filter Tabs */}
        <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-sm transition-colors">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">Triage:</span>
            {["ALL", "CARDIAC", "TRAUMA", "STROKE", "GENERAL"].map((cat) => (
              <button
                key={cat}
                onClick={() => setTriageFilter(cat)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  triageFilter === cat
                    ? "bg-slate-900 text-white shadow-sm dark:bg-sky-600 dark:text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
                }`}
              >
                {cat}
              </button>
            ))}
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 ml-4 mr-1">Domain Grid:</span>
            {["ALL", "TRAUMA", "CARDIAC", "NEURO", "METABOLIC", "PEDS_OB"].map((dom) => (
              <button
                key={dom}
                onClick={() => setDomainFilter(dom)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  domainFilter === dom
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-400 dark:hover:bg-blue-900/60"
                }`}
              >
                {dom}
              </button>
            ))}
          </div>

          <div className="flex-1 min-w-60 max-w-md">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient ID or clinical findings..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 transition"
            />
          </div>
        </section>

        <section className="mb-8 overflow-hidden rounded-2xl bg-white dark:bg-slate-900 shadow-sm border border-slate-200 dark:border-slate-800 transition-colors">
          <Suspense
            fallback={
              <div className="flex h-96 w-full items-center justify-center bg-slate-900/40 text-slate-400">
                <div className="flex items-center space-x-2 text-sm font-medium">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                  <span>Loading Live Fleet Map...</span>
                </div>
              </div>
            }
          >
            <EmergencyMap emergencies={filteredIncidents} liveAmbulances={liveAmbulances} nowTick={nowTick} />
          </Suspense>
        </section>

        {/* Active Incidents Stream with Full 25-Domain Monitoring Deck */}
        <section className="space-y-4 mb-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Active Incident Resuscitation Stream</h2>
            <span className="text-xs font-bold text-slate-400">{filteredIncidents.length} Active Unit(s)</span>
          </div>

          {filteredIncidents.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-sm">
            <p className="text-slate-300 font-medium">No incoming emergency incidents matching current filters.</p>
          </div>
        ) : (
          filteredIncidents.map((incident, index) => (
            <div key={`${incident.patientId}-${index}`}>
              <IncidentCard
                incident={incident}
                hospitalId={hospitalId ?? ""}
                socket={activeSocket}
                selectedDomainFilter={domainFilter}
                vitals={patientVitals[incident.patientId]}
                clinicalUpdates={clinicalUpdates[incident.patientId]}
                criticalAlarm={criticalAlarms[incident.patientId]}
                chats={incidentChats[incident.patientId]}
                replyValue={replyText[incident.patientId] || ""}
                onReplyChange={(val) => setReplyText((prev) => ({ ...prev, [incident.patientId]: val }))}
                onSendReply={() => handleSendReply(incident.patientId)}
                onAccept={() => handleAccept(incident.patientId, incident.hospitalName, index)}
                onReject={() => handleReject(incident.patientId, incident.hospitalName, index)}
                onAckTrauma={() => handleAcknowledgeTrauma(incident.patientId)}
                onStartTeleTriage={(patientId) => {
                  activeSocket?.emit("WEBRTC_START_CALL", {
                    patientId,
                    hospitalId,
                    callerRole: "HOSPITAL",
                  });
                  setActiveVideoCallPatientId(patientId);
                }}
                nowTick={nowTick}
              />

              {/* 25 Domain Modular Expansion Deck for the Active Patient */}
              <div className="mt-2 mb-6 p-4 rounded-2xl bg-slate-950 border border-slate-800">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Specialized Clinical Protocol Monitors ({domainFilter} View)
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(domainFilter === "ALL" || domainFilter === "TRAUMA") && (
                    <>
                      <LiveTbiProtocolTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveThoracicDecompressionTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveReboaTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveExtremityBlastTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveSpineExtricationTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveBurnResuscitationTile patientId={incident.patientId} socket={activeSocket} />
                    </>
                  )}
                  {(domainFilter === "ALL" || domainFilter === "CARDIAC") && (
                    <>
                      <LiveAcsCathLabTile patientId={incident.patientId} socket={activeSocket} />
                      <LivePulmonaryEmbolismTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveScapeAdhfTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveLvadEcmocTile patientId={incident.patientId} socket={activeSocket} />
                    </>
                  )}
                  {(domainFilter === "ALL" || domainFilter === "NEURO") && (
                    <>
                      <LiveStatusEpilepticusTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveBehavioralCrisisTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveToxicologyTile patientId={incident.patientId} socket={activeSocket} />
                    </>
                  )}
                  {(domainFilter === "ALL" || domainFilter === "METABOLIC") && (
                    <>
                      <LiveDkaHhsTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveHyperkalemiaTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveEndocrineCrisisTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveSepsisPressorTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveAnaphylaxisAirwayTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveThermoregulationTile patientId={incident.patientId} socket={activeSocket} />
                    </>
                  )}
                  {(domainFilter === "ALL" || domainFilter === "PEDS_OB") && (
                    <>
                      <LivePediatricBroselowTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveObstetricTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveDrowningTile patientId={incident.patientId} socket={activeSocket} />
                      <LiveMciCbrnTile patientId={incident.patientId} socket={activeSocket} />
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </section>

      <section className="mb-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Regional Incident Demand & Fleet Saturation</h2>
            <p className="text-xs text-slate-400">
              Spatial density calculated by clinical severity and live GPS ambulance positioning.
            </p>
          </div>
        </div>
        <Suspense
          fallback={
            <div className="flex h-64 w-full items-center justify-center bg-slate-900/40 text-slate-400">
              <div className="flex items-center space-x-2 text-sm font-medium">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                <span>Loading Fleet Density Heatmap...</span>
              </div>
            </div>
          }
        >
          <FleetHeatmap apiBaseUrl={API_BASE_URL} liveAmbulances={liveAmbulances} />
        </Suspense>
      </section>

      <AuditLedgerTable
        auditLogs={filteredAuditLogs}
        onReplay={(patientId) => setReplayPatientId(patientId)}
        onExportPDF={(record) => void handleExportPdf(record)}
        onExportFHIR={(record) => void handleExportFhir(record)}
        exportingId={exportingPdfId}
        exportingFhirId={exportingFhirId}
      />

      {replayPatientId && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
              <div className="flex items-center space-x-3 rounded-xl bg-slate-900 p-6 text-white shadow-2xl">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                <span className="font-medium text-sm">Initializing Telemetry Replay Engine...</span>
              </div>
            </div>
          }
        >
          <TelemetryReplayModal
            patientId={replayPatientId}
            onClose={() => setReplayPatientId(null)}
            apiBaseUrl={API_BASE_URL}
          />
        </Suspense>
      )}

      {traumaEscalationData && (
        <TraumaBayReadinessModal
          data={traumaEscalationData}
          onClose={() => setTraumaEscalationData(null)}
        />
      )}

      {activeVideoCallPatientId && hospitalId && (
        <LiveTeleTriageModal
          incidentId={activeVideoCallPatientId}
          patientId={activeVideoCallPatientId}
          hospitalId={hospitalId}
          socket={activeSocket}
          onClose={() => setActiveVideoCallPatientId(null)}
        />
      )}
      </div>
    </div>
  );
}