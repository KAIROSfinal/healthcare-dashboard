import { useEffect, useState, memo, useCallback } from 'react';
import type { Socket } from 'socket.io-client';

export interface MedicationEntry {
  id?: number;
  patient_id: string;
  medication_name: string;
  dose: string;
  route: string;
  administered_by: string;
  administered_at: string;
  clinical_notes?: string;
}

function LiveMedicationLedger({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [logs, setLogs] = useState<MedicationEntry[]>([]);

    const handleHistory = useCallback((data: MedicationEntry[]) => {
      setLogs(data);
    }, [patientId]);

  const handleNewLog = useCallback((entry: MedicationEntry) => {
      if (entry.patient_id === patientId) {
        setLogs((prev) => [entry, ...prev]);
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    socket.emit('GET_MEDICATION_HISTORY', { patientId });

    

    

    socket.on(`MEDICATION_HISTORY_${patientId}`, handleHistory);
    socket.on('HOSPITAL_MEDICATION_LOGGED', handleNewLog);

    return () => {
      socket.off(`MEDICATION_HISTORY_${patientId}`, handleHistory);
      socket.off('HOSPITAL_MEDICATION_LOGGED', handleNewLog);
    };
  }, [socket, handleHistory, handleNewLog]);

  return (
    <div className="mt-4 rounded-xl border border-slate-700 bg-slate-900/80 p-4 text-white">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Pre-Hospital Medication & Intervention Stream
        </span>
        <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
          {logs.length} Administered
        </span>
      </div>

      {logs.length === 0 ? (
        <p className="text-center text-xs text-slate-500 py-3 font-mono">
          No in-transit pharmacological interventions logged yet.
        </p>
      ) : (
        <div className="space-y-2 max-h-40 overflow-y-auto">
          {logs.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between rounded-lg bg-slate-950 p-2.5 border border-slate-800 text-xs"
            >
              <div>
                <span className="font-bold text-sky-400">{item.medication_name}</span>
                <span className="text-slate-400 ml-2 font-mono">
                  {item.dose} ({item.route})
                </span>
                {item.clinical_notes && (
                  <p className="text-[11px] text-slate-500 mt-0.5 italic">
                    "{item.clinical_notes}"
                  </p>
                )}
              </div>
              <span className="text-[10px] font-mono text-slate-500">
                {new Date(item.administered_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default memo(LiveMedicationLedger);
