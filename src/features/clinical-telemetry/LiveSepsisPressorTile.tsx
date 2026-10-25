import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface SepsisTelemetry {
  patient_id: string;
  mean_arterial_pressure: number;
  qsofa_score: number;
  sepsis_tier: string;
  vasopressor_indicated: boolean;
  first_line_pressor_rate: string;
  fluids_given_ml: number;
  created_at: string;
}

function LiveSepsisPressorTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<SepsisTelemetry | null>(null);

    const handleSepsis = useCallback((payload: SepsisTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_SEPSIS_STREAM', handleSepsis);
    return () => {
      socket.off('HOSPITAL_SEPSIS_STREAM', handleSepsis);
    };
  }, [socket, handleSepsis]);

  if (!data) return null;

  const isShock = data.vasopressor_indicated || data.sepsis_tier === 'SEPTIC_SHOCK';

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isShock ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isShock ? 'bg-red-500 animate-ping' : 'bg-amber-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Pre-Hospital Sepsis & Hemodynamic Vasopressor Command
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isShock ? 'bg-red-600 text-white' : 'bg-slate-800 text-amber-300'}`}>
          {data.sepsis_tier.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Mean Arterial (MAP)</span>
          <p className={`font-mono text-xl font-black ${data.mean_arterial_pressure < 65 ? 'text-red-400' : 'text-emerald-400'}`}>
            {data.mean_arterial_pressure} <span className="text-xs">mmHg</span>
          </p>
          <span className="text-[9px] text-slate-500">Target ≥ 65 mmHg</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">qSOFA Acuity</span>
          <p className={`font-mono text-xl font-black ${data.qsofa_score >= 2 ? 'text-amber-400' : 'text-slate-200'}`}>
            {data.qsofa_score} / 3
          </p>
          <span className="text-[9px] text-slate-500">{data.qsofa_score >= 2 ? 'High Mortality Risk' : 'Low Severity'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Levophed Infusion</span>
          <p className="font-mono text-sm font-black text-rose-400 mt-1 truncate">
            {data.vasopressor_indicated ? data.first_line_pressor_rate : 'NOT RUNNING'}
          </p>
          <span className="text-[9px] text-slate-500">Norepinephrine Active</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Fluids Delivered</span>
          <p className="font-mono text-sm font-black text-sky-400 mt-1">
            {data.fluids_given_ml} mL
          </p>
          <span className="text-[9px] text-slate-500">Surviving Sepsis 30mL/kg</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveSepsisPressorTile);
