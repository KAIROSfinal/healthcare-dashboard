import { useEffect, useRef, useState, useCallback } from "react";
import type { Socket } from "socket.io-client";

interface LiveTeleTriageModalProps {
  incidentId: string;
  patientId: string;
  hospitalId: string;
  socket: Socket | null;
  onClose: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export default function LiveTeleTriageModal({
  incidentId,
  socket,
  onClose,
}: LiveTeleTriageModalProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);

  const [connectionStatus, setConnectionStatus] = useState<string>(
    "Connecting to Incident Signaling Channel..."
  );

  const endCall = useCallback(() => {
    socket?.emit("WEBRTC_END_CALL", { incidentId });
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    onClose();
  }, [socket, incidentId, onClose]);

  useEffect(() => {
    if (!socket || !incidentId) return;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("WEBRTC_ICE_CANDIDATE", {
          incidentId,
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
        setConnectionStatus("Connected (DTLS-SRTP P2P Encrypted)");
      }
    };

    // Join the canonical incident room
    socket.emit("WEBRTC_JOIN_ROOM", { incidentId, role: "HOSPITAL" });

    // Handle call initiation from ambulance field unit
    const handleIncomingCall = (payload: { incidentId: string }) => {
      if (payload.incidentId !== incidentId) return;

      navigator.mediaDevices
        ?.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { max: 24 } },
          audio: true,
        })
        .then((stream) => {
          if (localVideoRef.current) localVideoRef.current.srcObject = stream;
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
          return pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
        })
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          socket.emit("WEBRTC_OFFER", {
            incidentId,
            sdp: pc.localDescription,
          });
          setConnectionStatus("Offer Dispatched to Ambulance...");
        })
        .catch((err) => {
          console.error("Camera access failed:", err);
          setConnectionStatus("Media Device Permission Error");
        });
    };

    const handleRemoteAnswer = async (payload: {
      incidentId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      if (payload.incidentId === incidentId && pc.signalingState !== "closed") {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        setConnectionStatus("Stream Established");
      }
    };

    const handleIceCandidate = async (payload: {
      incidentId: string;
      candidate: RTCIceCandidateInit;
    }) => {
      if (payload.incidentId === incidentId && pc.remoteDescription && payload.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
      }
    };

    socket.on("WEBRTC_INCOMING_CALL", handleIncomingCall);
    socket.on("WEBRTC_ANSWER", handleRemoteAnswer);
    socket.on("WEBRTC_ICE_CANDIDATE", handleIceCandidate);
    socket.on("WEBRTC_CALL_ENDED", endCall);

    return () => {
      socket.off("WEBRTC_INCOMING_CALL", handleIncomingCall);
      socket.off("WEBRTC_ANSWER", handleRemoteAnswer);
      socket.off("WEBRTC_ICE_CANDIDATE", handleIceCandidate);
      socket.off("WEBRTC_CALL_ENDED", endCall);
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
    };
  }, [socket, incidentId, endCall]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 rounded-full bg-red-500 animate-ping" />
            <div>
              <h3 className="font-mono text-sm font-black uppercase tracking-wider text-white">
                Live Tele-Triage Channel — incident_{incidentId}
              </h3>
              <p className="text-[11px] text-slate-400 font-medium">{connectionStatus}</p>
            </div>
          </div>
          <button
            onClick={endCall}
            className="rounded-xl bg-red-600/20 px-3.5 py-1.5 text-xs font-bold text-red-400 hover:bg-red-600 hover:text-white transition"
          >
            ✕ Terminate Consultation
          </button>
        </div>
        <div className="relative h-[440px] w-full bg-black">
          <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-contain" />
          <div className="absolute bottom-4 right-4 h-32 w-44 overflow-hidden rounded-2xl border-2 border-slate-700 bg-slate-950 shadow-xl">
            <video ref={localVideoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
          </div>
        </div>
      </div>
    </div>
  );
}
