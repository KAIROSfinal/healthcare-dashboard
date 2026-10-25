import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface HyperkalemiaTelemetry {
  patient_id: string;
  potassium_meq_l?: number;
  missed_dialysis_sessions: number;
  ecg_stage: string;
  qrs_duration_ms?: number;
  severity_tier: string;
  calcium_administered: boolean;
  membrane_agent: string;
  dialysis_urgency: string;
  created_at: string;
}

function LiveHyperkalemiaTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<HyperkalemiaTelemetry | null>(null);

    const handleKStream = useCallback((payload: HyperkalemiaTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_HYPERKALEMIA_STREAM', handleKStream);
    return () => {
      socket.off('HOSPITAL_HYPERKALEMIA_STREAM', handleKStream);
    };
  }, [socket, handleKStream]);

  if (!data) return null;

  const isSineWave = data.severity_tier === 'CRITICAL_SINE_WAVE_ARREST' || data.ecg_stage === 'STAGE_4_SINE_WAVE';

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isSineWave ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isSineWave ? 'bg-red-500 animate-ping' : 'bg-amber-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Hyperkalemia & Conduction Arrest — Nephrology / Dialysis Command
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isSineWave ? 'bg-red-600 text-white' : 'bg-slate-800 text-amber-300'}`}>
          {data.severity_tier.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Serum K+ Level</span>
          <p className={`font-mono text-xl font-black ${data.potassium_meq_l && data.potassium_meq_l >= 6.5 ? 'text-red-400' : 'text-amber-400'}`}>
            {data.potassium_meq_l ? `${data.potassium_meq_l} mEq/L` : 'CLINICAL'}
          </p>
          <span className="text-[9px] text-slate-500">Missed Dialysis: {data.missed_dialysis_sessions}d</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">ECG Conduction</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">
            {data.ecg_stage.replace(/_/g, ' ')}
          </p>
          <span className="text-[9px] text-slate-500">QRS: {data.qrs_duration_ms ?? '--'} ms</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Membrane Stabilized</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.calcium_administered ? 'text-emerald-400' : 'text-red-400'}`}>
            {data.calcium_administered ? 'CALCIUM DELIVERED' : 'CALCIUM PENDING'}
          </p>
          <span className="text-[9px] text-slate-500 truncate">{data.membrane_agent}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Dialysis Urgency</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.dialysis_urgency.includes('EMERGENT') ? 'text-red-400' : 'text-slate-200'}`}>
            {data.dialysis_urgency.replace(/_/g, ' ')}
          </p>
          <span className="text-[9px] text-slate-500">Nephrologist Notified</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveHyperkalemiaTile);
