import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface LvadTelemetry {
  patient_id: string;
  device_type: string;
  doppler_map: number;
  flow_lpm: number;
  speed_rpm: number;
  mechanical_status: string;
  compressions_permitted: boolean;
  suction_event: boolean;
  created_at: string;
}

function LiveLvadEcmocTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<LvadTelemetry | null>(null);

    const handleMcs = useCallback((payload: LvadTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_LVAD_STREAM', handleMcs);
    return () => {
      socket.off('HOSPITAL_LVAD_STREAM', handleMcs);
    };
  }, [socket, handleMcs]);

  if (!data) return null;

  const isCritical = data.mechanical_status === 'PUMP_STOPPED_ALARM' || data.doppler_map < 65;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isCritical ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isCritical ? 'bg-red-500 animate-ping' : 'bg-sky-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Mechanical Circulatory Support (MCS) — {data.device_type.replace(/_/g, ' ')}
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isCritical ? 'bg-red-600 text-white' : 'bg-slate-800 text-sky-300'}`}>
          {data.mechanical_status.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Doppler MAP</span>
          <p className={`font-mono text-xl font-black ${data.doppler_map < 65 ? 'text-red-400' : 'text-emerald-400'}`}>
            {data.doppler_map} <span className="text-xs">mmHg</span>
          </p>
          <span className="text-[9px] text-slate-500">Target: 70 - 85 mmHg</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Pump Forward Flow</span>
          <p className={`font-mono text-lg font-black ${data.flow_lpm < 2.5 ? 'text-amber-400' : 'text-sky-400'}`}>
            {data.flow_lpm.toFixed(1)} <span className="text-xs">L/min</span>
          </p>
          <span className="text-[9px] text-slate-500">Speed: {data.speed_rpm} RPM</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">CPR Safety Order</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.compressions_permitted ? 'text-red-400' : 'text-emerald-400'}`}>
            {data.compressions_permitted ? 'PERMITTED (PUMP STOPPED)' : 'WITHHOLD COMPRESSIONS'}
          </p>
          <span className="text-[9px] text-slate-500">Cannula Dislodgement Risk</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Inflow Suction</span>
          <p className={`font-mono text-sm font-black mt-1 ${data.suction_event ? 'text-red-400' : 'text-slate-200'}`}>
            {data.suction_event ? 'SUCTION EVENT' : 'INFLOW CLEAR'}
          </p>
          <span className="text-[9px] text-slate-500">{data.suction_event ? '500-1000mL IV Volume Stat' : 'Normal Ventricular Fill'}</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveLvadEcmocTile);
