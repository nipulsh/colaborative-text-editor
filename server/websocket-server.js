import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { roomManager } from './rooms/roomManager.js';

const PORT = process.env.PORT || 3001;

const app = express();
app.use(cors());
app.use(express.json());

/** REST endpoints for room management */
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

app.post('/api/rooms', (_req, res) => {
  const room = roomManager.createRoom();
  res.json({ roomId: room.roomId });
});

app.get('/api/rooms/:roomId', (req, res) => {
  const snapshot = roomManager.getSnapshot(req.params.roomId);
  if (!snapshot) {
    return res.status(404).json({ error: 'Room not found' });
  }
  res.json(snapshot);
});

app.get('/api/rooms', (_req, res) => {
  res.json(roomManager.listRooms());
});

const server = createServer(app);
const wss = new WebSocketServer({ server });

/** Track ws -> client metadata */
const clients = new Map();

const USER_COLORS = [
  '#a78bfa', '#60a5fa', '#34d399', '#f472b6',
  '#fbbf24', '#fb923c', '#38bdf8', '#c084fc',
];

function pickColor(index) {
  return USER_COLORS[index % USER_COLORS.length];
}

function send(ws, type, payload) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify({ type, ...payload }));
  }
}

function broadcast(roomId, type, payload, excludeClientId = null) {
  for (const [ws, meta] of clients.entries()) {
    if (meta.roomId === roomId && meta.clientId !== excludeClientId) {
      send(ws, type, payload);
    }
  }
}

function broadcastAll(roomId, type, payload) {
  for (const [ws, meta] of clients.entries()) {
    if (meta.roomId === roomId) {
      send(ws, type, payload);
    }
  }
}

wss.on('connection', (ws) => {
  const clientId = uuidv4().slice(0, 8);
  clients.set(ws, { clientId, roomId: null, name: null });

  send(ws, 'connected', { clientId, message: 'WebSocket connected' });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      send(ws, 'error', { message: 'Invalid JSON' });
      return;
    }

    const meta = clients.get(ws);
    if (!meta) return;

    switch (msg.type) {
      case 'join': {
        const { roomId, name } = msg;
        const displayName = name?.trim() || `User-${clientId.slice(0, 4)}`;
        const color = pickColor(Math.floor(Math.random() * USER_COLORS.length));

        const room = roomManager.joinRoom(roomId, {
          clientId,
          name: displayName,
          color,
        });

        meta.roomId = room.roomId;
        meta.name = displayName;

        const snapshot = roomManager.getSnapshot(room.roomId);

        send(ws, 'joined', {
          roomId: room.roomId,
          clientId,
          name: displayName,
          color,
          snapshot,
        });

        broadcast(room.roomId, 'user_joined', {
          user: { clientId, name: displayName, color },
          users: snapshot.users,
        }, clientId);

        break;
      }

      case 'operation': {
        const { roomId, operation } = msg;
        if (!roomId || !operation) {
          send(ws, 'error', { message: 'Missing roomId or operation' });
          return;
        }

        const result = roomManager.applyOperation(roomId, operation);
        if (!result) {
          send(ws, 'error', { message: 'Room not found' });
          return;
        }

        broadcast(roomId, 'operation', {
          operation,
          text: result.text,
          vectorClock: result.room.documentState.vectorClock,
          from: meta.clientId,
        });

        break;
      }

      case 'sync_request': {
        const { roomId } = msg;
        const snapshot = roomManager.getSnapshot(roomId);
        if (!snapshot) {
          send(ws, 'error', { message: 'Room not found' });
          return;
        }
        send(ws, 'sync_response', { snapshot });
        break;
      }

      case 'cursor': {
        const { roomId, cursor } = msg;
        roomManager.updateUserPresence(roomId, clientId, { cursor });
        broadcast(roomId, 'cursor', { clientId, cursor }, clientId);
        break;
      }

      case 'typing': {
        const { roomId, isTyping } = msg;
        roomManager.updateUserPresence(roomId, clientId, { isTyping });
        broadcast(roomId, 'typing', { clientId, isTyping, name: meta.name }, clientId);
        break;
      }

      case 'leave': {
        const { roomId } = msg;
        if (roomId) {
          roomManager.leaveRoom(roomId, clientId);
          broadcast(roomId, 'user_left', { clientId, users: roomManager.getSnapshot(roomId)?.users ?? [] });
        }
        meta.roomId = null;
        break;
      }

      default:
        send(ws, 'error', { message: `Unknown message type: ${msg.type}` });
    }
  });

  ws.on('close', () => {
    const meta = clients.get(ws);
    if (meta?.roomId) {
      roomManager.leaveRoom(meta.roomId, meta.clientId);
      broadcast(meta.roomId, 'user_left', {
        clientId: meta.clientId,
        users: roomManager.getSnapshot(meta.roomId)?.users ?? [],
      });
    }
    clients.delete(ws);
  });
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`WebSocket available on ws://localhost:${PORT}`);
});

export { app, server, wss };
