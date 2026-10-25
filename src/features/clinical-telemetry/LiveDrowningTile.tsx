import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface DrowningTelemetry {
  patient_id: string;
  szpilman_grade: string;
  mortality_risk_percentage: number;
  submersion_minutes: number;
  water_temperature_category: string;
  core_temperature_c: number;
  peep_cm_h2o: number;
  airway_mode: string;
  foamy_airway_present: boolean;
  created_at: string;
}

function LiveDrowningTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<DrowningTelemetry | null>(null);

    const handleDrown = useCallback((payload: DrowningTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_DROWNING_STREAM', handleDrown);
    return () => {
      socket.off('HOSPITAL_DROWNING_STREAM', handleDrown);
    };
  }, [socket, handleDrown]);

  if (!data) return null;

  const isSevere = data.szpilman_grade.includes('GRADE_4') || data.szpilman_grade.includes('GRADE_5') || data.szpilman_grade.includes('GRADE_6');

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isSevere ? 'bg-cyan-950/40 border-cyan-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isSevere ? 'bg-cyan-400 animate-ping' : 'bg-sky-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Submersion & Drowning Resuscitation — Szpilman Classification
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isSevere ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-cyan-300'}`}>
          {data.szpilman_grade.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Submersion Time</span>
          <p className="font-mono text-xl font-black text-cyan-400">
            {data.submersion_minutes} min
          </p>
          <span className="text-[9px] text-slate-500">Core: {data.core_temperature_c}°C</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Est. Mortality</span>
          <p className={`font-mono text-xl font-black ${data.mortality_risk_percentage > 20 ? 'text-red-400' : 'text-amber-400'}`}>
            {data.mortality_risk_percentage}%
          </p>
          <span className="text-[9px] text-slate-500">Szpilman Predictor</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">PEEP Target</span>
          <p className="font-mono text-xl font-black text-sky-400">
            {data.peep_cm_h2o} <span className="text-xs">cmH2O</span>
          </p>
          <span className="text-[9px] text-slate-500">{data.airway_mode.replace(/_/g, ' ')}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Surfactant Foam</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.foamy_airway_present ? 'text-pink-400' : 'text-emerald-400'}`}>
            {data.foamy_airway_present ? 'FOAM ACTIVE (NO SUCTION)' : 'AIRWAY CLEAR'}
          </p>
          <span className="text-[9px] text-slate-500">Positive Pressure Maintained</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveDrowningTile);
