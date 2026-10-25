import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface ReboaTelemetry {
  patient_id: string;
  aortic_zone: string;
  sheath_size_fr: number;
  access_site: string;
  balloon_inflated: boolean;
  inflation_volume_ml: number;
  inflation_timestamp: string;
  distal_pulse_lost: boolean;
  max_safe_minutes: number;
  created_at: string;
}

function LiveReboaTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<ReboaTelemetry | null>(null);
  const [elapsedMinutes, setElapsedMinutes] = useState<number>(0);

    const handleReboa = useCallback((payload: ReboaTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_REBOA_STREAM', handleReboa);
    return () => {
      socket.off('HOSPITAL_REBOA_STREAM', handleReboa);
    };
  }, [socket, handleReboa]);

  // Real-time minute ticker for ischemia clock
  useEffect(() => {
    if (!data?.balloon_inflated || !data.inflation_timestamp) return;

    const compute = () => {
      const startMs = new Date(data.inflation_timestamp).getTime();
      setElapsedMinutes(Math.max(0, Math.floor((Date.now() - startMs) / 60000)));
    };

    compute();
    const interval = setInterval(compute, 15000);
    return () => clearInterval(interval);
  }, [data]);

  if (!data) return null;

  const isTimeCritical = elapsedMinutes >= (data.max_safe_minutes - 5);

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${data.balloon_inflated ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${data.balloon_inflated ? 'bg-red-500 animate-ping' : 'bg-sky-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            REBOA Endovascular Occlusion & Ischemia Clock
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${data.balloon_inflated ? 'bg-red-600 text-white' : 'bg-slate-800 text-sky-300'}`}>
          {data.balloon_inflated ? `BALLOON OCCLUSION ACTIVE (${data.aortic_zone})` : 'CATHETER PLACED (DEFLATED)'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Ischemia Timer</span>
          <p className={`font-mono text-xl font-black ${isTimeCritical ? 'text-red-500' : 'text-amber-400'}`}>
            {elapsedMinutes} / {data.max_safe_minutes} min
          </p>
          <span className="text-[9px] text-slate-500">{isTimeCritical ? '🚨 ISCHEMIC THRESHOLD' : 'Safe Window Remaining'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Inflation Volume</span>
          <p className="font-mono text-lg font-black text-rose-400 mt-0.5">
            {data.inflation_volume_ml} mL
          </p>
          <span className="text-[9px] text-slate-500">0.9% Saline / Contrast</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Vascular Access</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">
            {data.sheath_size_fr} Fr ({data.access_site.replace(/_/g, ' ')})
          </p>
          <span className="text-[9px] text-slate-500">{data.distal_pulse_lost ? 'Distal Pulse Occluded' : 'Pulse Palpable'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Target Trajectory</span>
          <p className="font-mono text-sm font-black text-emerald-400 mt-1">
            {data.aortic_zone === 'ZONE_1' ? 'DIRECT TO OR (LAP)' : 'OR / IR EMBOLIZATION'}
          </p>
          <span className="text-[9px] text-slate-500">Pre-Alert Scrub Nurses</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveReboaTile);
