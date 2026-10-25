import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface EndocrineTelemetry {
  patient_id: string;
  primary_crisis_type: string;
  bwps_score: number | null;
  steroid_administered: boolean;
  steroid_agent: string;
  temperature_c: number;
  glucose_mg_dl: number;
  created_at: string;
}

function LiveEndocrineCrisisTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<EndocrineTelemetry | null>(null);

    const handleEndo = useCallback((payload: EndocrineTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_ENDOCRINE_STREAM', handleEndo);
    return () => {
      socket.off('HOSPITAL_ENDOCRINE_STREAM', handleEndo);
    };
  }, [socket, handleEndo]);

  if (!data) return null;

  const isSevere = data.primary_crisis_type === 'THYROID_STORM' || data.primary_crisis_type === 'ACUTE_ADRENAL_CRISIS';

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isSevere ? 'bg-amber-950/40 border-amber-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isSevere ? 'bg-amber-500 animate-ping' : 'bg-emerald-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Endocrine Crisis & Adrenal Receptor Gate — {data.primary_crisis_type.replace(/_/g, ' ')}
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isSevere ? 'bg-amber-600 text-white' : 'bg-slate-800 text-emerald-300'}`}>
          {data.bwps_score !== null ? `BWPS ${data.bwps_score} (STORM)` : 'ENDOCRINE ALERT'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Core Temp / Glycemia</span>
          <p className="font-mono text-base font-black text-rose-400 mt-0.5">
            {data.temperature_c}°C • {data.glucose_mg_dl} <span className="text-[9px]">mg/dL</span>
          </p>
          <span className="text-[9px] text-slate-500">Thermoregulation Shift</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Stress Steroid State</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.steroid_administered ? 'text-emerald-400' : 'text-red-400'}`}>
            {data.steroid_administered ? 'CORTICOSTEROID GIVEN' : 'STEROID PENDING'}
          </p>
          <span className="text-[9px] text-slate-500">{data.steroid_agent}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Adrenergic Receptors</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.steroid_administered ? 'text-emerald-400' : 'text-amber-400'}`}>
            {data.steroid_administered ? 'RECEPTORS RESPONSIVE' : 'VASOPRESSORS REFRACTORY'}
          </p>
          <span className="text-[9px] text-slate-500">Cortisol Dependent</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Endocrine Response</span>
          <p className="font-mono text-sm font-black text-sky-400 mt-0.5">ICU PREP</p>
          <span className="text-[9px] text-slate-500">Endocrinologist Alerted</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveEndocrineCrisisTile);
