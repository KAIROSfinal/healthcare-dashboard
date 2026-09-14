import { useState, useEffect, useRef } from "react";

export interface TelemetryPoint {
  id: number;
  patient_id: string;
  latitude: number;
  longitude: number;
  heading: number;
  speed: number;
  heart_rate: string;
  blood_pressure: string;
  spo2: string;
  mews_score: number;
  recorded_at: string;
}

interface TelemetryReplayModalProps {
  patientId: string;
  onClose: () => void;
  apiBaseUrl: string;
}

export default function TelemetryReplayModal({
  patientId,
  onClose,
  apiBaseUrl,
}: TelemetryReplayModalProps) {
  const [track, setTrack] = useState<TelemetryPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const playIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const fetchTrack = async () => {
      try {
        setLoading(true);
        const res = await fetch(`${apiBaseUrl}/api/v1/sos/incident/${patientId}/telemetry-track`);
        if (res.ok) {
          const data = (await res.json()) as TelemetryPoint[];
          setTrack(data);
        }
      } catch (err) {
        console.error("Failed to fetch track:", err);
      } finally {
        setLoading(false);
      }
    };
    void fetchTrack();
  }, [patientId, apiBaseUrl]);

  useEffect(() => {
    if (isPlaying && track.length > 0) {
      playIntervalRef.current = setInterval(() => {
        setCurrentIndex((prev) => {
          if (prev >= track.length - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1000 / playbackSpeed);
    } else {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    }

    return () => {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    };
  }, [isPlaying, playbackSpeed, track]);

  const currentPoint = track[currentIndex];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-700 bg-slate-900 p-6 text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-xl font-bold">🎬 Route Telemetry & MEWS Playback</h3>
            <p className="text-xs text-slate-400">Incident Replay: {patientId}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-700"
          >
            ✕ Close
          </button>
        </div>

        {loading ? (
          <div className="py-20 text-center text-slate-400">Loading timeseries track...</div>
        ) : track.length === 0 || !currentPoint ? (
          <div className="py-20 text-center text-slate-500">
            No timeseries telemetry logged for this mission.
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-800 bg-slate-950 p-4 sm:grid-cols-5">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500">Timestamp</span>
                <p className="font-mono text-sm font-semibold text-slate-200">
                  {new Date(currentPoint.recorded_at).toLocaleTimeString()}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500">Coordinates</span>
                <p className="font-mono text-sm font-semibold text-sky-400">
                  {currentPoint.latitude.toFixed(4)}, {currentPoint.longitude.toFixed(4)}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500">Heart Rate</span>
                <p className="font-mono text-sm font-bold text-red-400">
                  {currentPoint.heart_rate} bpm
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500">BP / SpO2</span>
                <p className="font-mono text-sm font-bold text-blue-400">
                  {currentPoint.blood_pressure} • {currentPoint.spo2}%
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500">MEWS Score</span>
                <span
                  className={`inline-block rounded px-2 py-0.5 text-xs font-black ${
                    currentPoint.mews_score >= 4
                      ? "bg-red-500/20 text-red-400 border border-red-500/30"
                      : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  Score: {currentPoint.mews_score}
                </span>
              </div>
            </div>

            <div className="relative flex h-24 items-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950 px-4">
              <div className="absolute left-0 right-0 h-1 bg-slate-800" />
              <div
                className="absolute h-1 bg-sky-500 transition-all"
                style={{ width: `${(currentIndex / Math.max(track.length - 1, 1)) * 100}%` }}
              />
              <div
                className="absolute flex flex-col items-center transition-all -ml-3"
                style={{ left: `${(currentIndex / Math.max(track.length - 1, 1)) * 100}%` }}
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-sky-400 bg-sky-600 text-xs shadow-lg">
                  🚑
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={track.length - 1}
                value={currentIndex}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentIndex(Number(e.target.value));
                }}
                className="w-full accent-sky-500 cursor-pointer"
              />
              <div className="flex justify-between text-xs text-slate-500">
                <span>Start: {new Date(track[0].recorded_at).toLocaleTimeString()}</span>
                <span>Frame {currentIndex + 1} of {track.length}</span>
                <span>End: {new Date(track[track.length - 1].recorded_at).toLocaleTimeString()}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex gap-2">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="rounded-lg bg-sky-600 px-5 py-2 font-bold text-white hover:bg-sky-500 transition"
                >
                  {isPlaying ? "⏸ Pause" : "▶ Play Replay"}
                </button>
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentIndex(0);
                  }}
                  className="rounded-lg bg-slate-800 px-4 py-2 font-semibold text-slate-300 hover:bg-slate-700"
                >
                  ⏮ Reset
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-400">Speed:</span>
                {[1, 2, 4].map((spd) => (
                  <button
                    key={spd}
                    onClick={() => setPlaybackSpeed(spd)}
                    className={`rounded px-2.5 py-1 text-xs font-bold ${
                      playbackSpeed === spd
                        ? "bg-sky-500 text-white"
                        : "bg-slate-800 text-slate-400 hover:bg-slate-700"
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
