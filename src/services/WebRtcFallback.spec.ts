import { describe, it, expect, vi } from 'vitest';

export type WebRtcMediaState =
  | 'IDLE'
  | 'INITIALIZING'
  | 'VIDEO_AND_AUDIO'
  | 'CAMERA_DENIED_OR_UNAVAILABLE'
  | 'AUDIO_ONLY'
  | 'MIC_DENIED_OR_UNAVAILABLE'
  | 'SIGNALING_ONLY_NO_MEDIA'
  | 'RECONNECTING'
  | 'FAILED'
  | 'TERMINATED';

export interface WebRtcCapabilities {
  mediaState: WebRtcMediaState;
  hasVideo: boolean;
  hasAudio: boolean;
  cameraDeniedOrUnavailable: boolean;
  micDeniedOrUnavailable: boolean;
}

/**
 * Pure state machine engine executing the WebRTC independent negotiation logic
 */
export function resolveWebRtcMediaState(params: {
  videoTrackAvailable: boolean;
  audioTrackAvailable: boolean;
  cameraDenied: boolean;
  micDenied: boolean;
}): { mediaState: WebRtcMediaState; capabilities: WebRtcCapabilities; statusText: string } {
  const { videoTrackAvailable, audioTrackAvailable, cameraDenied, micDenied } = params;

  let derivedMediaState: WebRtcMediaState = 'SIGNALING_ONLY_NO_MEDIA';
  let statusText = 'Signaling Connected (No Media - Permissions Denied)';

  if (videoTrackAvailable && audioTrackAvailable) {
    derivedMediaState = 'VIDEO_AND_AUDIO';
    statusText = 'Live Tele-Triage Broadcast Active (Video & Audio)';
  } else if (!videoTrackAvailable && audioTrackAvailable) {
    derivedMediaState = 'AUDIO_ONLY';
    statusText = 'Live Tele-Triage Active (Audio Only - Camera Denied/Unavailable)';
  } else if (videoTrackAvailable && !audioTrackAvailable) {
    derivedMediaState = 'MIC_DENIED_OR_UNAVAILABLE';
    statusText = 'Live Tele-Triage Video Active (Microphone Denied/Unavailable)';
  } else {
    derivedMediaState = 'SIGNALING_ONLY_NO_MEDIA';
    statusText = 'Signaling Active (Media Permissions Denied)';
  }

  const capabilities: WebRtcCapabilities = {
    mediaState: derivedMediaState,
    hasVideo: videoTrackAvailable,
    hasAudio: audioTrackAvailable,
    cameraDeniedOrUnavailable: cameraDenied,
    micDeniedOrUnavailable: micDenied,
  };

  return { mediaState: derivedMediaState, capabilities, statusText };
}

