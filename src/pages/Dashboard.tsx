import { useEffect, useState, useCallback, useMemo, memo } from "react";
import { createSocket } from "../services/socket";
import type { Socket } from "socket.io-client";
import type { EmergencyIncident } from "../types/emergency";
import EmergencyMap from "../components/EmergencyMap";
import FleetHeatmap from "../components/FleetHeatmap";
import TelemetryReplayModal from "../components/TelemetryReplayModal";
import ResourceChecklistPanel from "../components/ResourceChecklistPanel";

// Core Telemetry & Diagnostics
import LiveEcgMonitor from "../components/LiveEcgMonitor";
import LiveMedicationLedger from "../components/LiveMedicationLedger";
import LivePocusViewer from "../components/LivePocusViewer";
import LiveShockIndexMonitor from "../components/LiveShockIndexMonitor";
import LiveStrokeMonitor from "../components/LiveStrokeMonitor";
import LiveVentilatorMonitor from "../components/LiveVentilatorMonitor";
import LiveBloodProductMonitor from "../components/LiveBloodProductMonitor";
import LiveAbgMonitor from "../components/LiveAbgMonitor";

// 25 Modular Clinical Domain Monitors
import LiveBurnResuscitationTile from "../components/LiveBurnResuscitationTile";
import LivePediatricBroselowTile from "../components/LivePediatricBroselowTile";
import LiveTbiProtocolTile from "../components/LiveTbiProtocolTile";
import LiveThermoregulationTile from "../components/LiveThermoregulationTile";
import LiveObstetricTile from "../components/LiveObstetricTile";
import LiveToxicologyTile from "../components/LiveToxicologyTile";
import LiveSepsisPressorTile from "../components/LiveSepsisPressorTile";
import LiveBehavioralCrisisTile from "../components/LiveBehavioralCrisisTile";
import LiveThoracicDecompressionTile from "../components/LiveThoracicDecompressionTile";
import LiveAcsCathLabTile from "../components/LiveAcsCathLabTile";
import LiveAnaphylaxisAirwayTile from "../components/LiveAnaphylaxisAirwayTile";
import LiveReboaTile from "../components/LiveReboaTile";
import LiveLvadEcmocTile from "../components/LiveLvadEcmocTile";
import LivePulmonaryEmbolismTile from "../components/LivePulmonaryEmbolismTile";
import LiveDkaHhsTile from "../components/LiveDkaHhsTile";
import LiveStatusEpilepticusTile from "../components/LiveStatusEpilepticusTile";
import LiveHyperkalemiaTile from "../components/LiveHyperkalemiaTile";
import LiveScapeAdhfTile from "../components/LiveScapeAdhfTile";
import LiveEndocrineCrisisTile from "../components/LiveEndocrineCrisisTile";
import LiveDrowningTile from "../components/LiveDrowningTile";
import LiveMciCbrnTile from "../components/LiveMciCbrnTile";
import LiveExtremityBlastTile from "../components/LiveExtremityBlastTile";
import LiveSpineExtricationTile from "../components/LiveSpineExtricationTile";

