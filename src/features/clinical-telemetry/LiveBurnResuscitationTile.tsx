import { useEffect, useState, memo, useCallback } from "react";
import type { Socket } from "socket.io-client";

interface BurnTelemetry {
  patient_id: string;
  weight_kg: number;
  tbsa_percent: number;
  inhalation_injury: boolean;
  first_8_hour_rate_ml_per_hour: number;
  total_24_hour_lactated_ringers_ml: number;
  created_at: string;
}

function LiveBurnResuscitationTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [burnData, setBurnData] = useState<BurnTelemetry | null>(null);

    const handleBurn = useCallback((data: BurnTelemetry) => {
      if (data.patient_id === patientId) {
        setBurnData(data);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on("HOSPITAL_BURN_STREAM", handleBurn);
    return () => {
      socket.off("HOSPITAL_BURN_STREAM", handleBurn);
    };
  }, [socket, handleBurn]);

  if (!burnData) return null;

  return (
    <div className="mt-4 rounded-2xl border border-rose-500/40 bg-slate-950 p-4 shadow-xl">
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Parkland Burn Resuscitation & Fluid Rate
          </span>
        </div>
        {burnData.inhalation_injury && (
          <span className="rounded bg-rose-600 px-2.5 py-0.5 font-mono text-[10px] font-black text-white animate-pulse">
            AIRWAY RISK: INHALATION INJURY
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">Total Body Area (TBSA)</span>
          <p className="font-mono text-lg font-black text-rose-400">{burnData.tbsa_percent}%</p>
          <span className="text-[9px] text-slate-500">2nd & 3rd Degree</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">IV Infusion Rate</span>
          <p className="font-mono text-lg font-black text-sky-400">{burnData.first_8_hour_rate_ml_per_hour} <span className="text-xs">mL/hr</span></p>
          <span className="text-[9px] text-slate-500">Lactated Ringers (First 8h)</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">24-Hour Projected Total</span>
          <p className="font-mono text-base font-black text-amber-400">{burnData.total_24_hour_lactated_ringers_ml} <span className="text-xs">mL</span></p>
          <span className="text-[9px] text-slate-500">Baxter Formula Target</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">Burn ICU Status</span>
          <p className="font-mono text-base font-black text-emerald-400">BED ISOLATED</p>
          <span className="text-[9px] text-slate-500">Thermal Warming Ready</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveBurnResuscitationTile);
