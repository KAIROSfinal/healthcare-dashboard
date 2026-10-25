import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface SpineTelemetry {
  patient_id: string;
  smr_indicated: boolean;
  nexus_cleared: boolean;
  recommended_device: string;
  extrication_type: string;
  midline_tenderness: boolean;
  neuro_deficit: boolean;
  created_at: string;
}

function LiveSpineExtricationTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<SpineTelemetry | null>(null);

    const handleSpine = useCallback((payload: SpineTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_SPINE_STREAM', handleSpine);
    return () => {
      socket.off('HOSPITAL_SPINE_STREAM', handleSpine);
    };
  }, [socket, handleSpine]);

  if (!data) return null;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${data.smr_indicated ? 'bg-amber-950/40 border-amber-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${data.smr_indicated ? 'bg-amber-500 animate-ping' : 'bg-emerald-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Spine Motion Restriction (SMR) & NEXUS Protocol
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${data.smr_indicated ? 'bg-amber-600 text-white' : 'bg-slate-800 text-emerald-300'}`}>
          {data.smr_indicated ? 'SMR IMMOBILIZED' : 'SPINE CLEARED'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">NEXUS Clearance</span>
          <p className={`font-mono text-base font-black mt-1 ${data.nexus_cleared ? 'text-emerald-400' : 'text-rose-400'}`}>
            {data.nexus_cleared ? 'CLEARED' : 'FAILED NEXUS'}
          </p>
          <span className="text-[9px] text-slate-500">Cervical Rule</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Packaging Device</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">
            {data.recommended_device.replace(/_/g, ' ')}
          </p>
          <span className="text-[9px] text-slate-500">Remove Backboard</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Midline Pain</span>
          <p className={`font-mono text-sm font-black mt-1 ${data.midline_tenderness ? 'text-red-400' : 'text-slate-200'}`}>
            {data.midline_tenderness ? 'TENDERNESS (+)' : 'NONE'}
          </p>
          <span className="text-[9px] text-slate-500">C-Spine Palpation</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Neuro Deficit</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.neuro_deficit ? 'text-red-400' : 'text-emerald-400'}`}>
            {data.neuro_deficit ? 'MOTOR/SENSORY LOSS' : 'INTACT'}
          </p>
          <span className="text-[9px] text-slate-500">Spinal Cord Status</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveSpineExtricationTile);
