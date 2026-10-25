import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface AnaphylaxisTelemetry {
  patient_id: string;
  trigger: string;
  severity: string;
  lemon_score: number;
  airway_difficulty_tier: string;
  epinephrine_dose_given: string;
  doses_administered: number;
  angioedema_present: boolean;
  stridor_present: boolean;
  created_at: string;
}

function LiveAnaphylaxisAirwayTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<AnaphylaxisTelemetry | null>(null);

    const handleAnaphylaxis = useCallback((payload: AnaphylaxisTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_ANAPHYLAXIS_STREAM', handleAnaphylaxis);
    return () => {
      socket.off('HOSPITAL_ANAPHYLAXIS_STREAM', handleAnaphylaxis);
    };
  }, [socket, handleAnaphylaxis]);

  if (!data) return null;

  const isDifficultAirway = data.lemon_score >= 3 || data.angioedema_present;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isDifficultAirway ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isDifficultAirway ? 'bg-red-500 animate-ping' : 'bg-amber-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Anaphylactic Shock & LEMON Airway Command
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isDifficultAirway ? 'bg-red-600 text-white' : 'bg-slate-800 text-amber-300'}`}>
          {isDifficultAirway ? '🚨 CRITICAL AIRWAY ALERT' : data.severity.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">LEMON Score</span>
          <p className={`font-mono text-xl font-black ${data.lemon_score >= 3 ? 'text-red-400' : 'text-emerald-400'}`}>
            {data.lemon_score} / 5
          </p>
          <span className="text-[9px] text-slate-500">{data.airway_difficulty_tier.replace(/_/g, ' ')}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Epinephrine Total</span>
          <p className="font-mono text-base font-black text-rose-400 mt-1 truncate">
            {data.doses_administered} Dose(s) ({data.epinephrine_dose_given})
          </p>
          <span className="text-[9px] text-slate-500">1:1,000 IM Route</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Suspected Trigger</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">{data.trigger}</p>
          <span className="text-[9px] text-slate-500">Antigen Induction</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Angioedema / Stridor</span>
          <p className={`font-mono text-sm font-black mt-1 ${data.angioedema_present || data.stridor_present ? 'text-red-400' : 'text-slate-200'}`}>
            {data.angioedema_present ? 'POSITIVE EDEMA' : 'CLEAR AIRWAY'}
          </p>
          <span className="text-[9px] text-slate-500">{data.stridor_present ? 'Stridor Documented' : 'No Stridor'}</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveAnaphylaxisAirwayTile);
