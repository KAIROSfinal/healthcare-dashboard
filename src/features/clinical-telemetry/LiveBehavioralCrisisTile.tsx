import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface BehavioralTelemetry {
  patient_id: string;
  rass_score: number;
  agitation_tier: string;
  primary_chemical_restraint: string;
  recommended_dose: string;
  route: string;
  prone_avoided: boolean;
  created_at: string;
  is_indeterminate?: boolean;
  indeterminate_reason?: string;
}

function LiveBehavioralCrisisTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<BehavioralTelemetry | null>(null);

    const handleBehavioral = useCallback((payload: BehavioralTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_BEHAVIORAL_STREAM', handleBehavioral);
    return () => {
      socket.off('HOSPITAL_BEHAVIORAL_STREAM', handleBehavioral);
    };
  }, [socket, handleBehavioral]);

  if (!data) return null;

  const isIndeterminate = data.agitation_tier === 'INDETERMINATE' || Boolean(data.is_indeterminate);
  const isCombative = data.rass_score >= 3 && !isIndeterminate;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isCombative ? 'bg-amber-950/40 border-amber-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isCombative ? 'bg-red-500 animate-ping' : 'bg-emerald-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Acute Behavioral Crisis & Chemical Restraint Monitor
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isCombative ? 'bg-red-600 text-white' : isIndeterminate ? 'bg-amber-950 border border-amber-600 text-amber-300' : 'bg-slate-800 text-emerald-300'}`}>
          {isIndeterminate ? 'AWAITING BEHAVIORAL ASSESSMENT' : `${data.agitation_tier.replace(/_/g, ' ')} (RASS ${data.rass_score > 0 ? `+${data.rass_score}` : data.rass_score})`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">RASS Acuity</span>
          {isIndeterminate ? (
            <>
              <p className="font-mono text-sm font-black text-amber-400 mt-1">Undetermined</p>
              <span className="text-[9px] text-amber-500/80">Awaiting RASS</span>
            </>
          ) : (
            <>
              <p className={`font-mono text-xl font-black ${isCombative ? 'text-red-400' : 'text-sky-400'}`}>
                {data.rass_score > 0 ? `+${data.rass_score}` : data.rass_score}
              </p>
              <span className="text-[9px] text-slate-500">Target: 0 to -1</span>
            </>
          )}
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Sedation Agent</span>
          <p className="font-mono text-xs font-bold text-white mt-1 truncate">{data.primary_chemical_restraint}</p>
          <span className="text-[9px] text-slate-500">{data.route} Administration</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Administered Dose</span>
          <p className="font-mono text-sm font-black text-rose-400 mt-1 truncate">{data.recommended_dose}</p>
          <span className="text-[9px] text-slate-500">Weight-Adjusted</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Positional Safety</span>
          <p className={`font-mono text-xs font-black mt-1 ${data.prone_avoided ? 'text-emerald-400' : 'text-red-500'}`}>
            {data.prone_avoided ? 'PRONE AVOIDED (SAFE)' : 'PRONE COMPRESSION WARNING'}
          </p>
          <span className="text-[9px] text-slate-500">Asphyxia Prevention</span>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveBehavioralCrisisTile);
