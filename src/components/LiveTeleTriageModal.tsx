import { useEffect, useRef, useState, useCallback } from "react";
import type { Socket } from "socket.io-client";
import { useFocusTrap } from "../hooks/useFocusTrap";

interface LiveTeleTriageModalProps {
  incidentId: string;
  patientId: string;
  hospitalId: string;
  socket: Socket | null;
  onClose: () => void;
}

export type WebRtcMediaState =
  | "IDLE"
  | "INITIALIZING"
  | "VIDEO_AND_AUDIO"
  | "CAMERA_DENIED_OR_UNAVAILABLE"
  | "AUDIO_ONLY"
  | "MIC_DENIED_OR_UNAVAILABLE"
  | "SIGNALING_ONLY_NO_MEDIA"
  | "RECONNECTING"
  | "FAILED"
  | "TERMINATED";

export interface RemoteMediaCapabilities {
  mediaState: WebRtcMediaState;
  hasVideo: boolean;
  hasAudio: boolean;
  cameraDeniedOrUnavailable: boolean;
  micDeniedOrUnavailable: boolean;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export default function LiveTeleTriageModal({
  incidentId,
  patientId,
  hospitalId,
  socket,
  onClose,
}: LiveTeleTriageModalProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  const [connectionStatus, setConnectionStatus] = useState<string>(
    "Connecting to Incident Signaling Channel..."
  );
  const [hasRemoteVideo, setHasRemoteVideo] = useState<boolean>(false);
  const [hasRemoteAudio, setHasRemoteAudio] = useState<boolean>(false);
  const [isDoctorMicMuted, setIsDoctorMicMuted] = useState<boolean>(false);
  const [remoteCapabilities, setRemoteCapabilities] = useState<RemoteMediaCapabilities | null>(null);

  const endCall = useCallback(() => {
    socket?.emit("WEBRTC_END_CALL", {
      incidentId,
      patientId,
      hospitalId,
      senderRole: "HOSPITAL",
    });

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    onClose();
  }, [socket, incidentId, patientId, hospitalId, onClose]);

  // Accessibility: Focus trap & Escape dismiss
  const { containerRef } = useFocusTrap<HTMLDivElement>({
    isOpen: true,
    onDismiss: endCall,
    closeOnEscape: true,
  });

  useEffect(() => {
    if (!socket || !incidentId) return;

    // 1. Initialize native browser RTCPeerConnection
    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    // 2. Handle incoming remote MediaStream tracks from field unit
    pc.ontrack = (event) => {
      console.log("🎥 [WebRTC Dashboard] Incoming remote track:", event.track.kind);
      if (event.track.kind === "video") {
        if (remoteVideoRef.current && event.streams && event.streams[0]) {
          remoteVideoRef.current.srcObject = event.streams[0];
          setHasRemoteVideo(true);
        }
      } else if (event.track.kind === "audio") {
        if (remoteAudioRef.current && event.streams && event.streams[0]) {
          remoteAudioRef.current.srcObject = event.streams[0];
          setHasRemoteAudio(true);
        }
      }
      setConnectionStatus("Connected (P2P DTLS-SRTP Live Stream)");
    };

    // 3. Handle local ICE candidates and dispatch to paramedic
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("WEBRTC_ICE_CANDIDATE", {
          incidentId,
          patientId,
          hospitalId,
          candidate: event.candidate,
          senderRole: "HOSPITAL",
        });
      }
    };

    // 4. Track PeerConnection state
    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      console.log(`📡 [WebRTC Dashboard] Connection state: ${state}`);
      if (state === "connected") {
        setConnectionStatus("Secure Tele-Triage Active (Low Latency P2P)");
      } else if (state === "disconnected" || state === "failed") {
        setConnectionStatus("Reconnecting to Field Unit...");
      } else if (state === "closed") {
        setConnectionStatus("Call Closed");
      }
    };

    // 5. Join incident room on gateway
    socket.emit("WEBRTC_JOIN_ROOM", { incidentId, role: "HOSPITAL" });
    socket.emit("JOIN_INCIDENT_ROOM", { incidentId });
    setConnectionStatus("Awaiting Field Unit Broadcast...");

