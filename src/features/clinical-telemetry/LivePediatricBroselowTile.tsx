import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface PediatricTelemetry {
  patient_id: string;
  weight_kg: number;
  broselow_color: string;
  equipment: {
    cuffedEttSize: number;
    uncuffedEttSize: number;
    ettDepthCm: number;
    laryngoscopeBlade: string;
    suctionCatheterFr: number;
    chestTubeFr: string;
  };
  doses: {
    epinephrineCardiacBolusMl: string;
    firstDefibJoules: number;
    secondDefibJoules: number;
    normalSalineBolusMl: string;
    amiodaroneFirstDoseMg: string;
  };
  created_at: string;
}

const COLOR_MAP: Record<string, string> = {
  GREY: '#64748b',
  PINK: '#ec4899',
  RED: '#ef4444',
  PURPLE: '#a855f7',
  YELLOW: '#eab308',
  WHITE: '#f1f5f9',
  BLUE: '#3b82f6',
  ORANGE: '#f97316',
  GREEN: '#22c55e',
};

function LivePediatricBroselowTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [peds, setPeds] = useState<PediatricTelemetry | null>(null);

    const handlePeds = useCallback((data: PediatricTelemetry) => {
      if (data.patient_id === patientId) {
        setPeds(data);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_PEDIATRIC_STREAM', handlePeds);
    return () => {
      socket.off('HOSPITAL_PEDIATRIC_STREAM', handlePeds);
    };
  }, [socket, handlePeds]);

  if (!peds) return null;

  const hexColor = COLOR_MAP[peds.broselow_color] || '#38bdf8';

  return (
    <div
      className="mt-4 rounded-2xl border bg-slate-950 p-4 shadow-xl"
      style={{ borderColor: `${hexColor}80` }}
    >
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: hexColor }} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Pediatric Broselow Protocol — {peds.broselow_color} Zone ({peds.weight_kg} kg)
          </span>
        </div>
        <span
          className="rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase"
          style={{ backgroundColor: `${hexColor}33`, color: hexColor }}
        >
          PALS Sizing Active
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">ETT (Cuffed)</span>
          <p className="font-mono text-base font-black text-sky-400">
            {peds.equipment.cuffedEttSize} <span className="text-[10px]">mm</span>
          </p>
          <span className="text-[9px] text-slate-500">Depth: {peds.equipment.ettDepthCm} cm</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Blade</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">
            {peds.equipment.laryngoscopeBlade}
          </p>
          <span className="text-[9px] text-slate-500">Suction: {peds.equipment.suctionCatheterFr} Fr</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Epi (Cardiac)</span>
          <p className="font-mono text-sm font-black text-rose-400 mt-0.5">
            {peds.doses.epinephrineCardiacBolusMl}
          </p>
          <span className="text-[9px] text-slate-500">1:10,000 IV/IO</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Defibrillation</span>
          <p className="font-mono text-base font-black text-amber-400">
            {peds.doses.firstDefibJoules}J / {peds.doses.secondDefibJoules}J
          </p>
          <span className="text-[9px] text-slate-500">2 J/kg & 4 J/kg</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Saline Bolus</span>
          <p className="font-mono text-base font-black text-emerald-400">
            {peds.doses.normalSalineBolusMl}
          </p>
          <span className="text-[9px] text-slate-500">20 mL/kg push</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LivePediatricBroselowTile);
