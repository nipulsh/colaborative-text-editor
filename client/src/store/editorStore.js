import { create } from 'zustand';
import { DocumentCRDT } from '../crdt/DocumentCRDT.js';
import { UndoRedoManager, buildInverseOps } from '../crdt/undoRedo.js';

const MAX_DEBUG_OPS = 50;

export const useEditorStore = create((set, get) => ({
  // Connection
  connectionStatus: 'disconnected',
  reconnectAttempt: 0,

  // Room / user
  roomId: null,
  clientId: null,
  userName: '',
  userColor: '#a78bfa',

  // Document
  crdt: null,
  text: '',
  vectorClock: {},
  isApplyingRemote: false,

  // Collaborators
  users: [],
  remoteCursors: {},
  typingUsers: [],

  // Debug
  incomingOps: [],
  pendingOps: [],
  syncState: 'idle',
  operationLog: [],

  // Undo/redo
  undoManager: new UndoRedoManager(),

  initCrdt: (clientId) => {
    set({
      crdt: new DocumentCRDT(clientId),
      clientId,
      vectorClock: { [clientId]: 0 },
    });
  },

  setConnectionStatus: (status, attempt = 0) => {
    set({ connectionStatus: status, reconnectAttempt: attempt });
  },

  setRoom: ({ roomId, clientId, name, color, snapshot }) => {
    const crdt = DocumentCRDT.deserialize(snapshot.documentState, clientId);
    set({
      roomId,
      clientId,
      userName: name,
      userColor: color,
      crdt,
      text: snapshot.text ?? crdt.getText(),
      vectorClock: snapshot.vectorClock ?? crdt.vectorClock,
      users: snapshot.users ?? [],
      syncState: 'synced',
    });
  },

  setText: (text) => set({ text }),

  applyLocalEdit: (newText) => {
    const { crdt, text: oldText, roomId } = get();
    if (!crdt || newText === oldText) return [];

    const ops = crdt.diffAndApply(oldText, newText);
    set({
      text: crdt.getText(),
      vectorClock: { ...crdt.vectorClock },
      operationLog: [...get().operationLog, ...ops].slice(-100),
    });

    return ops;
  },

  applyRemoteOperation: (operation, remoteText) => {
    const { crdt } = get();
    if (!crdt) return;

    set({ isApplyingRemote: true });

    crdt.applyOperation(operation);
    const text = remoteText ?? crdt.getText();

    set({
      text,
      vectorClock: { ...crdt.vectorClock },
      isApplyingRemote: false,
      incomingOps: [operation, ...get().incomingOps].slice(0, MAX_DEBUG_OPS),
      operationLog: [...get().operationLog, operation].slice(-100),
    });
  },

  setUsers: (users) => set({ users }),

  setRemoteCursor: (clientId, cursor) => {
    set({
      remoteCursors: { ...get().remoteCursors, [clientId]: cursor },
    });
  },

  setTyping: (clientId, isTyping, name) => {
    const { typingUsers } = get();
    const filtered = typingUsers.filter((u) => u.clientId !== clientId);
    if (isTyping) {
      set({ typingUsers: [...filtered, { clientId, name }] });
    } else {
      set({ typingUsers: filtered });
    }
  },

  addPendingOp: (op) => {
    set({ pendingOps: [...get().pendingOps, op] });
  },

  clearPendingOps: () => set({ pendingOps: [] }),

  setSyncState: (syncState) => set({ syncState }),

  pushUndo: (forwardOps) => {
    const { undoManager } = get();
    undoManager.push({
      forwardOps,
      inverseOps: buildInverseOps(forwardOps),
    });
  },

  undo: () => {
    const { undoManager, crdt } = get();
    const inverseOps = undoManager.undo();
    if (!inverseOps || !crdt) return [];
    inverseOps.forEach((op) => crdt.applyOperation(op));
    set({ text: crdt.getText(), vectorClock: { ...crdt.vectorClock } });
    return inverseOps;
  },

  redo: () => {
    const { undoManager, crdt } = get();
    const forwardOps = undoManager.redo();
    if (!forwardOps || !crdt) return [];
    forwardOps.forEach((op) => crdt.applyOperation(op));
    set({ text: crdt.getText(), vectorClock: { ...crdt.vectorClock } });
    return forwardOps;
  },

  reset: () => {
    set({
      roomId: null,
      clientId: null,
      crdt: null,
      text: '',
      users: [],
      remoteCursors: {},
      typingUsers: [],
      incomingOps: [],
      pendingOps: [],
      syncState: 'idle',
      operationLog: [],
      undoManager: new UndoRedoManager(),
    });
  },
}));
