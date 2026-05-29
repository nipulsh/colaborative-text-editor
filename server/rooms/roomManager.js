import { v4 as uuidv4 } from 'uuid';
import { DocumentCRDT } from '../crdt/DocumentCRDT.js';

/**
 * Manages collaborative document rooms.
 * Each room holds CRDT state, connected users, and operation history.
 */
class RoomManager {
  constructor() {
    /** @type {Map<string, Room>} */
    this.rooms = new Map();
  }

  createRoom() {
    const roomId = uuidv4().slice(0, 8);
    const room = {
      roomId,
      documentState: new DocumentCRDT('server'),
      operations: [],
      users: new Map(),
      createdAt: Date.now(),
    };
    this.rooms.set(roomId, room);
    return room;
  }

  getRoom(roomId) {
    return this.rooms.get(roomId) ?? null;
  }

  getOrCreateRoom(roomId) {
    if (roomId && this.rooms.has(roomId)) {
      return this.rooms.get(roomId);
    }
    return this.createRoom();
  }

  joinRoom(roomId, user) {
    let room = this.getRoom(roomId);
    if (!room && roomId) {
      room = {
        roomId,
        documentState: new DocumentCRDT('server'),
        operations: [],
        users: new Map(),
        createdAt: Date.now(),
      };
      this.rooms.set(roomId, room);
    }
    if (!room) {
      room = this.createRoom();
    }

    room.users.set(user.clientId, {
      clientId: user.clientId,
      name: user.name,
      color: user.color,
      cursor: { line: 0, column: 0 },
      isTyping: false,
      joinedAt: Date.now(),
    });

    return room;
  }

  leaveRoom(roomId, clientId) {
    const room = this.getRoom(roomId);
    if (!room) return null;
    room.users.delete(clientId);
    if (room.users.size === 0) {
      // Keep room alive for reconnection; optional cleanup after TTL
    }
    return room;
  }

  applyOperation(roomId, op) {
    const room = this.getRoom(roomId);
    if (!room) return null;

    const applied = room.documentState.applyOperation(op);
    if (applied) {
      room.operations.push(op);
    }
    return { applied, text: room.documentState.getText(), room };
  }

  getSnapshot(roomId) {
    const room = this.getRoom(roomId);
    if (!room) return null;
    return {
      roomId: room.roomId,
      documentState: room.documentState.serialize(),
      operations: room.operations,
      users: [...room.users.values()],
      text: room.documentState.getText(),
      vectorClock: room.documentState.vectorClock,
    };
  }

  updateUserPresence(roomId, clientId, updates) {
    const room = this.getRoom(roomId);
    if (!room) return null;
    const user = room.users.get(clientId);
    if (!user) return null;
    Object.assign(user, updates);
    return user;
  }

  listRooms() {
    return [...this.rooms.values()].map((r) => ({
      roomId: r.roomId,
      userCount: r.users.size,
      createdAt: r.createdAt,
    }));
  }
}

export const roomManager = new RoomManager();