import TraumaBayReadinessModal from "../components/TraumaBayReadinessModal";
import LiveTeleTriageModal from "../components/LiveTeleTriageModal";
import { supabase } from "../lib/supabase";
import { soundService } from "../services/audio";
import { generateTraumaHandoverPDF, type ClinicalAuditRecord } from "../services/pdfService";
import { decryptTelemetryPayload } from "../utils/phiDecryptor";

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
  heartRate: string;
  bloodPressure: string;
  spo2: string;
  isEncrypted?: boolean;
  analysis?: VitalsAnalysis;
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
  }) => (
    <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{title}</p>
      <p className={`mt-2 text-3xl font-black tracking-tight ${colorClass}`}>{value}</p>
      {subtitle && <p className="mt-1 text-[11px] font-medium text-slate-400">{subtitle}</p>}
    </div>
  )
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
  }: IncidentCardProps) => {
    return (
      <div
        className={`rounded-2xl border-l-8 bg-white p-6 shadow-md transition-all ${
          incident.action === "Accepted"
            ? "border-green-600 shadow-green-900/5"
            : incident.action === "Rejected"
            ? "border-red-600 opacity-60"
            : "border-red-600"
        }`}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2
            className={`text-xl font-black tracking-wide ${
              incident.action === "Accepted"
                ? "text-green-600"
                : incident.action === "Rejected"
                ? "text-red-600"
                : "text-red-600"
            }`}
          >
            {incident.action === "Accepted"
              ? "✅ Emergency Accepted"
              : incident.action === "Rejected"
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
                incident.triageCategory === "CARDIAC" || incident.triageCategory === "TRAUMA"
                  ? "bg-red-500/10 text-red-600 border border-red-200"
                  : incident.triageCategory === "STROKE"
                  ? "bg-amber-500/10 text-amber-600 border border-amber-200"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {incident.triageCategory || "GENERAL"}
            </span>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Paramedic Notes</p>
            <p className="font-medium text-slate-700 text-sm truncate">{incident.medicalNotes || "None provided"}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Coordinates</p>
            <p className="font-mono text-sm font-semibold text-slate-600">
              {incident.location?.lat ? incident.location.lat.toFixed(4) : "0.0000"},{" "}
              {incident.location?.lng ? incident.location.lng.toFixed(4) : "0.0000"}
            </p>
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
          {vitals?.isEncrypted && (
            <span className="absolute top-2 right-3 rounded bg-emerald-500/20 px-2 py-0.5 text-[9px] font-mono font-bold text-emerald-400 border border-emerald-500/40">
              🔒 E2EE Decrypted (AES-GCM)
            </span>
          )}
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400">Heart Rate</span>
            <p className="font-mono text-lg font-black text-red-400">{vitals?.heartRate ?? "115"} bpm</p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400">Blood Pressure</span>
            <p className="font-mono text-lg font-black text-sky-400">{vitals?.bloodPressure ?? "120/80"}</p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400">SpO2 Level</span>
            <p className="font-mono text-lg font-black text-emerald-400">{vitals?.spo2 ?? "94"}%</p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400">Severity Metric</span>
            <p
              className={`text-sm font-black uppercase ${
                vitals?.analysis?.severity === "CRITICAL"
                  ? "text-red-400"
                  : vitals?.analysis?.severity === "WARNING"
                  ? "text-amber-400"
                  : "text-emerald-400"
              }`}
            >
              {vitals?.analysis?.severity ?? "NORMAL"}
            </p>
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

        {/* 25 Domain Modular Diagnostic Tiles */}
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
              <p className="text-center text-xs text-slate-500">No telemetry communications logged yet.</p>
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

        {!incident.action && (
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
    exportingId,
  }: {
    auditLogs: ClinicalAuditRecord[];
    onReplay: (patientId: string) => void;
    onExportPDF: (record: ClinicalAuditRecord) => Promise<void> | void;
    exportingId: string | null;
  }) => (
    <div className="mt-8 rounded-2xl border border-slate-700 bg-slate-850 p-6 text-white shadow-xl">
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
                <td colSpan={5} className="py-6 text-center text-slate-500">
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

export default function Dashboard() {
  const [incidents, setIncidents] = useState<IncidentWithAction[]>([]);
  const [analytics, setAnalytics] = useState<HospitalAnalytics[]>([]);
  const [hospitalName, setHospitalName] = useState("Hospital");
  const [hospitalId, setHospitalId] = useState<string | null>(null);
  const [availableBeds, setAvailableBeds] = useState<number>(0);
  const [updatingBeds, setUpdatingBeds] = useState(false);
  const [liveAmbulances, setLiveAmbulances] = useState<Record<string, { lat: number; lng: number; heading?: number }>>({});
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
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);

  const [activeSocket, setActiveSocket] = useState<Socket | null>(null);
  const [clinicalUpdates, setClinicalUpdates] = useState<Record<string, any[]>>({});

  const toggleAudio = useCallback(() => {
    setIsAudioMuted((prev) => {
      const next = !prev;
      localStorage.setItem("KAIROS_AUDIO_MUTED", String(next));
      return next;
    });
  }, []);

  const triggerChime = useCallback(() => {
    if (isAudioMuted) return;
    try {
      soundService.playEmergencyChime();
    } catch (err) {
      console.warn("Audio chime prevented:", err);
    }
  }, [isAudioMuted]);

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

  useEffect(() => {
    let isMounted = true;

    const initDashboard = async () => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user || !isMounted) return;
      setHospitalId(user.id);

      const { data: hospData, error: hospError } = await supabase
        .from("hospitals")
        .select("name, available_beds")
        .eq("id", user.id)
        .single();

      if (!hospError && hospData && isMounted) {
        setHospitalName(hospData.name);
        setAvailableBeds(hospData.available_beds ?? 0);
      }

      const { data: incidentData, error: incError } = await supabase
        .from("EmergencyIncident")
        .select("*")
        .eq("assigned_hospital_id", user.id)
        .eq("status", "PENDING")
        .order("createdAt", { ascending: false })
        .limit(10);

      if (!incError && incidentData && isMounted) {
        const mapped: IncidentWithAction[] = (incidentData as unknown as RawIncidentPayload[]).map((incident) => {
          const eta =
            incident.etaMinutes ??
            incident.eta_minutes ??
            (incident.eta_seconds ? Math.round(Number(incident.eta_seconds) / 60) : 5);

          const durationSeconds = Number(eta) * 60;

          return {
            patientId: String(incident.patientId || incident.patient_id || "UNKNOWN"),
            hospitalName: String(incident.assigned_hospital_name || "Hospital"),
            etaMinutes: Number(eta),
            remainingSeconds: durationSeconds,
            targetArrivalEpochMs: Date.now() + durationSeconds * 1000,
            routeCoordinates: incident.routeCoordinates || [],
            triageCategory: String(incident.triageCategory || incident.triage_category || "GENERAL"),
            medicalNotes: String(incident.medicalNotes || incident.medical_notes || "None provided"),
            location: {
              lat: Number(incident.latitude ?? incident.lat ?? incident.location?.lat ?? 0),
              lng: Number(incident.longitude ?? incident.lng ?? incident.location?.lng ?? 0),
            },
          };
        });
        setIncidents(mapped);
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

useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    const socketInstance = createSocket(token);

    // Call setActiveSocket via requestAnimationFrame or direct tick without storing unused timer variable
    const timerId = window.setTimeout(() => {
      setActiveSocket(socketInstance);
    }, 0);

    const handleEmergency = (raw: RawIncidentPayload) => {
      triggerChime();
      const eta = raw.etaMinutes ?? raw.eta_minutes ?? 5;
      const durationSeconds = Number(eta) * 60;

      const mappedIncident: IncidentWithAction = {
        patientId: String(raw.patientId || raw.patient_id || "UNKNOWN"),
        hospitalName: String(raw.hospitalName || "Hospital"),
        etaMinutes: Number(eta),
        remainingSeconds: durationSeconds,
        targetArrivalEpochMs: Date.now() + durationSeconds * 1000,
        routeCoordinates: raw.routeCoordinates || [],
        triageCategory: String(raw.triageCategory || raw.triage_category || "GENERAL"),
        medicalNotes: String(raw.medicalNotes || raw.medical_notes || "None provided"),
        location: {
          lat: Number(raw.latitude ?? raw.lat ?? raw.location?.lat ?? 0),
          lng: Number(raw.longitude ?? raw.lng ?? raw.location?.lng ?? 0),
        },
      };

      setIncidents((prev) => [mappedIncident, ...prev]);
    };

    const handleAmbulanceLocation = (payload: {
      patientId: string;
      lat: number;
      lng: number;
      heading?: number;
    }) => {
      setLiveAmbulances((prev) => ({
        ...prev,
        [payload.patientId]: { lat: payload.lat, lng: payload.lng, heading: payload.heading },
      }));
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
      if (payload.currentLocation) {
        setLiveAmbulances((prev) => ({
          ...prev,
          [payload.patientId]: {
            lat: payload.currentLocation!.latitude,
            lng: payload.currentLocation!.longitude,
            heading: payload.currentLocation!.heading,
          },
        }));
      }

      if (payload.latestVitals?.heartRate) {
        let finalHr = payload.latestVitals.heartRate;
        let finalBp = payload.latestVitals.bloodPressure || "120/80";
        let finalSpo2 = payload.latestVitals.spo2 || "98";
        let isEncrypted = false;

        if (finalHr.startsWith("ENC:")) {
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
      triggerChime();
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
      triggerChime();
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
      setIncidents((prev) => prev.filter((inc) => inc.patientId !== payload.patientId));
      setTimeout(() => {
        void fetchAuditLogs();
      }, 1200);
    };

    const handleTraumaBayEscalated = (data: TraumaBayAlertPayload) => {
      triggerChime();
      setTraumaEscalationData(data);
    };

    const handleIncomingCall = (payload: { patientId: string }) => {
      triggerChime();
      setActiveVideoCallPatientId(payload.patientId);
    };

    socketInstance.on("EMERGENCY_BROADCAST", handleEmergency);
    socketInstance.on("AMBULANCE_LOCATION_UPDATE", handleAmbulanceLocation);
    socketInstance.on("HOSPITAL_VITALS_UPDATE", handleVitalsUpdate);
    socketInstance.on("HOSPITAL_TELEMETRY_TRACK_STREAM", handleTelemetryTrackStream);
    socketInstance.on("CRITICAL_VITALS_ALARM", handleCriticalVitalsAlarm);
    socketInstance.on("HOSPITAL_CHAT_MESSAGE", handleHospitalChat);
    socketInstance.on("HOSPITAL_PATIENT_ARRIVED", handlePatientArrived);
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
      socketInstance.off("EMERGENCY_BROADCAST", handleEmergency);
      socketInstance.off("AMBULANCE_LOCATION_UPDATE", handleAmbulanceLocation);
      socketInstance.off("HOSPITAL_VITALS_UPDATE", handleVitalsUpdate);
      socketInstance.off("HOSPITAL_TELEMETRY_TRACK_STREAM", handleTelemetryTrackStream);
      socketInstance.off("CRITICAL_VITALS_ALARM", handleCriticalVitalsAlarm);
      socketInstance.off("HOSPITAL_CHAT_MESSAGE", handleHospitalChat);
      socketInstance.off("HOSPITAL_PATIENT_ARRIVED", handlePatientArrived);
      socketInstance.off("TRAUMA_BAY_ESCALATED", handleTraumaBayEscalated);
      socketInstance.off("WEBRTC_INCOMING_CALL", handleIncomingCall);
      socketInstance.off("CLINICAL_UPDATE");
      window.clearTimeout(timerId);
      socketInstance.disconnect();
      setActiveSocket(null);
    };
  }, [fetchAuditLogs, triggerChime]);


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
    (patientId: string, hospitalNameParam: string, index: number) => {
      activeSocket?.emit("HOSPITAL_ACCEPTED", { patientId, hospitalName: hospitalNameParam });
      void updateBedCapacity(Math.max(0, availableBeds - 1));

      setIncidents((prev) => prev.map((inc, i) => (i === index ? { ...inc, action: "Accepted" } : inc)));
      setTimeout(() => {
        void fetchAnalytics();
      }, 1000);
    },
    [activeSocket, availableBeds, updateBedCapacity, fetchAnalytics]
  );

  const handleReject = useCallback(
    (patientId: string, hospitalNameParam: string, index: number) => {
      activeSocket?.emit("HOSPITAL_REJECTED", { patientId, hospitalName: hospitalNameParam });

      setIncidents((prev) => prev.map((inc, i) => (i === index ? { ...inc, action: "Rejected" } : inc)));
      setTimeout(() => {
        void fetchAnalytics();
      }, 1000);
    },
    [activeSocket, fetchAnalytics]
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

  const handleExportPdf = useCallback(async (record: ClinicalAuditRecord) => {
    try {
      setExportingPdfId(record.patient_id);
      await generateTraumaHandoverPDF(record);
    } catch (err) {
      console.error("Failed to generate PDF handover:", err);
      alert("Error generating certified PDF report. Please verify record history.");
    } finally {
      setExportingPdfId(null);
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
    <div className="min-h-screen bg-slate-100 p-6 md:p-8 font-sans">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">{hospitalName} Emergency Command</h1>
            <span className="rounded-full bg-red-600/10 px-2.5 py-0.5 text-xs font-black text-red-600 border border-red-200">
              25-DOMAIN UNIFIED GRID
            </span>
          </div>
          <p className="text-sm text-slate-500 font-medium">
            Full Pre-Hospital Diagnostic Resuscitation & Multispecialty Telemetry
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={toggleAudio}
            className={`rounded-2xl border px-4 py-3 text-xs font-bold transition flex items-center gap-2 shadow-sm ${
              isAudioMuted
                ? "bg-slate-200 border-slate-300 text-slate-600 hover:bg-slate-300"
                : "bg-white border-slate-200 text-emerald-600 hover:border-emerald-300"
            }`}
          >
            <span>{isAudioMuted ? "🔇" : "🔔"}</span>
            <span>{isAudioMuted ? "Audio Muted" : "Chime Active"}</span>
          </button>

          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-2.5 shadow-sm">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Available Beds</p>
              <p className="text-2xl font-black text-blue-600">{availableBeds}</p>
            </div>
            <div className="flex gap-1.5 border-l border-slate-200 pl-4">
              <button
                onClick={() => void updateBedCapacity(availableBeds - 1)}
                disabled={updatingBeds || availableBeds <= 0}
                className="rounded-lg bg-red-50 px-3 py-1 font-bold text-red-600 hover:bg-red-100 disabled:opacity-40 transition"
              >
                -
              </button>
              <button
                onClick={() => void updateBedCapacity(availableBeds + 1)}
                disabled={updatingBeds}
                className="rounded-lg bg-green-50 px-3 py-1 font-bold text-green-600 hover:bg-green-100 disabled:opacity-40 transition"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </header>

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
      <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">Triage:</span>
          {["ALL", "CARDIAC", "TRAUMA", "STROKE", "GENERAL"].map((cat) => (
            <button
              key={cat}
              onClick={() => setTriageFilter(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                triageFilter === cat
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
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
                  : "bg-blue-50 text-blue-600 hover:bg-blue-100"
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
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition"
          />
        </div>
      </section>

      <section className="mb-8 overflow-hidden rounded-2xl bg-white shadow-sm border border-slate-200">
        <EmergencyMap emergencies={filteredIncidents} liveAmbulances={liveAmbulances} />
      </section>

      {/* Active Incidents Stream with Full 25-Domain Monitoring Deck */}
      <section className="space-y-4 mb-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Active Incident Resuscitation Stream</h2>
          <span className="text-xs font-bold text-slate-400">{filteredIncidents.length} Active Unit(s)</span>
        </div>

        {filteredIncidents.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <p className="text-slate-500 font-medium">No incoming emergency incidents matching current filters.</p>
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
            <p className="text-xs text-slate-500">
              Spatial density calculated by clinical severity and live GPS ambulance positioning.
            </p>
          </div>
        </div>
        <FleetHeatmap apiBaseUrl={API_BASE_URL} liveAmbulances={liveAmbulances} />
      </section>

      <AuditLedgerTable
        auditLogs={filteredAuditLogs}
        onReplay={(patientId) => setReplayPatientId(patientId)}
        onExportPDF={(record) => void handleExportPdf(record)}
        exportingId={exportingPdfId}
      />

      {replayPatientId && (
        <TelemetryReplayModal
          patientId={replayPatientId}
          onClose={() => setReplayPatientId(null)}
          apiBaseUrl={API_BASE_URL}
        />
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
  );
}
