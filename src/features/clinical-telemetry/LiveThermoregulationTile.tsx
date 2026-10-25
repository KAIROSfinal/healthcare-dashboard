import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface HypothermiaTelemetry {
  patient_id: string;
  core_temperature_c: number;
  measurement_site: string;
  swiss_stage: string;
  shivering_present: boolean;
  is_post_rosc: boolean;
  rewarming_method: string;
  vf_risk: string;
  created_at: string;
}

function LiveThermoregulationTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<HypothermiaTelemetry | null>(null);

    const handleTemp = useCallback((payload: HypothermiaTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_TEMP_STREAM', handleTemp);
    return () => {
      socket.off('HOSPITAL_TEMP_STREAM', handleTemp);
    };
  }, [socket, handleTemp]);

  if (!data) return null;

  const isSevere = data.core_temperature_c < 32.0;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isSevere ? 'bg-indigo-950/40 border-indigo-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isSevere ? 'bg-indigo-400 animate-ping' : 'bg-sky-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Targeted Temperature Management (TTM) & Core Hypothermia Staging
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isSevere ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-sky-300'}`}>
          {data.swiss_stage.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Core Temp</span>
          <p className={`font-mono text-xl font-black ${isSevere ? 'text-indigo-400' : 'text-sky-400'}`}>
            {data.core_temperature_c.toFixed(1)} °C
          </p>
          <span className="text-[9px] text-slate-500">Site: {data.measurement_site}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">VF Arrest Risk</span>
          <p className={`font-mono text-sm font-black mt-1 ${data.vf_risk === 'EXTREME' ? 'text-red-400' : 'text-slate-200'}`}>
            {data.vf_risk || (isSevere ? 'ELEVATED' : 'LOW')}
          </p>
          <span className="text-[9px] text-slate-500">Handle Gently / Avoid VF</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Rewarming Active</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">
            {data.rewarming_method ? data.rewarming_method.replace(/_/g, ' ') : 'Warmed IV Fluids'}
          </p>
          <span className="text-[9px] text-slate-500">Max 1.5°C / hr</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Post-ROSC Protocol</span>
          <p className="font-mono text-sm font-black text-purple-400 mt-0.5">
            {data.is_post_rosc ? '32 - 36°C TARGET' : 'NORMOTHERMIC'}
          </p>
          <span className="text-[9px] text-slate-500">{data.is_post_rosc ? 'Neuroprotection' : 'Standard Baseline'}</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveThermoregulationTile);