    // 6. Handle SDP Offer from Paramedic Driver App
    const handleRemoteOffer = async (payload: {
      incidentId?: string;
      sdp: RTCSessionDescriptionInit | string;
      capabilities?: RemoteMediaCapabilities;
    }) => {
      try {
        if (!pcRef.current || !payload.sdp) return;
        if (payload.incidentId && payload.incidentId !== incidentId) return;

        if (payload.capabilities) {
          setRemoteCapabilities(payload.capabilities);
        }

        setConnectionStatus("Incoming Field Broadcast: Establishing Session...");

        const sdpInit: RTCSessionDescriptionInit =
          typeof payload.sdp === "string" ? JSON.parse(payload.sdp) : payload.sdp;

        await pcRef.current.setRemoteDescription(new RTCSessionDescription(sdpInit));

        // Create answer and set local description
        const answer = await pcRef.current.createAnswer();
        await pcRef.current.setLocalDescription(answer);

        // Emit SDP Answer back to Paramedic via Gateway
        socket.emit("WEBRTC_ANSWER", {
          incidentId,
          patientId,
          hospitalId,
          sdp: pcRef.current.localDescription,
          senderRole: "HOSPITAL",
        });

        setConnectionStatus("Handshake Confirmed: P2P Feed Established");
      } catch (err) {
        console.error("[WebRTC Dashboard] Error negotiating offer:", err);
        setConnectionStatus("Handshake Error");
      }
    };

