import {
  mediaDevices,
  MediaStream,
  RTCIceCandidate,
  RTCPeerConnection,
  RTCSessionDescription,
} from 'react-native-webrtc';
import { signallingClient } from '../socket/signallingClient';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export interface WebRTCCallbacks {
  onLocalStream: (stream: MediaStream) => void;
  onRemoteStream: (stream: MediaStream) => void;
  onConnectionStateChange: (state: string) => void;
  onDataChannelMessage?: (payload: { type: string; text: string; utteranceId?: string; isFinal?: boolean }) => void;
}

export class WebRTCManager {
  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private dataChannel: any = null;
  private roomId = '';

  async startLocalMedia(video = true, audio = true): Promise<MediaStream> {
    const stream = await mediaDevices.getUserMedia({
      audio,
      video: video
        ? {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 24 },
          }
        : false,
    });
    this.localStream = stream;
    return stream;
  }

  createPeerConnection(roomId: string, callbacks: WebRTCCallbacks): RTCPeerConnection {
    this.roomId = roomId;
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc = pc;

    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        pc.addTrack(track, this.localStream!);
      });
    }

    (pc as any).onicecandidate = (event: any) => {
      if (event?.candidate) {
        signallingClient.sendIceCandidate(this.roomId, event.candidate);
      }
    };

    (pc as any).ontrack = (event: any) => {
      const stream = event?.streams?.[0];
      if (stream) {
        callbacks.onRemoteStream(stream);
      }
    };

    (pc as any).onconnectionstatechange = () => {
      callbacks.onConnectionStateChange((pc as any).connectionState || 'unknown');
    };

    (pc as any).ondatachannel = (event: any) => {
      this.attachDataChannel(event.channel, callbacks);
    };

    return pc;
  }

  private attachDataChannel(channel: any, callbacks: WebRTCCallbacks) {
    this.dataChannel = channel;
    channel.onmessage = (evt: any) => {
      try {
        const parsed = JSON.parse(evt.data);
        callbacks.onDataChannelMessage?.(parsed);
      } catch {
        // Ignore malformed channel messages
      }
    };
  }

  async createOffer(callbacks: WebRTCCallbacks): Promise<void> {
    if (!this.pc) return;
    const channel = (this.pc as any).createDataChannel('signbridge-data');
    this.attachDataChannel(channel, callbacks);
    const offer = await this.pc.createOffer({});
    await this.pc.setLocalDescription(offer);
    signallingClient.sendOffer(this.roomId, offer);
  }

  async handleOffer(offer: any): Promise<void> {
    if (!this.pc) return;
    await this.pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    signallingClient.sendAnswer(this.roomId, answer);
  }

  async handleAnswer(answer: any): Promise<void> {
    if (!this.pc) return;
    await this.pc.setRemoteDescription(new RTCSessionDescription(answer));
  }

  async handleIceCandidate(candidate: any): Promise<void> {
    if (!this.pc || !candidate) return;
    await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
  }

  sendDataMessage(payload: Record<string, unknown>): boolean {
    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      this.dataChannel.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  toggleMic(enabled: boolean): void {
    this.localStream?.getAudioTracks().forEach(t => {
      t.enabled = enabled;
    });
  }

  toggleCamera(enabled: boolean): void {
    this.localStream?.getVideoTracks().forEach(t => {
      t.enabled = enabled;
    });
  }

  switchCamera(): void {
    this.localStream?.getVideoTracks().forEach((t: any) => {
      if (typeof t._switchCamera === 'function') {
        t._switchCamera();
      }
    });
  }

  cleanup(): void {
    try {
      this.dataChannel?.close();
    } catch {}
    this.dataChannel = null;
    try {
      this.pc?.close();
    } catch {}
    this.pc = null;
    try {
      this.localStream?.getTracks().forEach(t => t.stop());
    } catch {}
    this.localStream = null;
  }
}
