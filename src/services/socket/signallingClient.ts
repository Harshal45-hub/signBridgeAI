import { io, Socket } from 'socket.io-client';

export interface JoinRoomAck {
  ok: boolean;
  roomId?: string;
  peers?: Array<{ socketId: string; userName: string }>;
  error?: string;
}

export class SignallingClient {
  private socket: Socket | null = null;

  connect(serverUrl: string): Socket {
    if (this.socket?.connected) {
      return this.socket;
    }
    this.socket = io(serverUrl, {
      transports: ['websocket'],
      reconnectionAttempts: 5,
      timeout: 8000,
    });
    return this.socket;
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  joinRoom(roomId: string, userName: string): Promise<JoinRoomAck> {
    return new Promise(resolve => {
      if (!this.socket) {
        resolve({ ok: false, error: 'Signalling socket not connected' });
        return;
      }
      this.socket.emit('join-room', { roomId, userName }, (ack: JoinRoomAck) => {
        resolve(ack || { ok: false, error: 'No acknowledgement from server' });
      });
    });
  }

  sendOffer(roomId: string, offer: unknown, to?: string): void {
    this.socket?.emit('sdp-offer', { roomId, offer, to });
  }

  sendAnswer(roomId: string, answer: unknown, to?: string): void {
    this.socket?.emit('sdp-answer', { roomId, answer, to });
  }

  sendIceCandidate(roomId: string, candidate: unknown, to?: string): void {
    this.socket?.emit('ice-candidate', { roomId, candidate, to });
  }

  sendSignText(roomId: string, text: string, utteranceId: string, confidence: number): void {
    this.socket?.emit('sign-text', { roomId, text, utteranceId, confidence });
  }

  sendSpeechCaption(roomId: string, text: string, isFinal: boolean): void {
    this.socket?.emit('speech-caption', { roomId, text, isFinal });
  }

  leaveRoom(): void {
    this.socket?.emit('leave-room');
  }

  disconnect(): void {
    this.leaveRoom();
    this.socket?.disconnect();
    this.socket = null;
  }
}

export const signallingClient = new SignallingClient();
