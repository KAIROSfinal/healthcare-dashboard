import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface ExtremityTelemetry {
  patient_id: string;
  mechanism: string;
  compartment_probability: string;
  escharotomy_indicated: boolean;
  fluid_rate_ml_hr: number;
  pigmenturia_present: boolean;
  created_at: string;
}

function LiveExtremityBlastTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<ExtremityTelemetry | null>(null);

    const handleExtremity = useCallback((payload: ExtremityTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_EXTREMITY_STREAM', handleExtremity);
    return () => {
      socket.off('HOSPITAL_EXTREMITY_STREAM', handleExtremity);
    };
  }, [socket, handleExtremity]);

  if (!data) return null;

  const isEmergency = data.compartment_probability === 'ACUTE_SURGICAL_EMERGENCY' || data.escharotomy_indicated;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isEmergency ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isEmergency ? 'bg-red-500 animate-ping' : 'bg-sky-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Compartment Syndrome, Electrical Rhabdo & Blast Trauma
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isEmergency ? 'bg-red-600 text-white' : 'bg-slate-800 text-sky-300'}`}>
          {data.compartment_probability.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Injury Mechanism</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">{data.mechanism.replace(/_/g, ' ')}</p>
          <span className="text-[9px] text-slate-500">Trauma Physics</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Fasciotomy Gate</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.compartment_probability.includes('EMERGENCY') ? 'text-red-400' : 'text-emerald-400'}`}>
            {data.compartment_probability.includes('EMERGENCY') ? 'FASCIOTOMY STAT' : 'LIMB PERFUSED'}
          </p>
          <span className="text-[9px] text-slate-500">Delta Pressure Alert</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Rhabdo Infusion</span>
          <p className="font-mono text-base font-black text-amber-400 mt-0.5">{data.fluid_rate_ml_hr} <span className="text-[10px]">mL/hr</span></p>
          <span className="text-[9px] text-slate-500">{data.pigmenturia_present ? 'Myoglobinuria Active' : 'Clear Urine'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Escharotomy</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.escharotomy_indicated ? 'text-red-400' : 'text-slate-200'}`}>
            {data.escharotomy_indicated ? 'REQUIRED STAT' : 'NOT INDICATED'}
          </p>
          <span className="text-[9px] text-slate-500">Circumferential Burn</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveExtremityBlastTile);
