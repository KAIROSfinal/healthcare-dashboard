import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface BloodUnit {
  product_type: string;
  unit_serial_number?: string;
  volume_ml: number;
  blood_warmer_temp_c?: number;
  reaction_observed: boolean;
  administered_at: string;
}

interface TransfusionSummary {
  totalUnitsTransfused: number;
  totalVolumeMl: number;
  prbcCount: number;
  ffpCount: number;
  plateletCount: number;
  isBalancedRatio: boolean;
  isHypothermiaRisk: boolean;
  transfusionRatioText: string;
  safetyAlerts: string[];
}

function LiveBloodProductMonitor({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [units, setUnits] = useState<BloodUnit[]>([]);
  const [summary, setSummary] = useState<TransfusionSummary | null>(null);

    const handleBloodStream = useCallback((payload: { latestUnit: BloodUnit; summary: TransfusionSummary }) => {
      setUnits((prev) => [payload.latestUnit, ...prev]);
      setSummary(payload.summary);
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_BLOOD_STREAM', handleBloodStream);
    return () => {
      socket.off('HOSPITAL_BLOOD_STREAM', handleBloodStream);
    };
  }, [socket, handleBloodStream]);

  if (units.length === 0 && !summary) return null;

  return (
    <div className="mt-4 rounded-2xl border border-rose-500/40 bg-slate-950 p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Pre-Hospital Blood Product & MTP Transfusion Tracker
          </span>
        </div>
        <span className="rounded bg-rose-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-rose-300 border border-rose-500/30">
          Ratio: {summary?.transfusionRatioText || `${units.length} Units`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 mb-3">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">Total Transfused</span>
          <p className="font-mono text-lg font-black text-rose-400">{summary?.totalVolumeMl ?? 0} mL</p>
          <span className="text-[9px] text-slate-500">{summary?.totalUnitsTransfused ?? 0} total units</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">Resuscitation Ratio</span>
          <p className={`font-mono text-base font-black ${summary?.isBalancedRatio ? 'text-emerald-400' : 'text-amber-400'}`}>
            {summary?.isBalancedRatio ? 'BALANCED 1:1' : 'UNBALANCED'}
          </p>
          <span className="text-[9px] text-slate-500">Damage Control Target</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">In-Line Warmer</span>
          <p className={`font-mono text-base font-black ${summary?.isHypothermiaRisk ? 'text-red-400' : 'text-emerald-400'}`}>
            {units[0]?.blood_warmer_temp_c ? `${units[0].blood_warmer_temp_c}°C` : '38.5°C'}
          </p>
          <span className="text-[9px] text-slate-500">Target: 37.0 - 41.0°C</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">Blood Bank Status</span>
          <p className="font-mono text-base font-black text-sky-400">COOLER 1 READY</p>
          <span className="text-[9px] text-slate-500">Trauma Bay Refrigerator</span>
        </div>
      </div>

      <div className="space-y-1.5 max-h-32 overflow-y-auto">
        {units.map((u, i) => (
          <div key={i} className="flex items-center justify-between rounded-lg bg-slate-900/80 px-3 py-1.5 text-xs border border-slate-800">
            <div className="flex items-center gap-2">
              <span className="font-bold text-rose-400 font-mono">{u.product_type.replace(/_/g, ' ')}</span>
              {u.unit_serial_number && <span className="text-[10px] text-slate-500 font-mono">[{u.unit_serial_number}]</span>}
            </div>
            <span className="font-mono text-[10px] text-slate-400">
              {u.volume_ml} mL • {new Date(u.administered_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default memo(LiveBloodProductMonitor);
