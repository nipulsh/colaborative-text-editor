const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3001';
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

/**
 * WebSocket client with automatic reconnection and offline op queue.
 */
export class WebSocketService {
  constructor() {
    this.ws = null;
    this.listeners = new Map();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 20;
    this.reconnectDelay = 1000;
    this.pendingQueue = [];
    this.intentionalClose = false;
    this.roomId = null;
  }

  connect() {
    this.intentionalClose = false;

    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(WS_URL);
      } catch (err) {
        reject(err);
        return;
      }

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.emit('connection', { status: 'connected' });
        this.flushQueue();
        resolve();
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.emit(msg.type, msg);
          this.emit('message', msg);
        } catch {
          this.emit('error', { message: 'Failed to parse message' });
        }
      };

      this.ws.onclose = () => {
        this.emit('connection', { status: 'disconnected' });
        if (!this.intentionalClose) {
          this.scheduleReconnect();
        }
      };

      this.ws.onerror = () => {
        this.emit('connection', { status: 'error' });
      };
    });
  }

  scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.emit('connection', { status: 'failed' });
      return;
    }

    const delay = Math.min(
      this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts),
      30000
    );
    this.reconnectAttempts += 1;

    this.emit('connection', {
      status: 'reconnecting',
      attempt: this.reconnectAttempts,
      delay,
    });

    setTimeout(async () => {
      try {
        await this.connect();
        if (this.roomId) {
          this.emit('reconnected', { roomId: this.roomId });
        }
      } catch {
        this.scheduleReconnect();
      }
    }, delay);
  }

  send(type, payload = {}) {
    const msg = JSON.stringify({ type, ...payload });
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(msg);
    } else {
      this.pendingQueue.push(msg);
    }
  }

  flushQueue() {
    while (this.pendingQueue.length > 0 && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(this.pendingQueue.shift());
    }
  }

  join(roomId, name) {
    this.roomId = roomId;
    this.send('join', { roomId, name });
  }

  sendOperation(roomId, operation) {
    this.send('operation', { roomId, operation });
  }

  sendCursor(roomId, cursor) {
    this.send('cursor', { roomId, cursor });
  }

  sendTyping(roomId, isTyping) {
    this.send('typing', { roomId, isTyping });
  }

  requestSync(roomId) {
    this.send('sync_request', { roomId });
  }

  leave(roomId) {
    this.send('leave', { roomId });
    this.roomId = null;
  }

  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(handler);
    return () => this.off(event, handler);
  }

  off(event, handler) {
    this.listeners.get(event)?.delete(handler);
  }

  emit(event, data) {
    this.listeners.get(event)?.forEach((handler) => handler(data));
  }

  disconnect() {
    this.intentionalClose = true;
    this.ws?.close();
    this.ws = null;
  }

  isConnected() {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

export async function createRoom() {
  const res = await fetch(`${API_URL}/api/rooms`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to create room');
  const data = await res.json();
  return data.roomId;
}

export async function getRoomSnapshot(roomId) {
  const res = await fetch(`${API_URL}/api/rooms/${roomId}`);
  if (!res.ok) return null;
  return res.json();
}

export const wsService = new WebSocketService();
