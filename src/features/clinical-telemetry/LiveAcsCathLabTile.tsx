import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface AcsTelemetry {
  patient_id: string;
  stemi_territory: string;
  is_right_ventricular_infarct: boolean;
  is_posterior_wall_stemi: boolean;
  nitro_contraindicated: boolean;
  aspirin_given: boolean;
  heparin_recommended_dose: string;
  created_at: string;
}

function LiveAcsCathLabTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<AcsTelemetry | null>(null);

    const handleAcs = useCallback((payload: AcsTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_ACS_STREAM', handleAcs);
    return () => {
      socket.off('HOSPITAL_ACS_STREAM', handleAcs);
    };
  }, [socket, handleAcs]);

  if (!data) return null;

  const isStemi = data.stemi_territory !== 'NOMI / UNSTABLE ANGINA';

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isStemi ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isStemi ? 'bg-red-500 animate-ping' : 'bg-emerald-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Acute Coronary Syndrome & Interventional Cath Lab Command
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isStemi ? 'bg-red-600 text-white' : 'bg-slate-800 text-emerald-300'}`}>
          {isStemi ? '🚨 STAT CATH LAB PRE-ALERT' : 'ISCHEMIA PROTOCOL'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Territory (OMI)</span>
          <p className="font-mono text-xs font-black text-rose-400 mt-1 truncate">{data.stemi_territory}</p>
          <span className="text-[9px] text-slate-500">15-Lead Vector Mapping</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">RV Involvement</span>
          <p className={`font-mono text-sm font-black mt-0.5 ${data.is_right_ventricular_infarct ? 'text-red-400' : 'text-slate-200'}`}>
            {data.is_right_ventricular_infarct ? 'V4R POSITIVE' : 'NEGATIVE'}
          </p>
          <span className="text-[9px] text-slate-500">{data.nitro_contraindicated ? 'NO NITROGLYCERIN' : 'Nitrates Safe'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Antiplatelet State</span>
          <p className={`font-mono text-sm font-black mt-0.5 ${data.aspirin_given ? 'text-emerald-400' : 'text-amber-400'}`}>
            {data.aspirin_given ? 'ASA 324mg GIVEN' : 'ASA PENDING'}
          </p>
          <span className="text-[9px] text-slate-500">Platelet Inhibition</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Heparin Anticoagulation</span>
          <p className="font-mono text-xs font-bold text-sky-400 mt-1 truncate">
            {data.heparin_recommended_dose}
          </p>
          <span className="text-[9px] text-slate-500">Weight-Based 60 U/kg</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveAcsCathLabTile);
