import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface ThoracicTelemetry {
  patient_id: string;
  affected_side: string;
  breath_sounds: string;
  lung_sliding_pocus: boolean;
  intervention_performed: string;
  rush_of_air_documented: boolean;
  blood_loss_ml: number;
  massive_hemothorax: boolean;
  re_tensioning_risk: string;
  created_at: string;
}

function LiveThoracicDecompressionTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<ThoracicTelemetry | null>(null);

    const handleThoracic = useCallback((payload: ThoracicTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_THORACIC_STREAM', handleThoracic);
    return () => {
      socket.off('HOSPITAL_THORACIC_STREAM', handleThoracic);
    };
  }, [socket, handleThoracic]);

  if (!data) return null;

  const isCritical = data.intervention_performed !== 'NONE' || data.massive_hemothorax;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isCritical ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isCritical ? 'bg-red-500 animate-ping' : 'bg-sky-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Thoracic Trauma, Pleural POCUS & Decompression Ledger
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isCritical ? 'bg-red-600 text-white' : 'bg-slate-800 text-sky-300'}`}>
          {data.affected_side} CHEST ({data.intervention_performed.replace(/_/g, ' ')})
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Pleural POCUS</span>
          <p className={`font-mono text-base font-black ${data.lung_sliding_pocus ? 'text-emerald-400' : 'text-red-400'}`}>
            {data.lung_sliding_pocus ? 'SLIDING NORMAL' : 'BARCODE SIGN'}
          </p>
          <span className="text-[9px] text-slate-500">{data.lung_sliding_pocus ? 'Seashore Verified' : 'Pneumothorax Definite'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Acoustic Exam</span>
          <p className={`font-mono text-base font-black ${data.breath_sounds === 'ABSENT' ? 'text-red-400' : 'text-white'}`}>
            {data.breath_sounds}
          </p>
          <span className="text-[9px] text-slate-500">{data.rush_of_air_documented ? 'Air Rush Confirmed' : 'No Release'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Hemothorax Volume</span>
          <p className={`font-mono text-base font-black ${data.massive_hemothorax ? 'text-rose-400' : 'text-white'}`}>
            {data.blood_loss_ml} mL
          </p>
          <span className="text-[9px] text-slate-500">{data.massive_hemothorax ? '🚨 STAT THORACOTOMY' : 'Standard Tube Sizing'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Re-Tension Risk</span>
          <p className="font-mono text-sm font-black text-amber-400 mt-1">
            {data.re_tensioning_risk || 'MODERATE'}
          </p>
          <span className="text-[9px] text-slate-500">Continuous Monitoring</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveThoracicDecompressionTile);
