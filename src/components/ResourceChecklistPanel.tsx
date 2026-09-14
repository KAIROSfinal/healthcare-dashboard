import { useEffect, useState } from 'react';
import type { Socket } from 'socket.io-client';

export interface ChecklistItem {
  id?: number;
  task_id: string;
  task_label: string;
  department: string;
  completed: boolean;
  completed_by?: string;
}

interface ResourceChecklistPanelProps {
  patientId: string;
  hospitalId: string;
  triageCategory?: string;
  isCritical?: boolean;
  socket: Socket | null;
}

export default function ResourceChecklistPanel({
  patientId,
  hospitalId,
  triageCategory,
  isCritical,
  socket,
}: ResourceChecklistPanelProps) {
  const [tasks, setTasks] = useState<ChecklistItem[]>([]);

  useEffect(() => {
    if (!socket) return;

    socket.emit('GET_CHECKLIST', {
      patientId,
      hospitalId,
      triageCategory,
      isCritical,
    });

    const handleSync = (items: ChecklistItem[]) => {
      setTasks(items);
    };

    socket.on(`CHECKLIST_SYNC_${patientId}`, handleSync);
    return () => {
      socket.off(`CHECKLIST_SYNC_${patientId}`, handleSync);
    };
  }, [socket, patientId, hospitalId, triageCategory, isCritical]);

  const toggleTask = (taskId: string, currentCompleted: boolean) => {
    socket?.emit('TOGGLE_CHECKLIST_TASK', {
      patientId,
      hospitalId,
      taskId,
      completed: !currentCompleted,
      completedBy: 'ER Charge Nurse',
    });
  };

  const completedCount = tasks.filter((t) => t.completed).length;
  const progressPercent = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="mt-4 rounded-xl border border-slate-700 bg-slate-900/80 p-4 text-white">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Pre-Arrival Resource Checklist
          </span>
          <p className="text-[11px] text-slate-400">
            Departmental protocol: <span className="font-semibold text-sky-400">{triageCategory || 'GENERAL'}</span>
          </p>
        </div>
        <div className="text-right">
          <span className="font-mono text-xs font-bold text-emerald-400">{progressPercent}% Ready</span>
          <p className="text-[10px] text-slate-500">{completedCount}/{tasks.length} tasks</p>
        </div>
      </div>

      <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {tasks.map((task) => (
          <button
            key={task.task_id}
            onClick={() => toggleTask(task.task_id, task.completed)}
            className={`flex items-center justify-between rounded-lg p-2.5 text-left text-xs transition border ${
              task.completed
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="text-sm">{task.completed ? '☑️' : '⬜'}</span>
              <span className={task.completed ? 'line-through text-slate-400' : 'font-semibold'}>
                {task.task_label}
              </span>
            </div>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-400">
              {task.department}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
