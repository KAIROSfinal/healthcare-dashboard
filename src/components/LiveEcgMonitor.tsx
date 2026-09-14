import { useEffect, useRef, useState } from 'react';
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

export default function LiveEcgMonitor({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [ecgData, setEcgData] = useState<EcgStreamPayload | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const sampleIndexRef = useRef<number>(0);

  useEffect(() => {
    if (!socket) return;

    const handleEcg = (payload: EcgStreamPayload) => {
      if (payload.patientId === patientId) {
        setEcgData(payload);
        sampleIndexRef.current = 0;
      }
    };

    socket.on('HOSPITAL_ECG_STREAM', handleEcg);
    return () => {
      socket.off('HOSPITAL_ECG_STREAM', handleEcg);
    };
  }, [socket, patientId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !ecgData || !ecgData.samples.length) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let x = 0;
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

    const midY = canvas.height / 2;
    const scaleY = canvas.height * 0.35;

    const render = () => {
      const samples = ecgData.samples;
      const currentSample = samples[sampleIndexRef.current % samples.length] ?? 0;
      const y = midY - currentSample * scaleY;

      ctx.fillStyle = '#050b14';
      ctx.fillRect(x + 1, 0, 12, canvas.height);

      ctx.strokeStyle = ecgData.aiAnalysis?.stElevationDetected ? '#ef4444' : '#10b981';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 6;
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);

      x += 2;
      sampleIndexRef.current++;

      if (x >= canvas.width) {
        x = 0;
        ctx.beginPath();
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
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

  return (
    <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950 p-4 shadow-xl">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              ai?.stElevationDetected ? 'bg-red-500 animate-ping' : 'bg-emerald-500 animate-pulse'
            }`}
          />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            12-LEAD TELEMETRY — {ecgData.rhythmClassification.replace(/_/g, ' ')}
          </span>
        </div>
        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-400">
          HR: {ecgData.heartRate} bpm
        </span>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-800 mb-3">
        <canvas ref={canvasRef} width={600} height={130} className="w-full h-28 block" />
      </div>

      {ai && (
        <div
          className={`rounded-lg p-3 text-xs border ${
            ai.stElevationDetected || ai.urgencyLevel === 'CRITICAL'
              ? 'bg-red-950/70 border-red-500/80 text-red-200'
              : 'bg-slate-900 border-slate-700 text-slate-300'
          }`}
        >
          <div className="flex items-center justify-between font-bold mb-1">
            <span className="uppercase tracking-wider text-[11px] text-red-400 flex items-center gap-1.5">
              <span>🤖</span> Gemini Vision AI Interpretation
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              Confidence: {Math.round(ai.confidence * 100)}%
            </span>
          </div>

          <p className="font-semibold text-white mb-2 leading-relaxed">{ai.clinicalSummary}</p>

          <div className="flex flex-wrap gap-2 text-[10px] font-bold">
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
