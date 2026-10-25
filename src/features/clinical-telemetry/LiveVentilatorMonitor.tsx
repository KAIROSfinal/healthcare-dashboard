import { useEffect, useRef, useState, memo, useCallback } from "react";
import type { Socket } from "socket.io-client";

interface VentilatorData {
  patient_id: string;
  vent_mode: string;
  airway_type: string;
  tidal_volume_ml: number;
  respiratory_rate: number;
  peep: number;
  pip: number;
  fio2: number;
  etco2: number;
  waveform_samples: number[];
  abnormal_pattern: string;
  evaluation?: {
    drivingPressure: number;
    clinicalAlerts: string[];
  };
  created_at: string;
}

function LiveVentilatorMonitor({
  patientId,
  socket,
}: {
  patientId: string;
  socket: Socket | null;
}) {
  const [vent, setVent] = useState<VentilatorData | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const sampleIdxRef = useRef<number>(0);

    const handleVent = useCallback((data: VentilatorData) => {
      if (data.patient_id === patientId) {
        setVent(data);
        sampleIdxRef.current = 0;
      }
    }, [patientId]);

  useEffect(() => {
    if (!socket) return;

    

    socket.on("HOSPITAL_VENTILATOR_STREAM", handleVent);
    return () => {
      socket.off("HOSPITAL_VENTILATOR_STREAM", handleVent);
    };
  }, [socket, handleVent]);

  // Real-time phosphor capnogram trace renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !vent?.waveform_samples?.length) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let x = 0;
    ctx.fillStyle = "#030712";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Render pressure grid
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 1;
    for (let j = 0; j < canvas.height; j += 25) {
      ctx.beginPath();
      ctx.moveTo(0, j);
      ctx.lineTo(canvas.width, j);
      ctx.stroke();
    }

    const scaleY = canvas.height / 60; // Up to 60 mmHg scale

    const render = () => {
      const samples = vent.waveform_samples;
      const currentVal = samples[sampleIdxRef.current % samples.length] || 0;
      const y = canvas.height - currentVal * scaleY;

      // Erase ahead bar
      ctx.fillStyle = "#030712";
      ctx.fillRect(x + 1, 0, 10, canvas.height);

      // Draw Capnography Trace (Amber Phosphor)
      ctx.strokeStyle = vent.abnormal_pattern !== "NORMAL" ? "#ef4444" : "#f59e0b";
      ctx.lineWidth = 2.4;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 5;

      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);

      x += 2;
      sampleIdxRef.current++;

      if (x >= canvas.width) {
        x = 0;
        ctx.beginPath();
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [vent]);

  if (!vent) return null;

  const isAlarm = vent.abnormal_pattern !== "NORMAL" || vent.pip >= 35;

  return (
    <div className={`mt-4 rounded-2xl border p-4 shadow-xl ${isAlarm ? "bg-amber-950/20 border-amber-500/60" : "bg-slate-950 border-slate-700"}`}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isAlarm ? "bg-amber-500 animate-ping" : "bg-emerald-500"}`} />
          <span className="font-mono text-xs font-black uppercase tracking-wide text-white">
            Mechanical Ventilation & Capnography — {vent.vent_mode} ({vent.airway_type})
          </span>
        </div>
        <span className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-black uppercase ${isAlarm ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-amber-400"}`}>
          {vent.abnormal_pattern.replace(/_/g, " ")}
        </span>
      </div>

      {/* Capnogram Oscilloscope Canvas */}
      <div className="mb-3 overflow-hidden rounded-lg border border-slate-800">
        <canvas ref={canvasRef} width={600} height={110} className="h-24 w-full block" />
      </div>

      {/* Respiratory Metrics Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6 text-center">
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">EtCO2</span>
          <p className="font-mono text-base font-black text-amber-400">{vent.etco2} <span className="text-[10px]">mmHg</span></p>
        </div>
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">Tidal Vol (Vt)</span>
          <p className="font-mono text-base font-black text-sky-400">{vent.tidal_volume_ml} <span className="text-[10px]">mL</span></p>
        </div>
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">Rate (RR)</span>
          <p className="font-mono text-base font-black text-emerald-400">{vent.respiratory_rate} <span className="text-[10px]">/min</span></p>
        </div>
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">PEEP</span>
          <p className="font-mono text-base font-black text-indigo-400">{vent.peep} <span className="text-[10px]">cmH2O</span></p>
        </div>
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">PIP</span>
          <p className={`font-mono text-base font-black ${vent.pip >= 35 ? "text-red-400" : "text-slate-200"}`}>
            {vent.pip} <span className="text-[10px]">cmH2O</span>
          </p>
        </div>
        <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
          <span className="text-[9px] font-bold uppercase text-slate-400">FiO2</span>
          <p className="font-mono text-base font-black text-blue-400">{vent.fio2}%</p>
        </div>
      </div>
    </div>
  );
}

export default memo(LiveVentilatorMonitor);
