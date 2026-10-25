import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface MciTelemetry {
  patient_id: string;
  triage_tag: string;
  priority: number;
  cbrn_type: string;
  decon_status: string;
  cleared_for_transport: boolean;
  created_at: string;
}

function LiveMciCbrnTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<MciTelemetry | null>(null);

    const handleMci = useCallback((payload: MciTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_MCI_STREAM', handleMci);
    return () => {
      socket.off('HOSPITAL_MCI_STREAM', handleMci);
    };
  }, [socket, handleMci]);

  if (!data) return null;

  const isRed = data.triage_tag === 'RED_IMMEDIATE';

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isRed ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isRed ? 'bg-red-500 animate-ping' : 'bg-amber-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Mass Casualty Incident (MCI) & CBRN Command Center
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isRed ? 'bg-red-600 text-white' : 'bg-slate-800 text-amber-300'}`}>
          TAG: {data.triage_tag.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Evacuation Priority</span>
          <p className="font-mono text-xl font-black text-rose-400">P{data.priority}</p>
          <span className="text-[9px] text-slate-500">START Priority Ladder</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">CBRN Hazard</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">{data.cbrn_type}</p>
          <span className="text-[9px] text-slate-500">Hazard Profile</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Decontamination</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.cleared_for_transport ? 'text-emerald-400' : 'text-red-400'}`}>
            {data.decon_status.replace(/_/g, ' ')}
          </p>
          <span className="text-[9px] text-slate-500">{data.cleared_for_transport ? 'Cleared for Hospital' : 'HOLD AT DECON WARM'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Hospital Surge</span>
          <p className="font-mono text-sm font-black text-sky-400 mt-0.5">CODE ORANGE</p>
          <span className="text-[9px] text-slate-500">Trauma Bays Expanded</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveMciCbrnTile);
