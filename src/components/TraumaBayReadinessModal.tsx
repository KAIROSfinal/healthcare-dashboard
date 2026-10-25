import { useFocusTrap } from "../hooks/useFocusTrap";

interface AlertedStaff {
  staff_name: string;
  phone_number: string;
}

interface TraumaBayEscalationData {
  patientId: string;
  handoffBrief: string;
  alertedStaff: AlertedStaff[];
  timestamp: string;
}

export default function TraumaBayReadinessModal({
  data,
  onClose,
}: {
  data: TraumaBayEscalationData;
  onClose: () => void;
}) {
  const { containerRef } = useFocusTrap<HTMLDivElement>({
    isOpen: true,
    onDismiss: onClose,
    closeOnEscape: true,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trauma-bay-readiness-title"
    >
      <div
        ref={containerRef}
        tabIndex={-1}
        className="w-full max-w-2xl rounded-2xl border-2 border-red-500 bg-slate-900 p-6 text-white shadow-2xl animate-in fade-in zoom-in-95 duration-200 focus:outline-none"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-3 w-3 rounded-full bg-red-500 animate-ping" />
            <h3
              id="trauma-bay-readiness-title"
              className="text-lg font-black tracking-wide text-red-400 uppercase"
            >
              🚨 Trauma Bay Readiness Alert Dispatched
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Dismiss Trauma Bay Alert"
            className="min-h-[48px] min-w-[48px] rounded-lg bg-slate-800 px-3.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700 flex items-center justify-center"
          >
            ✕ Dismiss
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
              Synthesized Clinical Handover (Gemini Flash Vision)
            </span>
            <div className="mt-1.5 whitespace-pre-line rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
              {data.handoffBrief}
            </div>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
              Notified On-Call Resuscitation Staff
            </span>
            <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
              {data.alertedStaff.map((staff, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-xs"
                >
                  <span className="font-bold text-sky-400">{staff.staff_name}</span>
                  <span className="font-mono text-[10px] text-slate-300">{staff.phone_number}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={onClose}
            className="min-h-[48px] w-full rounded-xl bg-red-600 py-3 text-xs font-black uppercase tracking-wider text-white shadow-lg hover:bg-red-500 transition flex items-center justify-center"
          >
            Acknowledge Escalation & Confirm Bay Cleared
          </button>
        </div>
      </div>
    </div>
  );
}
