# CRDT Collaborative Text Editor

A full-stack real-time collaborative text editor built with a **custom character-based CRDT** (no Yjs, Automerge, or external CRDT libraries). Multiple users can edit the same document simultaneously with automatic conflict resolution.

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React, TailwindCSS, Monaco Editor, Zustand |
| Backend | Node.js, Express, WebSocket (`ws`) |
| CRDT | Custom fractional-position character CRDT |

## Quick Start

### Prerequisites

- Node.js 18+

### Install

```bash
npm run install:all
```

### Run

**Terminal 1 — Server:**
```bash
npm run dev:server
# → http://localhost:3001
```

**Terminal 2 — Client:**
```bash
npm run dev:client
# → http://localhost:5173
```

### Usage

1. Open `http://localhost:5173`
2. Enter your name and click **Create New Document**
3. Share the Room ID with collaborators
4. Open the same room in another browser tab/window
5. Type simultaneously — changes sync in real-time

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     FRONTEND (React)                     │
│  ┌──────────┐  ┌──────────┐  ┌───────────────────────┐  │
│  │  Monaco  │→ │  Zustand │→ │  DocumentCRDT (local) │  │
│  │  Editor  │  │  Store   │  │  + Vector Clocks      │  │
│  └──────────┘  └────┬─────┘  └───────────┬───────────┘  │
│                     │                     │              │
│              ┌──────▼─────────────────────▼──────┐      │
│              │       WebSocket Service            │      │
│              │  (connect, reconnect, op queue)    │      │
│              └──────────────┬─────────────────────┘      │
└─────────────────────────────┼───────────────────────────┘
                              │ ws://localhost:3001
┌─────────────────────────────▼───────────────────────────┐
│                   BACKEND (Node.js)                      │
│  ┌──────────────────┐  ┌──────────────────────────┐   │
│  │ WebSocket Server │→ │      Room Manager         │   │
│  │  (broadcast ops) │  │  rooms, users, CRDT state │   │
│  └──────────────────┘  └──────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

### Separation of Concerns

| Module | Responsibility |
|--------|---------------|
| `client/src/crdt/` | Pure CRDT logic — no networking |
| `client/src/services/websocket.js` | Connection, reconnect, message routing |
| `client/src/store/` | Application state (Zustand) |
| `server/crdt/` | Server-side CRDT (same algorithm) |
| `server/rooms/roomManager.js` | Room lifecycle, user presence |
| `server/websocket-server.js` | WebSocket protocol handler |

---

## CRDT Design

### Character Model

Every inserted character is an immutable node:

```js
{
  value: "H",
  id: { clientId: "user1", counter: 12 },
  position: [0, 4521],      // fractional index for ordering
  deleted: false             // tombstone flag
}
```

### Operations

**Insert** — adds a character after a reference point:
```js
{
  type: "insert",
  char: "A",
  afterId: "user1:11",       // ID of preceding character
  clientId: "u1",
  counter: 22,
  position: [0, 4522],
  timestamp: 1717000000000,
  vectorClock: { u1: 22, u2: 8 }
}
```

**Delete** — tombstones a character (does not remove it):
```js
{
  type: "delete",
  targetId: "user1:11",
  clientId: "u1",
  vectorClock: { u1: 23, u2: 8 }
}
```

### Convergence Rules

1. **Unique IDs** — `{clientId}:{counter}` guarantees no two chars share an ID
2. **Fractional positions** — concurrent inserts at the same spot get different position arrays, sorted lexicographically
3. **Tombstones** — deletes mark `deleted: true`; char stays in the structure for ordering
4. **Idempotent apply** — receiving the same operation twice is a no-op
5. **Immutable ops** — operations are append-only facts, never mutated

### CRDT Flow

```
User types "A" at index 5
        │
        ▼
Editor diff (oldText → newText)
        │
        ▼
CRDT.insertAtIndex(5, "A")
  → generates position between neighbors
  → creates insert operation
        │
        ├──► Apply locally (instant UI update)
        │
        └──► Send via WebSocket
                │
                ▼
         Server applies to room CRDT
                │
                ▼
         Broadcast to all other clients
                │
                ▼
         Remote clients apply operation
         (same result regardless of order)
```

### Vector Clocks

Each client maintains a vector clock tracking operation counts per participant:

```js
{ "abc123": 15, "def456": 8 }
```

Used for:
- **Causality tracking** — detect happened-before relationships
- **Missing op detection** — compare clocks to find gaps
- **Debug visibility** — shown in the debug panel and footer

---

## WebSocket Events

### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `join` | `{ roomId, name }` | Join or create a room |
| `operation` | `{ roomId, operation }` | Send CRDT insert/delete op |
| `cursor` | `{ roomId, cursor }` | Broadcast cursor position |
| `typing` | `{ roomId, isTyping }` | Typing indicator |
| `sync_request` | `{ roomId }` | Request full document snapshot |
| `leave` | `{ roomId }` | Leave the room |

### Server → Client

| Event | Payload | Description |
|-------|---------|-------------|
| `connected` | `{ clientId }` | WebSocket handshake complete |
| `joined` | `{ roomId, clientId, name, color, snapshot }` | Room join confirmed with full state |
| `operation` | `{ operation, text, vectorClock, from }` | Remote operation broadcast |
| `user_joined` | `{ user, users }` | New collaborator joined |
| `user_left` | `{ clientId, users }` | Collaborator disconnected |
| `cursor` | `{ clientId, cursor }` | Remote cursor update |
| `typing` | `{ clientId, isTyping, name }` | Remote typing indicator |
| `sync_response` | `{ snapshot }` | Full document state for re-sync |
| `error` | `{ message }` | Error notification |

### REST API

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/rooms` | Create a new room |
| `GET` | `/api/rooms/:roomId` | Get room snapshot |
| `GET` | `/api/rooms` | List all active rooms |

---

## Features

### Basic
- Create/join rooms by ID
- Real-time collaborative editing
- Automatic conflict resolution (CRDT)
- WebSocket reconnect with state sync
- Typing indicators
- Connection status indicator

### Intermediate
- Live cursor presence (Monaco decorations)
- Operation log (debug panel)
- Undo/redo support
- Vector clock visualization

### Advanced (partial)
- Offline operation queue (ops buffered while disconnected)
- Sync after reconnect (full snapshot + pending op replay)
- Debug panel (incoming ops, clocks, users, sync state)

---

## Project Structure

```
/client
  /src
    /components     # UI (Editor, Navbar, DebugPanel, etc.)
    /crdt           # Client CRDT engine + utils + undo/redo
    /hooks          # useWebSocket, useEditorSync
    /store          # Zustand state management
    /services       # WebSocket client service
    /pages          # HomePage, EditorPage

/server
  /rooms            # Room manager
  /crdt             # Server CRDT engine + utils
  websocket-server.js
  roomManager.js
```

---

## Testing Multi-User

1. Start both server and client
2. Create a document in Browser Tab A — copy the Room ID
3. Open `http://localhost:5173` in Tab B — join with the same Room ID
4. Type in both tabs simultaneously
5. Open the **Debug Panel** to watch operations and vector clocks
6. Disconnect network (DevTools → Network → Offline) in one tab, type, then reconnect — changes should sync

---

## License

MIT