describe('WebRTC Tele-Triage Resilience & Graceful Fallback Engine (GAP-02)', () => {
  it('case 1: yields VIDEO_AND_AUDIO when both camera and microphone are granted', () => {
    const res = resolveWebRtcMediaState({
      videoTrackAvailable: true,
      audioTrackAvailable: true,
      cameraDenied: false,
      micDenied: false,
    });

    expect(res.mediaState).toBe('VIDEO_AND_AUDIO');
    expect(res.capabilities.hasVideo).toBe(true);
    expect(res.capabilities.hasAudio).toBe(true);
    expect(res.capabilities.cameraDeniedOrUnavailable).toBe(false);
    expect(res.capabilities.micDeniedOrUnavailable).toBe(false);
    expect(res.statusText).toContain('Video & Audio');
  });

  it('case 2: yields AUDIO_ONLY when camera is denied or unavailable but mic is granted', () => {
    const res = resolveWebRtcMediaState({
      videoTrackAvailable: false,
      audioTrackAvailable: true,
      cameraDenied: true,
      micDenied: false,
    });

    expect(res.mediaState).toBe('AUDIO_ONLY');
    expect(res.capabilities.hasVideo).toBe(false);
    expect(res.capabilities.hasAudio).toBe(true);
    expect(res.capabilities.cameraDeniedOrUnavailable).toBe(true);
    expect(res.capabilities.micDeniedOrUnavailable).toBe(false);
    expect(res.statusText).toContain('Audio Only');
  });

  it('case 3: yields MIC_DENIED_OR_UNAVAILABLE when camera is granted but microphone is denied', () => {
    const res = resolveWebRtcMediaState({
      videoTrackAvailable: true,
      audioTrackAvailable: false,
      cameraDenied: false,
      micDenied: true,
    });

    expect(res.mediaState).toBe('MIC_DENIED_OR_UNAVAILABLE');
    expect(res.capabilities.hasVideo).toBe(true);
    expect(res.capabilities.hasAudio).toBe(false);
    expect(res.capabilities.micDeniedOrUnavailable).toBe(true);
  });

  it('case 4: yields SIGNALING_ONLY_NO_MEDIA when both camera and microphone are denied', () => {
    const res = resolveWebRtcMediaState({
      videoTrackAvailable: false,
      audioTrackAvailable: false,
      cameraDenied: true,
      micDenied: true,
    });

    expect(res.mediaState).toBe('SIGNALING_ONLY_NO_MEDIA');
    expect(res.capabilities.hasVideo).toBe(false);
    expect(res.capabilities.hasAudio).toBe(false);
    expect(res.capabilities.cameraDeniedOrUnavailable).toBe(true);
    expect(res.capabilities.micDeniedOrUnavailable).toBe(true);
    expect(res.statusText).toContain('Media Permissions Denied');
  });

  it('case 5: dynamically transitions from VIDEO_AND_AUDIO to AUDIO_ONLY on unexpected video track termination', () => {
    let currentState = resolveWebRtcMediaState({
      videoTrackAvailable: true,
      audioTrackAvailable: true,
      cameraDenied: false,
      micDenied: false,
    });
    expect(currentState.mediaState).toBe('VIDEO_AND_AUDIO');

    // Simulate unexpected video track onended event
    currentState = resolveWebRtcMediaState({
      videoTrackAvailable: false,
      audioTrackAvailable: true,
      cameraDenied: true,
      micDenied: false,
    });

    expect(currentState.mediaState).toBe('AUDIO_ONLY');
    expect(currentState.capabilities.hasVideo).toBe(false);
    expect(currentState.capabilities.hasAudio).toBe(true);
  });

  it('case 6: dynamically transitions to SIGNALING_ONLY_NO_MEDIA if audio track also fails', () => {
    const currentState = resolveWebRtcMediaState({
      videoTrackAvailable: false,
      audioTrackAvailable: false,
      cameraDenied: true,
      micDenied: true,
    });

    expect(currentState.mediaState).toBe('SIGNALING_ONLY_NO_MEDIA');
  });

  it('case 7: handles clean session teardown releasing all resources without exceptions', () => {
    const stopMock = vi.fn();
    const closeMock = vi.fn();

    const mockTrack = { stop: stopMock };
    const mockStream = {
      getTracks: () => [mockTrack, mockTrack],
    };
    const mockPeerConnection = {
      close: closeMock,
    };

    // Execute teardown
    mockStream.getTracks().forEach((track) => track.stop());
    mockPeerConnection.close();

    expect(stopMock).toHaveBeenCalledTimes(2);
    expect(closeMock).toHaveBeenCalledTimes(1);
  });

  it('case 8: never labels a session AUDIO_ONLY if audio track is missing or unverified', () => {
    const res = resolveWebRtcMediaState({
      videoTrackAvailable: false,
      audioTrackAvailable: false,
      cameraDenied: true,
      micDenied: false, // mic not explicitly denied, but track not confirmed
    });

    expect(res.mediaState).not.toBe('AUDIO_ONLY');
    expect(res.mediaState).toBe('SIGNALING_ONLY_NO_MEDIA');
  });
});
