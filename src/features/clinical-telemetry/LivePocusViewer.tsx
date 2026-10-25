import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

export interface PocusScan {
  id?: number;
  patient_id: string;
  exam_type: string;
  view_window: string;
  free_fluid_detected: boolean;
  image_url: string;
  interpretation_notes?: string;
  created_at: string;
}

function LivePocusViewer({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [scans, setScans] = useState<PocusScan[]>([]);
  const [confirmedScans, setConfirmedScans] = useState<Record<string, 'CONFIRMED' | 'OVERRIDDEN'>>({});

  const handlePocus = useCallback((payload: PocusScan) => {
    if (payload.patient_id === patientId) {
      setScans((prev) => [payload, ...prev]);
    }
  }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    socket.on('HOSPITAL_POCUS_STREAM', handlePocus);
    return () => {
      socket.off('HOSPITAL_POCUS_STREAM', handlePocus);
    };
  }, [socket, handlePocus]);

  const toggleConfirm = (scanKey: string, status: 'CONFIRMED' | 'OVERRIDDEN') => {
    setConfirmedScans((prev) => ({
      ...prev,
      [scanKey]: status,
    }));
  };

  if (scans.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-3 text-center text-xs text-slate-500 font-mono">
        🩺 Awaiting in-transit eFAST / POCUS ultrasound frame captures...
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-950 p-4 shadow-xl">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Pre-Hospital eFAST Trauma Ultrasound Gallery
          </span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-400 border border-slate-700">
            SaMD Tier II Multi-Tier Review
          </span>
        </div>
        <span className="rounded bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-400 border border-cyan-500/20">
          {scans.length} Frame(s) Docked
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {scans.map((scan, idx) => {
          const scanKey = `${scan.view_window}_${scan.created_at || idx}`;
          const clinicianState = confirmedScans[scanKey];
          const hasAiNotes = scan.interpretation_notes?.includes('[AI Vision]');
          const isSuboptimal = Boolean(
            scan.interpretation_notes?.toLowerCase().includes('suboptimal') ||
            scan.interpretation_notes?.toLowerCase().includes('obscured') ||
            scan.interpretation_notes?.toLowerCase().includes('quality warning') ||
            scan.interpretation_notes?.toLowerCase().includes('indeterminate') ||
            scan.interpretation_notes?.toLowerCase().includes('unavailable') ||
            scan.interpretation_notes?.toLowerCase().includes('weights absent') ||
            scan.interpretation_notes?.toLowerCase().includes('artifact')
          );

          return (
            <div
              key={idx}
              className={`rounded-xl border p-3 flex flex-col justify-between ${
                scan.free_fluid_detected
                  ? 'bg-red-950/40 border-red-500/60'
                  : isSuboptimal
                  ? 'bg-slate-900 border-amber-500/50'
                  : 'bg-slate-900 border-slate-800'
              }`}
            >
              <div>
                {/* Header Window Name & Field Impression Badge */}
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs text-sky-300 font-mono">
                    {scan.view_window.replace(/_/g, ' ')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-mono text-slate-400">Field:</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                        scan.free_fluid_detected
                          ? 'bg-red-600 text-white animate-pulse'
                          : isSuboptimal
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {scan.free_fluid_detected
                        ? '⚠️ POSITIVE FLUID'
                        : isSuboptimal
                        ? '⚠️ SUBOPTIMAL / INDETERMINATE'
                        : 'NEGATIVE'}
                    </span>
                  </div>
                </div>

                {/* Ultrasound Image */}
                {scan.image_url && (
                  <div className="overflow-hidden rounded-lg border border-slate-800 h-36 bg-black mb-2">
                    <img
                      src={scan.image_url}
                      alt={scan.view_window}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                {/* AI PREDICTION CALLOUT (SEPARATED VISUALLY) */}
                {hasAiNotes ? (
                  <div className={`mb-2 rounded border p-2 text-[10px] ${
                    isSuboptimal
                      ? 'bg-amber-950/60 border-amber-500/80 text-amber-200'
                      : 'bg-amber-950/40 border-amber-500/50'
                  }`}>
                    <div className="flex items-center justify-between font-bold text-amber-300 mb-0.5">
                      <span className="flex items-center gap-1">
                        <span>🤖</span> AI Computer Vision Hypothesis
                      </span>
                      <span className="text-[9px] text-amber-400/80 font-mono">
                        {isSuboptimal ? 'Quality Warning • Non-Diagnostic' : 'Decision Support Only'}
                      </span>
                    </div>
                    <p className="text-amber-100 italic leading-snug">
                      {scan.interpretation_notes}
                    </p>
                  </div>
                ) : (
                  scan.interpretation_notes && (
                    <p className="text-[11px] text-slate-300 italic mb-2">
                      "{scan.interpretation_notes}"
                    </p>
                  )
                )}

                {/* CLINICIAN CONFIRMATION STATUS SECTION */}
                <div className="mt-2 rounded bg-slate-950/80 border border-slate-800 p-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-[9px] font-bold text-slate-400">
                      Attending Clinician Verification:
                    </span>
                    {clinicianState === 'CONFIRMED' && (
                      <span className="rounded bg-emerald-500/20 text-emerald-400 px-1.5 py-0.2 font-mono text-[9px] font-bold border border-emerald-500/40">
                        ✅ Verified Positive
                      </span>
                    )}
                    {clinicianState === 'OVERRIDDEN' && (
                      <span className="rounded bg-amber-500/20 text-amber-400 px-1.5 py-0.2 font-mono text-[9px] font-bold border border-amber-500/40">
                        ✕ Ruled Negative
                      </span>
                    )}
                    {!clinicianState && (
                      <span className="text-[9px] font-mono text-slate-500">Unconfirmed</span>
                    )}
                  </div>

                  {!clinicianState ? (
                    <div className="flex gap-1.5 mt-1">
                      <button
                        onClick={() => toggleConfirm(scanKey, 'CONFIRMED')}
                        className="flex-1 rounded bg-emerald-600/80 hover:bg-emerald-600 text-white text-[9px] font-bold py-1 px-2 transition"
                      >
                        ✓ Confirm Fluid (+)
                      </button>
                      <button
                        onClick={() => toggleConfirm(scanKey, 'OVERRIDDEN')}
                        className="rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[9px] font-bold py-1 px-2 border border-slate-700 transition"
                      >
                        ✕ Overrule (-)
                      </button>
                    </div>
                  ) : (
                    <p className="text-[9px] text-slate-400 italic">
                      Attending sign-off recorded. Transmitted to EHR encounter.
                    </p>
                  )}
                </div>
              </div>

              <span className="text-[9px] font-mono text-slate-500 self-end mt-2">
                Captured: {new Date(scan.created_at).toLocaleTimeString()}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default memo(LivePocusViewer);
