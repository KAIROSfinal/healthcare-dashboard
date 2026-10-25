import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface AbgData {
  patient_id: string;
  ph: number;
  pco2: number;
  po2: number;
  hco3: number;
  base_excess: number;
  ionized_calcium?: number;
  anion_gap?: number;
  acid_base_primary: string;
  calcium_alert: boolean;
  evaluation?: {
    isLethalDiamondActive: boolean;
    clinicalRecommendations: string[];
  };
  created_at: string;
}

function LiveAbgMonitor({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [abg, setAbg] = useState<AbgData | null>(null);

    const handleStream = useCallback((data: AbgData) => {
      if (data.patient_id === patientId) {
        setAbg(data);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_ABG_STREAM', handleStream);
    return () => {
      socket.off('HOSPITAL_ABG_STREAM', handleStream);
    };
  }, [socket, handleStream]);

  if (!abg) return null;

  const isLethal = abg.evaluation?.isLethalDiamondActive || (abg.ph < 7.25 && abg.calcium_alert);

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isLethal ? 'bg-rose-950/40 border-rose-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isLethal ? 'bg-rose-500 animate-ping' : 'bg-cyan-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Pre-Hospital ABG & Acid-Base Osmolar Panel
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isLethal ? 'bg-rose-600 text-white' : 'bg-slate-800 text-cyan-300'}`}>
          {isLethal ? '⚠️ LETHAL DIAMOND ACTIVE' : abg.acid_base_primary.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6 text-center mb-2">
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">Arterial pH</span>
          <p className={`font-mono text-base font-black ${abg.ph < 7.35 ? 'text-rose-400' : 'text-emerald-400'}`}>{abg.ph}</p>
        </div>
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">pCO2 / pO2</span>
          <p className="font-mono text-xs font-black text-sky-400 mt-1">{abg.pco2} / {abg.po2} <span className="text-[9px]">mmHg</span></p>
        </div>
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">Base Excess</span>
          <p className={`font-mono text-base font-black ${abg.base_excess <= -6 ? 'text-rose-400' : 'text-slate-200'}`}>{abg.base_excess}</p>
        </div>
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">Ionized Ca2+</span>
          <p className={`font-mono text-base font-black ${abg.calcium_alert ? 'text-rose-400' : 'text-emerald-400'}`}>
            {abg.ionized_calcium ?? '--'} <span className="text-[9px]">mmol/L</span>
          </p>
        </div>
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">HCO3</span>
          <p className="font-mono text-base font-black text-indigo-400">{abg.hco3} <span className="text-[9px]">mEq/L</span></p>
        </div>
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">Anion Gap</span>
          <p className={`font-mono text-base font-black ${(abg.anion_gap ?? 0) > 14 ? 'text-amber-400' : 'text-slate-200'}`}>
            {abg.anion_gap ?? '--'}
          </p>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveAbgMonitor);
