import { useEffect, useState } from 'react';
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

export default function LivePocusViewer({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [scans, setScans] = useState<PocusScan[]>([]);

  useEffect(() => {
    if (!socket) return;

    const handlePocus = (payload: PocusScan) => {
      if (payload.patient_id === patientId) {
        setScans((prev) => [payload, ...prev]);
      }
    };

    socket.on('HOSPITAL_POCUS_STREAM', handlePocus);
    return () => {
      socket.off('HOSPITAL_POCUS_STREAM', handlePocus);
    };
  }, [socket, patientId]);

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
        </div>
        <span className="rounded bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-400 border border-cyan-500/20">
          {scans.length} Frame(s) Docked
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {scans.map((scan, idx) => (
          <div
            key={idx}
            className={`rounded-xl border p-3 flex flex-col justify-between ${
              scan.free_fluid_detected
                ? 'bg-red-950/40 border-red-500/60'
                : 'bg-slate-900 border-slate-800'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-xs text-sky-300 font-mono">
                  {scan.view_window.replace(/_/g, ' ')}
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-[9px] font-black uppercase ${
                    scan.free_fluid_detected
                      ? 'bg-red-600 text-white animate-pulse'
                      : 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30'
                  }`}
                >
                  {scan.free_fluid_detected ? '⚠️ POSITIVE FLUID' : 'NEGATIVE'}
                </span>
              </div>

              {scan.image_url && (
                <div className="overflow-hidden rounded-lg border border-slate-800 h-36 bg-black mb-2">
                  <img
                    src={scan.image_url}
                    alt={scan.view_window}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              {scan.interpretation_notes && (
                <p className="text-[11px] text-slate-300 italic mb-2">
                  "{scan.interpretation_notes}"
                </p>
              )}
            </div>

            <span className="text-[9px] font-mono text-slate-500 self-end">
              Captured: {new Date(scan.created_at).toLocaleTimeString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
