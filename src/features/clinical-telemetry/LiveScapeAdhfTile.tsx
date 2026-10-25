import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface ScapeTelemetry {
  patient_id: string;
  phenotype: string;
  edema_severity: string;
  b_line_count: number;
  peep_setting_cm_h2o: number;
  nitrate_strategy: string;
  frothy_sputum: boolean;
  map: number;
  created_at: string;
}

function LiveScapeAdhfTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<ScapeTelemetry | null>(null);

    const handleScape = useCallback((payload: ScapeTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_SCAPE_STREAM', handleScape);
    return () => {
      socket.off('HOSPITAL_SCAPE_STREAM', handleScape);
    };
  }, [socket, handleScape]);

  if (!data) return null;

  const isSevere = data.phenotype === 'SCAPE_HYPERADRENERGIC' || data.frothy_sputum;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isSevere ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isSevere ? 'bg-red-500 animate-ping' : 'bg-sky-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            SCAPE & Flash Pulmonary Edema Command (NIPPV + Nitrates)
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isSevere ? 'bg-red-600 text-white' : 'bg-slate-800 text-sky-300'}`}>
          {data.phenotype.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Mean Arterial (MAP)</span>
          <p className="font-mono text-xl font-black text-rose-400">
            {data.map} <span className="text-xs">mmHg</span>
          </p>
          <span className="text-[9px] text-slate-500">Afterload Burden</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">POCUS B-Lines</span>
          <p className={`font-mono text-xl font-black ${data.b_line_count >= 12 ? 'text-red-400' : 'text-amber-400'}`}>
            {data.b_line_count} Comets
          </p>
          <span className="text-[9px] text-slate-500">{data.frothy_sputum ? 'Pink Sputum+' : 'Alveolar Flooding'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">CPAP / BiPAP PEEP</span>
          <p className="font-mono text-xl font-black text-sky-400">
            {data.peep_setting_cm_h2o} <span className="text-xs">cmH2O</span>
          </p>
          <span className="text-[9px] text-slate-500">Alveolar Recruitment</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Nitrate Strategy</span>
          <p className="font-mono text-xs font-black text-white mt-1 truncate">
            {data.nitrate_strategy.replace(/_/g, ' ')}
          </p>
          <span className="text-[9px] text-slate-500">IV Bolus + Infusion</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveScapeAdhfTile);
