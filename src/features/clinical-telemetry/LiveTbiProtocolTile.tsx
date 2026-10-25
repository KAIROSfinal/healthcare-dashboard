import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface TbiTelemetry {
  patient_id: string;
  gcs_total: number;
  severity_category: string;
  anisocoria_detected: boolean;
  herniation_suspected: boolean;
  target_parameters: {
    targetSbpMmhg: string;
    targetSpo2Percent: string;
    targetEtco2Mmhg: string;
  };
  epic_protocol_violations: string[];
  osmotherapy_recommended: boolean;
  created_at: string;
  is_indeterminate?: boolean;
  indeterminate_reason?: string;
}

function LiveTbiProtocolTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [tbi, setTbi] = useState<TbiTelemetry | null>(null);

    const handleTbi = useCallback((data: TbiTelemetry) => {
      if (data.patient_id === patientId) {
        setTbi(data);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_TBI_STREAM', handleTbi);
    return () => {
      socket.off('HOSPITAL_TBI_STREAM', handleTbi);
    };
  }, [socket, handleTbi]);

  if (!tbi) return null;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${tbi.herniation_suspected ? 'bg-red-950/40 border-red-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${tbi.herniation_suspected ? 'bg-red-500 animate-ping' : 'bg-indigo-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Neuro-Trauma & TBI Protocol (EPIC Guidelines)
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${tbi.herniation_suspected ? 'bg-red-600 text-white' : (tbi.severity_category === 'INDETERMINATE' || tbi.is_indeterminate) ? 'bg-amber-950 border border-amber-600 text-amber-300' : 'bg-slate-800 text-indigo-300'}`}>
          {tbi.herniation_suspected ? '🚨 UNCAL HERNIATION SYNDROME' : (tbi.severity_category === 'INDETERMINATE' || tbi.is_indeterminate) ? 'AWAITING NEURO ASSESSMENT' : `GCS ${tbi.gcs_total} (${tbi.severity_category})`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 mb-3">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Total GCS</span>
          {(tbi.severity_category === 'INDETERMINATE' || tbi.is_indeterminate) ? (
            <>
              <p className="font-mono text-sm font-black text-amber-400 mt-1">Undetermined</p>
              <span className="text-[9px] text-amber-500/80">Awaiting GCS</span>
            </>
          ) : (
            <>
              <p className={`font-mono text-xl font-black ${tbi.gcs_total <= 8 ? 'text-red-400' : 'text-emerald-400'}`}>
                {tbi.gcs_total} / 15
              </p>
              <span className="text-[9px] text-slate-500">{tbi.gcs_total <= 8 ? 'Intubation Indicated' : 'Airway Protected'}</span>
            </>
          )}
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Pupils (Asymmetry)</span>
          <p className={`font-mono text-base font-black ${tbi.anisocoria_detected ? 'text-purple-400' : 'text-slate-200'}`}>
            {tbi.anisocoria_detected ? 'ANISOCORIA (≥1.5mm)' : 'SYMMETRIC'}
          </p>
          <span className="text-[9px] text-slate-500">{tbi.anisocoria_detected ? 'Focal Brainstem Compression' : 'Normal Pupillary Light Reflex'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">EPIC Target SBP</span>
          <p className="font-mono text-base font-black text-sky-400">{tbi.target_parameters?.targetSbpMmhg || '≥ 90 mmHg'}</p>
          <span className="text-[9px] text-slate-500">Prevent Cerebral Ischemia</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Osmotherapy</span>
          <p className={`font-mono text-sm font-black ${tbi.osmotherapy_recommended ? 'text-red-400' : 'text-slate-400'} mt-0.5`}>
            {tbi.osmotherapy_recommended ? '3% NaCl 250mL' : 'NOT INDICATED'}
          </p>
          <span className="text-[9px] text-slate-500">Target Osmolality</span>
        </div>
      </div>

      {tbi.epic_protocol_violations?.length > 0 && (
        <div className="rounded-lg bg-red-950/40 p-2 border border-red-500/40">
          <p className="text-[10px] font-bold text-red-400 uppercase tracking-wider">Secondary Brain Injury Warnings:</p>
          <ul className="mt-1 space-y-0.5 text-xs text-red-200">
            {tbi.epic_protocol_violations.map((v, i) => (
              <li key={i}>• {v}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default memo(LiveTbiProtocolTile);
