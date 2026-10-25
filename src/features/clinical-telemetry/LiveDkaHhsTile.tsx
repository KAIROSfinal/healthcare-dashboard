import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface DkaTelemetry {
  patient_id: string;
  blood_glucose: number;
  serum_ketones: number;
  potassium: number;
  metabolic_syndrome: string;
  effective_osmolality: number | null;
  corrected_sodium: number | null;
  insulin_gate_cleared: boolean;
  initial_fluid_rate_ml_per_hr: number;
  created_at: string;
}

function LiveDkaHhsTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<DkaTelemetry | null>(null);

    const handleDka = useCallback((payload: DkaTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_DKA_STREAM', handleDka);
    return () => {
      socket.off('HOSPITAL_DKA_STREAM', handleDka);
    };
  }, [socket, handleDka]);

  if (!data) return null;

  const isSevere = data.metabolic_syndrome.includes('SEVERE') || !data.insulin_gate_cleared;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isSevere ? 'bg-amber-950/40 border-amber-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isSevere ? 'bg-amber-500 animate-ping' : 'bg-emerald-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            DKA / HHS Metabolic & Potassium Insulin Gate Command
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isSevere ? 'bg-amber-600 text-white' : 'bg-slate-800 text-emerald-300'}`}>
          {data.metabolic_syndrome.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Glucose / Ketones</span>
          <p className="font-mono text-base font-black text-rose-400 mt-0.5">
            {data.blood_glucose} <span className="text-[10px]">mg/dL</span>
          </p>
          <span className="text-[9px] text-slate-500">β-OHB: {data.serum_ketones} mmol/L</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Insulin Safety Gate</span>
          <p className={`font-mono text-xs font-black mt-1.5 ${data.insulin_gate_cleared ? 'text-emerald-400' : 'text-red-400'}`}>
            {data.insulin_gate_cleared ? 'CLEARED (K ≥ 3.3)' : 'HOLD INSULIN (HYPOKALEMIA)'}
          </p>
          <span className="text-[9px] text-slate-500">K+: {data.potassium} mEq/L</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Effective Osmolality</span>
          <p className="font-mono text-base font-black text-amber-400 mt-0.5">
            {data.effective_osmolality ? `${data.effective_osmolality} mOsm` : '--'}
          </p>
          <span className="text-[9px] text-slate-500">Corr. Na: {data.corrected_sodium ?? '--'} mEq/L</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Rehydration Rate</span>
          <p className="font-mono text-sm font-black text-sky-400 mt-1">
            {data.initial_fluid_rate_ml_per_hr} mL/hr
          </p>
          <span className="text-[9px] text-slate-500">Isotonic Expansion</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveDkaHhsTile);
