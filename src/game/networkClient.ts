import type {
  ClientToServerMessage,
  PlayerLoadout,
  ServerToClientMessage,
} from './protocol';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export class NetworkClient {
  private ws: WebSocket | null = null;
  private onMessage: (msg: ServerToClientMessage) => void;
  private onStatus: (status: ConnectionStatus) => void;
  private reconnectTimer: number | null = null;
  private manualClose = false;
  private lastJoin: { roomCode: string; isPrivate: boolean; name: string; loadout: PlayerLoadout } | null = null;

  constructor(onMessage: (msg: ServerToClientMessage) => void, onStatus: (status: ConnectionStatus) => void) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
  }

  public connectAndJoin(roomCode: string, isPrivate: boolean, name: string, loadout: PlayerLoadout) {
    this.lastJoin = { roomCode, isPrivate, name, loadout };
    this.manualClose = false;
    this.clearReconnect();
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'join_room', roomCode, isPrivate, name, loadout });
        return;
      }
      this.ws.close();
    }
    this.openSocket();
  }

  private reconnectAttempts = 0;

  private openSocket() {
    this.onStatus('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) {
        ws.close();
        return;
      }
      this.reconnectAttempts = 0;
      this.onStatus('connected');
      if (this.lastJoin) {
        this.send({
          type: 'join_room',
          roomCode: this.lastJoin.roomCode,
          isPrivate: this.lastJoin.isPrivate,
          name: this.lastJoin.name,
          loadout: this.lastJoin.loadout,
        });
      }
    };

    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      try {
        const parsed = JSON.parse(String(ev.data)) as ServerToClientMessage;
        this.onMessage(parsed);
      } catch {
        // ignore invalid packet
      }
    };

    ws.onerror = () => {
      if (this.ws !== ws) return;
      this.onStatus('error');
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.manualClose) {
        this.onStatus('disconnected');
        this.scheduleReconnect();
      }
    };
  }

  private scheduleReconnect() {
    this.clearReconnect();
    this.reconnectAttempts = Math.min(4, this.reconnectAttempts + 1);
    const delay = Math.min(4000, 1200 + this.reconnectAttempts * 600);
    this.reconnectTimer = window.setTimeout(() => {
      if (!this.manualClose && this.lastJoin) {
        this.openSocket();
      }
    }, delay);
  }

  private clearReconnect() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  public send(msg: ClientToServerMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public disconnect() {
    this.manualClose = true;
    this.clearReconnect();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.onStatus('disconnected');
  }
}
