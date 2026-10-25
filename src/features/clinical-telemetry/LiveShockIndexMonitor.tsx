import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface PocData {
  patient_id: string;
  lactate?: number;
  glucose?: number;
  etco2?: number;
  shock_index: number;
  qsofa_score: number;
  mtp_alert_triggered: boolean;
  created_at: string;
  is_indeterminate?: boolean;
  indeterminate_reason?: string;
}

function LiveShockIndexMonitor({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [poc, setPoc] = useState<PocData | null>(null);

    const handleStream = useCallback((data: PocData) => {
      if (data.patient_id === patientId) {
        setPoc(data);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_POC_STREAM', handleStream);
    return () => {
      socket.off('HOSPITAL_POC_STREAM', handleStream);
    };
  }, [socket, handleStream]);

  if (!poc) return null;

  return (
    <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-950 p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              poc.mtp_alert_triggered ? 'bg-red-500 animate-ping' : 'bg-emerald-500'
            }`}
          />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Point-of-Care Shock & Blood Gas Metrics
          </span>
        </div>
        {poc.mtp_alert_triggered && (
          <span className="rounded bg-red-600 px-2.5 py-0.5 font-mono text-[10px] font-black text-white animate-pulse">
            MASSIVE TRANSFUSION PROTOCOL ACTIVE
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">Shock Index (HR/SBP)</span>
          {poc.is_indeterminate || !Number.isFinite(poc.shock_index) ? (
            <>
              <p className="font-mono text-xs font-black text-amber-400 mt-1">Awaiting Vitals</p>
              <span className="text-[9px] text-amber-500/80">Indeterminate Telemetry</span>
            </>
          ) : (
            <>
              <p
                className={`font-mono text-base font-black ${
                  poc.shock_index >= 1.0 ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {poc.shock_index}
              </p>
              <span className="text-[9px] text-slate-500">{poc.shock_index >= 1.0 ? 'Critical Shock' : 'Normal (<0.9)'}</span>
            </>
          )}
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">Lactate</span>
          <p
            className={`font-mono text-base font-black ${
              (poc.lactate ?? 0) >= 4.0 ? 'text-red-400' : 'text-sky-400'
            }`}
          >
            {poc.lactate ?? '--'} mmol/L
          </p>
          <span className="text-[9px] text-slate-500">{(poc.lactate ?? 0) >= 4.0 ? 'Severe Acidosis' : 'Target: <2.0'}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">End-Tidal CO2</span>
          <p className="font-mono text-base font-black text-amber-400">{poc.etco2 ?? '--'} mmHg</p>
          <span className="text-[9px] text-slate-500">Normal: 35-45 mmHg</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <span className="text-[10px] font-bold uppercase text-slate-400">qSOFA Score</span>
          <p
            className={`font-mono text-base font-black ${
              poc.qsofa_score >= 2 ? 'text-red-400' : 'text-emerald-400'
            }`}
          >
            {poc.qsofa_score} / 3
          </p>
          <span className="text-[9px] text-slate-500">{poc.qsofa_score >= 2 ? 'High Sepsis Risk' : 'Low Risk'}</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveShockIndexMonitor);
