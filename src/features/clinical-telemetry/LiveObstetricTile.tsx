import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

interface ObstetricTelemetry {
  patient_id: string;
  gestational_age_weeks: number;
  delivery_occurred: boolean;
  apgar_1_score: number | null;
  apgar_5_score: number | null;
  maternal_systolic_bp: number;
  maternal_diastolic_bp: number;
  maternal_hypertension_tier: string;
  magnesium_sulfate_dose: string;
  postpartum_hemorrhage_warning: boolean;
  nicu_stat_pre_alert_required: boolean;
  emergency_directives: string[];
  created_at: string;
}

function LiveObstetricTile({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [data, setData] = useState<ObstetricTelemetry | null>(null);

    const handleObstetric = useCallback((payload: ObstetricTelemetry) => {
      if (payload.patient_id === patientId) {
        setData(payload);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on('HOSPITAL_OBSTETRIC_STREAM', handleObstetric);
    return () => {
      socket.off('HOSPITAL_OBSTETRIC_STREAM', handleObstetric);
    };
  }, [socket, handleObstetric]);

  if (!data) return null;

  const isCritical = data.nicu_stat_pre_alert_required || data.postpartum_hemorrhage_warning || (data.apgar_1_score !== null && data.apgar_1_score <= 5);

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isCritical ? 'bg-pink-950/40 border-pink-500 animate-pulse' : 'bg-slate-950 border-slate-700'}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isCritical ? 'bg-pink-500 animate-ping' : 'bg-pink-400'}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Obstetric & Neonatal Resuscitation Gateway (L&D / NICU)
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isCritical ? 'bg-pink-600 text-white' : 'bg-slate-800 text-pink-300'}`}>
          {data.delivery_occurred ? `APGAR: ${data.apgar_1_score ?? '--'}/10 (1-MIN)` : 'IN-TRANSIT LABOR'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 mb-3">
        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">1-Min APGAR</span>
          <p className={`font-mono text-xl font-black ${data.apgar_1_score !== null && data.apgar_1_score <= 5 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {data.apgar_1_score !== null ? `${data.apgar_1_score} / 10` : 'PENDING'}
          </p>
          <span className="text-[9px] text-slate-500">{data.gestational_age_weeks} Weeks Gestation</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Maternal BP</span>
          <p className={`font-mono text-base font-black ${data.maternal_systolic_bp >= 160 ? 'text-red-400' : 'text-white'}`}>
            {data.maternal_systolic_bp}/{data.maternal_diastolic_bp}
          </p>
          <span className="text-[9px] text-slate-500">{data.maternal_hypertension_tier.replace(/_/g, ' ')}</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">Eclampsia Protocol</span>
          <p className="font-mono text-xs font-bold text-pink-400 mt-1 truncate">
            {data.magnesium_sulfate_dose}
          </p>
          <span className="text-[9px] text-slate-500">Magnesium Infusion</span>
        </div>

        <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 text-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">NICU Readiness</span>
         <p className={`font-mono text-sm font-black ${data.nicu_stat_pre_alert_required ? 'text-red-400' : 'text-emerald-400'} mt-0.5`}>
            {data.nicu_stat_pre_alert_required ? 'STAT NICU LEVEL IV' : 'ROUTINE WARMING'}
          </p>
          <span className="text-[9px] text-slate-500">{data.postpartum_hemorrhage_warning ? 'PPH Oxytocin Ready' : 'Normovolemic'}</span>
        </div>
      </div>

      {data.emergency_directives?.length > 0 && (
        <div className="rounded-lg bg-pink-950/40 p-2 border border-pink-500/40">
          <p className="text-[10px] font-bold text-pink-400 uppercase tracking-wider">Critical Delivery Directives:</p>
          <ul className="mt-1 space-y-0.5 text-xs text-pink-200">
            {data.emergency_directives.map((d, i) => (
              <li key={i}>• {d}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default memo(LiveObstetricTile);
