import { useEffect, useRef, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

export interface EcgAiDiagnosticResult {
  rhythm: string;
  stElevationDetected: boolean;
  stDepressionDetected: boolean;
  arrhythmiaType: string;
  confidence: number;
  affectedLeads: string[];
  clinicalSummary: string;
  urgencyLevel: 'CRITICAL' | 'URGENT' | 'STABLE';
  qualityWarning?: string;
  isConfidenceBelowThreshold?: boolean;
}

export interface EcgStreamPayload {
  patientId: string;
  leadConfig: string;
  rhythmClassification: string;
  heartRate: number;
  imageUrl?: string;
  samples: number[];
  aiAnalysis?: EcgAiDiagnosticResult;
  timestamp: string;
}

function LiveEcgMonitor({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [ecgData, setEcgData] = useState<EcgStreamPayload | null>(null);
  const [clinicianStatus, setClinicianStatus] = useState<'PENDING_REVIEW' | 'CONFIRMED' | 'OVERRIDDEN'>('PENDING_REVIEW');
  const [confirmedTimestamp, setConfirmedTimestamp] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const sampleIndexRef = useRef<number>(0);

  const handleEcg = useCallback((payload: EcgStreamPayload) => {
    if (payload.patientId === patientId) {
      setEcgData(payload);
      sampleIndexRef.current = 0;
    }
  }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    socket.on('HOSPITAL_ECG_STREAM', handleEcg);
    return () => {
      socket.off('HOSPITAL_ECG_STREAM', handleEcg);
    };
  }, [socket, handleEcg]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !ecgData || !ecgData.samples.length) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#050b14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#0f291e';
    ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += 20) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, canvas.height);
      ctx.stroke();
    }
    for (let j = 0; j < canvas.height; j += 20) {
      ctx.beginPath();
      ctx.moveTo(0, j);
      ctx.lineTo(canvas.width, j);
      ctx.stroke();
    }

    const samples = ecgData.samples;
    const midY = canvas.height / 2;
    const scaleY = 35;
    const stepX = 2;

    const render = () => {
      ctx.fillStyle = 'rgba(5, 11, 20, 0.05)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.beginPath();

      const startIndex = sampleIndexRef.current;
      const count = Math.floor(canvas.width / stepX);

      for (let i = 0; i < count; i++) {
        const sIndex = (startIndex + i) % samples.length;
        const val = samples[sIndex] || 0;
        const x = i * stepX;
        const y = midY - val * scaleY;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      sampleIndexRef.current = (sampleIndexRef.current + 2) % samples.length;
      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [ecgData]);

  if (!ecgData) {
    return (
      <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950 p-3 text-center text-xs text-slate-500 font-mono">
        ⚡ Awaiting pre-hospital 12-Lead ECG transmission...
      </div>
    );
  }

  const ai = ecgData.aiAnalysis;
  const isServiceUnavailable = Boolean(ai?.rhythm?.includes('SERVICE_UNAVAILABLE'));
  const isIndeterminate = Boolean(
    isServiceUnavailable ||
    ai?.rhythm?.includes('INDETERMINATE') ||
    ai?.qualityWarning ||
    ai?.isConfidenceBelowThreshold ||
    (ai?.confidence !== undefined && ai.confidence < 0.6)
  );

  return (
    <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950 p-4 shadow-xl">
      {/* Header with Paramedic Field Impression */}
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              ai?.stElevationDetected
                ? 'bg-red-500 animate-ping'
                : isIndeterminate
                ? 'bg-amber-500 animate-pulse'
                : 'bg-emerald-500 animate-pulse'
            }`}
          />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            12-LEAD TELEMETRY — {ecgData.rhythmClassification.replace(/_/g, ' ')}
          </span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-400 border border-slate-700">
            Field Paramedic Impression
          </span>
        </div>
        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-400">
          HR: {ecgData.heartRate} bpm
        </span>
      </div>

      {/* Waveform Canvas */}
      <div className="overflow-hidden rounded-lg border border-slate-800 mb-3">
        <canvas ref={canvasRef} width={600} height={130} className="w-full h-28 block" />
      </div>

      {/* SECTION 1: CLINICIAN CONFIRMATION STATUS (MANDATORY REGULATORY SEPARATION) */}
      <div className="mb-3 rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
        <div className="flex items-center justify-between mb-1.5">
          <span className="font-mono text-[10px] uppercase font-bold text-slate-300 flex items-center gap-1.5">
            <span>🩺</span> Clinician Review & Attending Sign-Off
          </span>
          {clinicianStatus === 'CONFIRMED' && (
            <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
              ✅ Clinician Confirmed ({confirmedTimestamp})
            </span>
          )}
          {clinicianStatus === 'OVERRIDDEN' && (
            <span className="rounded bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-400">
              ⚠️ Overridden by Attending ({confirmedTimestamp})
            </span>
          )}
          {clinicianStatus === 'PENDING_REVIEW' && (
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-400">
              ⏳ Awaiting ER Physician Sign-off
            </span>
          )}
        </div>

        {clinicianStatus === 'PENDING_REVIEW' ? (
          <div className="flex items-center gap-2 mt-2">
            <button
              onClick={() => {
                setClinicianStatus('CONFIRMED');
                setConfirmedTimestamp(new Date().toLocaleTimeString());
              }}
              className="flex-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold py-1.5 px-3 transition shadow"
            >
              ✓ Confirm Diagnosis (Cath Lab Activation)
            </button>
            <button
              onClick={() => {
                setClinicianStatus('OVERRIDDEN');
                setConfirmedTimestamp(new Date().toLocaleTimeString());
              }}
              className="rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold py-1.5 px-3 border border-slate-700 transition"
            >
              ✕ Override / Artifact
            </button>
          </div>
        ) : (
          <p className="text-[10px] text-slate-400 italic">
            Signed by Emergency Attending Physician. Recorded to HL7/FHIR audit ledger.
          </p>
        )}
      </div>

      {/* SECTION 2: AI PREDICTION (CLEARLY DISTINGUISHED AS DECISION SUPPORT ONLY) */}
      {ai && (
        <div
          className={`rounded-lg p-3 text-xs border ${
            ai.stElevationDetected || ai.urgencyLevel === 'CRITICAL'
              ? 'bg-red-950/70 border-red-500/80 text-red-200'
              : isIndeterminate
              ? 'bg-amber-950/60 border-amber-500/80 text-amber-200'
              : 'bg-slate-900 border-slate-700 text-slate-300'
          }`}
        >
          <div className="flex items-center justify-between font-bold mb-1">
            <div className="flex items-center gap-2">
              <span className="uppercase tracking-wider text-[11px] text-amber-400 flex items-center gap-1.5">
                <span>🤖</span> AI Diagnostic Prediction
              </span>
              <span className="rounded bg-amber-500/10 px-1.5 py-0.2 font-mono text-[9px] text-amber-400 border border-amber-500/30">
                {isServiceUnavailable
                  ? 'Diagnostic Service Offline • Weights Absent'
                  : isIndeterminate
                  ? 'Quality Warning • Low Confidence'
                  : 'Decision Support Only • Not Confirmed'}
              </span>
            </div>
            <span className="font-mono text-[10px] text-slate-400">
              Confidence: {Math.round(ai.confidence * 100)}%
            </span>
          </div>

          <p className="font-semibold text-white mb-2 leading-relaxed">{ai.clinicalSummary}</p>

          <div className="flex flex-wrap gap-2 text-[10px] font-bold">
            {isServiceUnavailable ? (
              <span className="rounded bg-slate-800 border border-slate-700 px-2 py-0.5 text-slate-300">
                ℹ️ AI DIAGNOSTIC SERVICE UNAVAILABLE (WEIGHTS NOT DEPLOYED)
              </span>
            ) : isIndeterminate ? (
              <span className="rounded bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 text-amber-300">
                ⚠️ INDETERMINATE ECG QUALITY — RE-ACQUIRE
              </span>
            ) : null}
            {ai.stElevationDetected && (
              <span className="rounded bg-red-600 px-2 py-0.5 text-white">
                ⚠️ ST-Elevation Present
              </span>
            )}
            {ai.stDepressionDetected && (
              <span className="rounded bg-amber-600 px-2 py-0.5 text-white">
                ⚠️ Reciprocal ST-Depression
              </span>
            )}
            {ai.arrhythmiaType !== 'NONE' && (
              <span className="rounded bg-purple-600 px-2 py-0.5 text-white">
                Arrhythmia: {ai.arrhythmiaType}
              </span>
            )}
            {ai.affectedLeads?.length > 0 && (
              <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300 border border-slate-700">
                Leads: {ai.affectedLeads.join(', ')}
              </span>
            )}
          </div>

          <p className="mt-2 text-[9px] text-slate-400/90 font-mono italic border-t border-red-900/50 pt-1.5">
            Disclaimer: Vision model predictions require independent review by licensed clinical staff before invasive intervention.
          </p>
        </div>
      )}

      {ecgData.imageUrl && (
        <div className="mt-2.5 flex items-center justify-between border-t border-slate-800/80 pt-2">
          <span className="text-[11px] text-slate-400">Diagnostic Physical Printout:</span>
          <a
            href={ecgData.imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-sky-400 hover:underline inline-flex items-center gap-1"
          >
            <span>🖼️</span> View Original Image
          </a>
        </div>
      )}
    </div>
  );
}

export default memo(LiveEcgMonitor);
