import { useCallback, useEffect, useRef, useState } from 'react';
import { MediaStream } from 'react-native-webrtc';
import { signallingClient } from '../services/socket/signallingClient';
import { WebRTCManager } from '../services/webrtc/webrtcClient';
import { speechService } from '../services/speech/speechService';
import { useApp } from '../store/AppContext';
import { requestCallPermissions } from '../utils/permissions';

export interface UseVideoCallOptions {
  initialRoomId?: string;
  onRemoteSignText?: (payload: { text: string; utteranceId: string; confidence?: number }) => void;
  onRemoteCaption?: (payload: { text: string; isFinal: boolean }) => void;
}

export function useVideoCall({
  initialRoomId,
  onRemoteSignText,
  onRemoteCaption,
}: UseVideoCallOptions) {
  const { settings } = useApp();
  const rtcRef = useRef(new WebRTCManager());

  const [roomId, setRoomId] = useState(initialRoomId || 'BRIDGE01');
  const [inCall, setInCall] = useState(false);
  const [connectionState, setConnectionState] = useState<string>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isMicOn, setIsMicOn] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!inCall) {
      return;
    }
    const timer = setInterval(() => setElapsedSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, [inCall]);

  const leaveCall = useCallback(() => {
    signallingClient.disconnect();
    rtcRef.current.cleanup();
    speechService.stopSpeaking().catch(() => {});
    speechService.stopListening().catch(() => {});
    setLocalStream(null);
    setRemoteStream(null);
    setInCall(false);
    setConnectionState('idle');
  }, []);

  useEffect(() => {
    return () => {
      leaveCall();
    };
  }, [leaveCall]);

  const joinCall = useCallback(
    async (targetRoomId?: string) => {
      const code = (targetRoomId || roomId).trim().toUpperCase();
      if (!code) {
        setErrorMessage('Enter a valid Room ID.');
        return false;
      }

      setErrorMessage(null);
      const perms = await requestCallPermissions();
      if (!perms.camera || !perms.microphone) {
        setErrorMessage('Camera and Microphone permissions are required for video calls.');
        return false;
      }

      try {
        setConnectionState('connecting');
        const stream = await rtcRef.current.startLocalMedia(true, true);
        setLocalStream(stream);

        const socket = signallingClient.connect(settings.signallingServerUrl);

        const callbacks = {
          onLocalStream: setLocalStream,
          onRemoteStream: setRemoteStream,
          onConnectionStateChange: setConnectionState,
          onDataChannelMessage: (msg: any) => {
            if (msg?.type === 'sign-text' && msg.text) {
              onRemoteSignText?.({
                text: msg.text,
                utteranceId: msg.utteranceId || `dc_${Date.now()}`,
                confidence: msg.confidence,
              });
            } else if (msg?.type === 'speech-caption' && typeof msg.text === 'string') {
              onRemoteCaption?.({ text: msg.text, isFinal: Boolean(msg.isFinal) });
            }
          },
        };

        rtcRef.current.createPeerConnection(code, callbacks);

        socket.off('peer-joined');
        socket.off('sdp-offer');
        socket.off('sdp-answer');
        socket.off('ice-candidate');
        socket.off('peer-left');
        socket.off('sign-text');
        socket.off('speech-caption');
        socket.off('connect_error');

        socket.on('connect_error', err => {
          setErrorMessage(
            `Signalling unreachable (${settings.signallingServerUrl}): ${err.message}`,
          );
          setConnectionState('disconnected');
        });

        socket.on('peer-joined', () => {
          rtcRef.current.createOffer(callbacks).catch(() => {});
        });

        socket.on('sdp-offer', async ({ offer }: any) => {
          await rtcRef.current.handleOffer(offer).catch(() => {});
        });

        socket.on('sdp-answer', async ({ answer }: any) => {
          await rtcRef.current.handleAnswer(answer).catch(() => {});
        });

        socket.on('ice-candidate', async ({ candidate }: any) => {
          await rtcRef.current.handleIceCandidate(candidate).catch(() => {});
        });

        socket.on('peer-left', () => {
          setRemoteStream(null);
          setConnectionState('peer-disconnected');
        });

        socket.on('sign-text', (payload: any) => {
          if (payload?.text) {
            onRemoteSignText?.({
              text: payload.text,
              utteranceId: payload.utteranceId || `sock_${Date.now()}`,
              confidence: payload.confidence,
            });
          }
        });

        socket.on('speech-caption', (payload: any) => {
          if (typeof payload?.text === 'string') {
            onRemoteCaption?.({ text: payload.text, isFinal: Boolean(payload.isFinal) });
          }
        });

        const ack = await signallingClient.joinRoom(code, settings.userName);
        if (!ack.ok) {
          setErrorMessage(ack.error || 'Unable to join room.');
          leaveCall();
          return false;
        }

        setRoomId(ack.roomId || code);
        setElapsedSeconds(0);
        setInCall(true);
        setConnectionState(ack.peers && ack.peers.length > 0 ? 'negotiating' : 'waiting-for-peer');
        return true;
      } catch (err: any) {
        setErrorMessage(err?.message || 'Failed to start video call.');
        leaveCall();
        return false;
      }
    },
    [leaveCall, onRemoteCaption, onRemoteSignText, roomId, settings.signallingServerUrl, settings.userName],
  );

  const toggleCamera = useCallback(() => {
    setIsCameraOn(prev => {
      const next = !prev;
      rtcRef.current.toggleCamera(next);
      return next;
    });
  }, []);

  const toggleMic = useCallback(() => {
    setIsMicOn(prev => {
      const next = !prev;
      rtcRef.current.toggleMic(next);
      return next;
    });
  }, []);

  const switchCamera = useCallback(() => {
    rtcRef.current.switchCamera();
  }, []);

  const sendSignText = useCallback(
    (text: string, utteranceId: string, confidence: number) => {
      const sentViaDc = rtcRef.current.sendDataMessage({
        type: 'sign-text',
        text,
        utteranceId,
        confidence,
      });
      if (!sentViaDc) {
        signallingClient.sendSignText(roomId, text, utteranceId, confidence);
      }
    },
    [roomId],
  );

  const sendSpeechCaption = useCallback(
    (text: string, isFinal: boolean) => {
      const sentViaDc = rtcRef.current.sendDataMessage({
        type: 'speech-caption',
        text,
        isFinal,
      });
      if (!sentViaDc) {
        signallingClient.sendSpeechCaption(roomId, text, isFinal);
      }
    },
    [roomId],
  );

  return {
    roomId,
    setRoomId,
    inCall,
    connectionState,
    errorMessage,
    localStream,
    remoteStream,
    isCameraOn,
    isMicOn,
    elapsedSeconds,
    joinCall,
    leaveCall,
    toggleCamera,
    toggleMic,
    switchCamera,
    sendSignText,
    sendSpeechCaption,
  };
}
