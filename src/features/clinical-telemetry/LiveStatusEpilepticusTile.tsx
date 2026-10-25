import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface SeizureTelemetry {
  patient_id: string;
  duration_minutes: number;
  status_stage: string;
  recommended_drug: string;
  recommended_dose: string;
  benzo_doses_delivered: number;
  is_refractory: boolean;
  created_at: string;
}

function LiveStatusEpilepticusTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<SeizureTelemetry | null>(null);

    const handleSeizure = useCallback((payload: SeizureTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_SEIZURE_STREAM', handleSeizure);
    return () => {
      socket.off('HOSPITAL_SEIZURE_STREAM', handleSeizure);
    };
  }, [socket, handleSeizure]);

  if (!data) return null;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${data.is_refractory ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${data.is_refractory ? 'bg-red-500 animate-ping' : 'bg-amber-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Status Epilepticus & Seizure Staging (t1/t2 Protocol)
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${data.is_refractory ? 'bg-red-600 text-white' : 'bg-slate-800 text-amber-300'}`}>
          {data.status_stage.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Duration Clock</span>
          <p className={`font-mono text-xl font-black ${data.duration_minutes >= 20 ? 'text-red-400' : 'text-amber-400'}`}>
            {data.duration_minutes} min
          </p>
          <span className="text-[9px] text-slate-500">{data.duration_minutes >= 20 ? 't2 Refractory Threshold' : 't1 Active Convulsion'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Escalation Drug</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">{data.recommended_drug}</p>
          <span className="text-[9px] text-slate-500">{data.recommended_dose}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Benzos Delivered</span>
          <p className="font-mono text-base font-black text-rose-400 mt-0.5">
            {data.benzo_doses_delivered} Dose(s)
          </p>
          <span className="text-[9px] text-slate-500">First-Line Saturation</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Neuro-ICU Prep</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.is_refractory ? 'text-red-400' : 'text-emerald-400'}`}>
            {data.is_refractory ? 'PROPOFOL/RSI READY' : 'ROOM AIRWAY READY'}
          </p>
          <span className="text-[9px] text-slate-500">EEG Lead Placement Alert</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveStatusEpilepticusTile);