    // 7. Handle incoming ICE candidate from paramedic
    const handleRemoteCandidate = async (payload: {
      incidentId?: string;
      candidate: RTCIceCandidateInit;
    }) => {
      try {
        if (payload.incidentId && payload.incidentId !== incidentId) return;
        if (pcRef.current && payload.candidate) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
        }
      } catch (err) {
        console.error("[WebRTC Dashboard] ICE candidate insertion failed:", err);
      }
    };

    // 8. Handle remote media capabilities broadcast
    const handleMediaCapabilities = (payload: {
      incidentId?: string;
      capabilities?: RemoteMediaCapabilities;
    }) => {
      if (payload.incidentId && payload.incidentId !== incidentId) return;
      if (payload.capabilities) {
        setRemoteCapabilities(payload.capabilities);
        if (payload.capabilities.mediaState === "AUDIO_ONLY") {
          setConnectionStatus("Audio-Only Live Broadcast (Field Camera Denied/Unavailable)");
        } else if (payload.capabilities.mediaState === "SIGNALING_ONLY_NO_MEDIA") {
          setConnectionStatus("Signaling Active: Field Media Denied");
        }
      }
    };

    // 9. Handle doctor 2-way microphone activation
    navigator.mediaDevices
      ?.getUserMedia({ audio: true, video: false })
      .then((stream) => {
        localStreamRef.current = stream;
        stream.getAudioTracks().forEach((track) => pc.addTrack(track, stream));
      })
      .catch((micErr) => {
        console.warn("[WebRTC Dashboard] Doctor microphone optional/unavailable:", micErr);
      });

    socket.on("WEBRTC_OFFER", handleRemoteOffer);
    socket.on("WEBRTC_ICE_CANDIDATE", handleRemoteCandidate);
    socket.on("WEBRTC_MEDIA_CAPABILITIES", handleMediaCapabilities);
    socket.on("WEBRTC_CALL_ENDED", endCall);

    return () => {
      socket.off("WEBRTC_OFFER", handleRemoteOffer);
      socket.off("WEBRTC_ICE_CANDIDATE", handleRemoteCandidate);
      socket.off("WEBRTC_MEDIA_CAPABILITIES", handleMediaCapabilities);
      socket.off("WEBRTC_CALL_ENDED", endCall);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
    };
  }, [socket, incidentId, patientId, hospitalId, endCall]);

  const toggleDoctorMic = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsDoctorMicMuted((prev) => !prev);
    }
  };

  const isAudioOnly =
    remoteCapabilities?.mediaState === "AUDIO_ONLY" ||
    (hasRemoteAudio && !hasRemoteVideo);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-teletriage-title"
    >
      <div
        ref={containerRef}
        tabIndex={-1}
        className="relative w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-6 py-4">
          <div className="flex items-center gap-3">
            <span
              className={`h-3 w-3 rounded-full ${
                hasRemoteVideo || hasRemoteAudio
                  ? "bg-emerald-500 animate-pulse"
                  : "bg-amber-500 animate-ping"
              }`}
            />
            <div>
              <h3
                id="live-teletriage-title"
                className="font-mono text-sm font-black uppercase tracking-wider text-white"
              >
                Live Field Tele-Triage Receiver — {incidentId}
              </h3>
              <p className="text-[11px] text-slate-300 font-medium">{connectionStatus}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleDoctorMic}
              aria-label={isDoctorMicMuted ? "Unmute Doctor Microphone" : "Mute Doctor Microphone"}
              className={`min-h-[48px] min-w-[48px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition border flex items-center justify-center gap-1.5 ${
                isDoctorMicMuted
                  ? "bg-red-500/20 text-red-400 border-red-500/30 hover:bg-red-500/30"
                  : "bg-emerald-500/20 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/30"
              }`}
            >
              {isDoctorMicMuted ? "🔇 Mic Muted" : "🎙️ Mic Active"}
            </button>
            <button
              onClick={endCall}
              aria-label="Disconnect Tele-Triage Session"
              className="min-h-[48px] min-w-[48px] rounded-xl bg-red-600/20 px-4 py-1.5 text-xs font-bold text-red-400 hover:bg-red-600 hover:text-white transition border border-red-500/30 flex items-center justify-center"
            >
              ✕ Disconnect
            </button>
          </div>
        </div>

        {/* Media Stage */}
        <div className="relative max-h-[55vh] aspect-video w-full bg-slate-950 flex items-center justify-center overflow-hidden">
          {/* Remote video element */}
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className={`h-full w-full object-contain ${hasRemoteVideo ? "block" : "hidden"}`}
          />

          {/* Remote audio receiver */}
          <audio ref={remoteAudioRef} autoPlay />

          {/* Audio-Only Fallback Screen */}
          {isAudioOnly && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-slate-950">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/20 border-2 border-amber-500/40 text-4xl mb-4">
                🎙️
              </div>
              <p className="font-mono text-base font-bold text-amber-400 uppercase tracking-wide">
                Live Audio-Only Emergency Broadcast Active
              </p>
              <p className="text-xs text-slate-300 mt-2 max-w-md leading-relaxed">
                Field unit camera is unavailable or denied. Two-way clinical voice channel is securely established.
              </p>
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-slate-900 border border-slate-800 px-3 py-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                <span className="font-mono text-[11px] text-emerald-400">Audio Track Active</span>
              </div>
            </div>
          )}

          {/* Camera Denied / Media Denied Warning Screen */}
          {!hasRemoteVideo && !isAudioOnly && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-slate-950/80">
              <span className="text-4xl mb-3 animate-bounce">📡</span>
              <p className="font-mono text-sm font-bold text-slate-200">
                {remoteCapabilities?.cameraDeniedOrUnavailable && remoteCapabilities?.micDeniedOrUnavailable
                  ? "Media Permissions Denied on Field Device"
                  : "Awaiting Stream from Field Ambulance Unit..."}
              </p>
              <p className="text-xs text-slate-300 mt-1 max-w-md">
                {remoteCapabilities?.cameraDeniedOrUnavailable && remoteCapabilities?.micDeniedOrUnavailable
                  ? "Paramedic device denied camera and microphone access. Signaling connected."
                  : "Outward-facing paramedic camera or audio will render automatically upon SDP negotiation."}
              </p>
            </div>
          )}

          {/* Hidden local audio/video ref for doctor */}
          <video ref={localVideoRef} autoPlay playsInline muted className="hidden" />
        </div>
      </div>
    </div>
  );
}
