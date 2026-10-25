import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface PeTelemetry {
  patient_id: string;
  wells_score: number;
  subtype: string;
  mcconnell_sign: boolean;
  d_sign_present: boolean;
  thrombolysis_indicated: boolean;
  lytic_regimen: string;
  created_at: string;
}

function LivePulmonaryEmbolismTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<PeTelemetry | null>(null);

    const handlePe = useCallback((payload: PeTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_PE_STREAM', handlePe);
    return () => {
      socket.off('HOSPITAL_PE_STREAM', handlePe);
    };
  }, [socket, handlePe]);

  if (!data) return null;

  const isMassive = data.subtype === 'MASSIVE_HIGH_RISK' || data.thrombolysis_indicated;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isMassive ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isMassive ? 'bg-red-500 animate-ping' : 'bg-sky-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Pulmonary Embolism Response Team (PERT) — Acute Cor Pulmonale
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isMassive ? 'bg-red-600 text-white' : 'bg-slate-800 text-sky-300'}`}>
          {data.subtype.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Wells Score</span>
          <p className={`font-mono text-xl font-black ${data.wells_score > 6.0 ? 'text-red-400' : 'text-amber-400'}`}>
            {data.wells_score}
          </p>
          <span className="text-[9px] text-slate-500">{data.wells_score > 6.0 ? 'High Pre-Test' : 'Intermediate'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">McConnell's POCUS</span>
          <p className={`font-mono text-base font-black ${data.mcconnell_sign ? 'text-rose-400' : 'text-slate-200'}`}>
            {data.mcconnell_sign ? 'POSITIVE' : 'NEGATIVE'}
          </p>
          <span className="text-[9px] text-slate-500">{data.d_sign_present ? 'Septal D-Sign Active' : 'No Septal Shift'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Fibrinolysis</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.thrombolysis_indicated ? 'text-red-400' : 'text-emerald-400'} truncate`}>
            {data.thrombolysis_indicated ? 'SYSTEMIC tPA STAT' : 'HEPARIN ONLY'}
          </p>
          <span className="text-[9px] text-slate-500">Obstructive Shock Rescue</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">PERT Status</span>
          <p className="font-mono text-sm font-black text-sky-400 mt-0.5">TEAM PUSHED</p>
          <span className="text-[9px] text-slate-500">Echo & Angio Suite Prepped</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LivePulmonaryEmbolismTile);
