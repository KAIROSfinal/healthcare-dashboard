import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface StrokeData {
  patient_id: string;
  cpss_score: number;
  van_positive: boolean;
  lvo_risk: string;
  thrombolytic_window: boolean;
  blood_glucose?: number;
  cta_reserved: boolean;
  evaluator_notes?: string;
  created_at: string;
  is_indeterminate?: boolean;
  indeterminate_reason?: string;
}

function LiveStrokeMonitor({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [strokeData, setStrokeData] = useState<StrokeData | null>(null);

    const handleStroke = useCallback((data: StrokeData) => {
      if (data.patient_id === patientId) {
        setStrokeData(data);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_STROKE_STREAM', handleStroke);
    return () => {
      socket.off('HOSPITAL_STROKE_STREAM', handleStroke);
    };
  }, [socket, handleStroke]);

  if (!strokeData) return null;

  return (
    <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-950 p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              strokeData.van_positive ? 'bg-purple-500 animate-ping' : 'bg-red-500'
            }`}
          />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Pre-Hospital Stroke & LVO Neuro Assessment
          </span>
        </div>
        {strokeData.cta_reserved && (
          <span className="rounded bg-purple-600 px-2.5 py-0.5 font-mono text-[10px] font-black text-white animate-pulse">
            STAT CT ANGIOGRAPHY RESERVED
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">CPSS Score</span>
          {(strokeData.lvo_risk === 'INDETERMINATE' || strokeData.is_indeterminate) ? (
            <>
              <p className="font-mono text-xs font-black text-amber-400 mt-1">Awaiting Assessment</p>
              <span className="text-[9px] text-amber-500/80">Indeterminate</span>
            </>
          ) : (
            <>
              <p className={`font-mono text-base font-black ${strokeData.cpss_score > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                {strokeData.cpss_score} / 3
              </p>
              <span className="text-[9px] text-slate-500">{strokeData.cpss_score > 0 ? 'Probable Stroke' : 'Negative'}</span>
            </>
          )}
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">VAN (LVO Screen)</span>
          {(strokeData.lvo_risk === 'INDETERMINATE' || strokeData.is_indeterminate) ? (
            <>
              <p className="font-mono text-xs font-black text-amber-400 mt-1">UNDETERMINED</p>
              <span className="text-[9px] text-amber-500/80">Awaiting Cortical Signs</span>
            </>
          ) : (
            <>
              <p className={`font-mono text-base font-black ${strokeData.van_positive ? 'text-purple-400' : 'text-slate-400'}`}>
                {strokeData.van_positive ? 'POSITIVE' : 'NEGATIVE'}
              </p>
              <span className="text-[9px] text-slate-500">{strokeData.van_positive ? 'Large Vessel Occlusion' : 'No Cortical Signs'}</span>
            </>
          )}
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">IV Thrombolysis</span>
          <p className={`font-mono text-base font-black ${strokeData.thrombolytic_window ? 'text-emerald-400' : 'text-amber-400'}`}>
            {strokeData.thrombolytic_window ? '< 4.5h WINDOW' : 'EXTENDED / UNKNOWN'}
          </p>
          <span className="text-[9px] text-slate-500">tPA / TNK Eligible</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">Blood Glucose</span>
          <p className="font-mono text-base font-black text-sky-400">
            {strokeData.blood_glucose ? `${strokeData.blood_glucose} mg/dL` : 'Unchecked'}
          </p>
          <span className="text-[9px] text-slate-500">Mimic Exclusion</span>
        </div>
      </div>

      {strokeData.evaluator_notes && (
        <p className="text-[11px] text-slate-400 italic mt-2.5 pt-2 border-t border-slate-900">
          Field Neuro Notes: "{strokeData.evaluator_notes}"
        </p>
      )}
    </div>
  );
}

export default memo(LiveStrokeMonitor);
