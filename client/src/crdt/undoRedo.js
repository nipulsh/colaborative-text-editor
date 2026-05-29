/**
 * Undo/redo stack built on top of CRDT inverse operations.
 * Each entry stores the forward ops and their inverses.
 */
export class UndoRedoManager {
  constructor() {
    this.undoStack = [];
    this.redoStack = [];
    this.maxSize = 100;
  }

  push(entry) {
    this.undoStack.push(entry);
    if (this.undoStack.length > this.maxSize) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  undo() {
    if (!this.canUndo()) return null;
    const entry = this.undoStack.pop();
    this.redoStack.push(entry);
    return entry.inverseOps;
  }

  redo() {
    if (!this.canRedo()) return null;
    const entry = this.redoStack.pop();
    this.undoStack.push(entry);
    return entry.forwardOps;
  }
}

/** Build inverse operations for undo support. */
export function buildInverseOps(forwardOps) {
  return forwardOps
    .slice()
    .reverse()
    .map((op) => {
      if (op.type === 'insert') {
        return {
          type: 'delete',
          targetId: `${op.clientId}:${op.counter}`,
          clientId: op.clientId,
          timestamp: Date.now(),
        };
      }
      if (op.type === 'delete') {
        // For delete undo we'd need the original char — simplified: skip
        return null;
      }
      return null;
    })
    .filter(Boolean);
}
