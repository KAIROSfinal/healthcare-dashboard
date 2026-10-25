import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface ToxicologyTelemetry {
  patient_id: string;
  substance: string;
  route: string;
  hours_ago: number;
  toxidrome: string;
  primary_antidote: string;
  starting_dose: string;
  hazmat_decon_required: boolean;
  created_at: string;
}

function LiveToxicologyTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<ToxicologyTelemetry | null>(null);

    const handleTox = useCallback((payload: ToxicologyTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_TOXICOLOGY_STREAM', handleTox);
    return () => {
      socket.off('HOSPITAL_TOXICOLOGY_STREAM', handleTox);
    };
  }, [socket, handleTox]);

  if (!data) return null;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${data.hazmat_decon_required ? 'bg-amber-950/40 border-amber-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${data.hazmat_decon_required ? 'bg-amber-500 animate-ping' : 'bg-emerald-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Toxicology & Hazmat CBRN Response — {data.toxidrome} Toxidrome
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${data.hazmat_decon_required ? 'bg-amber-600 text-white' : 'bg-slate-800 text-emerald-300'}`}>
          {data.hazmat_decon_required ? '☣️ DECON CHAMBER PRE-ALERT' : 'ISOLATION PREPARED'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Suspected Agent</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">{data.substance}</p>
          <span className="text-[9px] text-slate-500">Route: {data.route}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Primary Antidote</span>
          <p className="font-mono text-sm font-black text-rose-400 mt-1 truncate">{data.primary_antidote}</p>
          <span className="text-[9px] text-slate-500">Target Specific Reversal</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Starting Bolus</span>
          <p className="font-mono text-sm font-black text-amber-400 mt-1">{data.starting_dose}</p>
          <span className="text-[9px] text-slate-500">Titrate to Clinical Signs</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Poison Control</span>
          <p className="font-mono text-sm font-black text-sky-400 mt-0.5">NOTIFIED</p>
          <span className="text-[9px] text-slate-500">Regional Tox Center Case #</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveToxicologyTile);
