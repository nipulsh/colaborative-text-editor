import {
  START_ID,
  makeCharId,
  comparePositions,
  generatePosition,
  cloneVectorClock,
  incrementClock,
  mergeVectorClocks,
} from './utils.js';

/**
 * Client-side CRDT document engine (mirrors server implementation).
 * Keeps networking and CRDT logic fully separated.
 */
export class DocumentCRDT {
  constructor(clientId) {
    this.clientId = clientId;
    this.counter = 0;
    this.vectorClock = { [clientId]: 0 };
    this.chars = new Map();
    this.order = [];
    this.operations = [];

    this.chars.set(START_ID, {
      value: '',
      id: { clientId: START_ID, counter: 0 },
      position: [0],
      deleted: false,
    });
    this.order = [START_ID];
  }

  nextCounter() {
    this.counter += 1;
    this.vectorClock = incrementClock(this.vectorClock, this.clientId);
    return this.counter;
  }

  updateVectorClock(clock) {
    this.vectorClock = mergeVectorClocks(this.vectorClock, clock);
  }

  getText() {
    return this.getVisibleChars().map((c) => c.value).join('');
  }

  getVisibleChars() {
    return this.getSortedNodes().filter((c) => !c.deleted && c.id.clientId !== START_ID);
  }

  getSortedNodes() {
    return [...this.chars.values()].sort((a, b) => comparePositions(a.position, b.position));
  }

  findAfterId(charId) {
    const visible = this.getVisibleChars();
    const idx = visible.findIndex((c) => makeCharId(c.id.clientId, c.id.counter) === charId);
    if (idx <= 0) return START_ID;
    const prev = visible[idx - 1];
    return makeCharId(prev.id.clientId, prev.id.counter);
  }

  insert(afterId, char, existingCounter = null) {
    const counter = existingCounter ?? this.nextCounter();
    const charId = makeCharId(this.clientId, counter);

    const sorted = this.getSortedNodes();
    let afterIdx = sorted.findIndex(
      (c) => makeCharId(c.id.clientId, c.id.counter) === afterId
    );
    if (afterIdx === -1) afterIdx = 0;

    const beforeNode = sorted[afterIdx];
    const afterNode = sorted[afterIdx + 1] ?? null;

    const position = generatePosition(
      beforeNode.position,
      afterNode?.position ?? [...beforeNode.position, Number.MAX_SAFE_INTEGER],
      this.hashSiteId()
    );

    const node = {
      value: char,
      id: { clientId: this.clientId, counter },
      position,
      deleted: false,
    };

    this.chars.set(charId, node);
    this.rebuildOrder();

    const op = {
      type: 'insert',
      char,
      afterId,
      clientId: this.clientId,
      counter,
      position,
      timestamp: Date.now(),
      vectorClock: cloneVectorClock(this.vectorClock),
    };

    this.operations.push(op);
    return op;
  }

  insertAtIndex(index, char) {
    const visible = this.getVisibleChars();
    const afterId =
      index === 0
        ? START_ID
        : makeCharId(
            visible[index - 1].id.clientId,
            visible[index - 1].id.counter
          );
    return this.insert(afterId, char);
  }

  delete(targetId) {
    const node = this.chars.get(targetId);
    if (!node || node.deleted) return null;

    node.deleted = true;
    this.vectorClock = incrementClock(this.vectorClock, this.clientId);

    const op = {
      type: 'delete',
      targetId,
      clientId: this.clientId,
      timestamp: Date.now(),
      vectorClock: cloneVectorClock(this.vectorClock),
    };

    this.operations.push(op);
    return op;
  }

  deleteAtIndex(index) {
    const visible = this.getVisibleChars();
    if (index < 0 || index >= visible.length) return null;
    const target = visible[index];
    return this.delete(makeCharId(target.id.clientId, target.id.counter));
  }

  applyOperation(op) {
    if (this.hasApplied(op)) return false;

    if (op.vectorClock) {
      this.updateVectorClock(op.vectorClock);
    }

    if (op.type === 'insert') {
      return this.applyInsert(op);
    }
    if (op.type === 'delete') {
      return this.applyDelete(op);
    }
    return false;
  }

  applyInsert(op) {
    const charId = makeCharId(op.clientId, op.counter);
    if (this.chars.has(charId)) return false;

    const node = {
      value: op.char,
      id: { clientId: op.clientId, counter: op.counter },
      position: op.position ?? this.inferPosition(op),
      deleted: false,
    };

    this.chars.set(charId, node);
    this.rebuildOrder();
    this.operations.push({ ...op });
    return true;
  }

  applyDelete(op) {
    const node = this.chars.get(op.targetId);
    if (!node || node.deleted) return false;
    node.deleted = true;
    this.operations.push({ ...op });
    return true;
  }

  inferPosition(op) {
    const sorted = this.getSortedNodes();
    let afterIdx = sorted.findIndex(
      (c) => makeCharId(c.id.clientId, c.id.counter) === op.afterId
    );
    if (afterIdx === -1) afterIdx = 0;
    const beforeNode = sorted[afterIdx];
    const afterNode = sorted[afterIdx + 1] ?? null;
    return generatePosition(
      beforeNode.position,
      afterNode?.position ?? [...beforeNode.position, Number.MAX_SAFE_INTEGER],
      this.hashClientId(op.clientId)
    );
  }

  hasApplied(op) {
    if (op.type === 'insert') {
      return this.chars.has(makeCharId(op.clientId, op.counter));
    }
    if (op.type === 'delete') {
      const node = this.chars.get(op.targetId);
      return node?.deleted === true;
    }
    return false;
  }

  rebuildOrder() {
    this.order = this.getSortedNodes().map((c) =>
      makeCharId(c.id.clientId, c.id.counter)
    );
  }

  hashSiteId() {
    return this.hashClientId(this.clientId);
  }

  hashClientId(clientId) {
    let hash = 0;
    for (let i = 0; i < clientId.length; i++) {
      hash = (hash * 31 + clientId.charCodeAt(i)) >>> 0;
    }
    return (hash % 9999) + 1;
  }

  /** Compute text diff between old and new plain text → CRDT ops. */
  diffAndApply(oldText, newText) {
    const ops = [];
    let i = 0;
    let j = 0;

    while (i < oldText.length && j < newText.length && oldText[i] === newText[j]) {
      i++;
      j++;
    }

    const oldRest = oldText.slice(i);
    const newRest = newText.slice(j);

    // Delete diverged suffix of old text
    for (let k = oldRest.length - 1; k >= 0; k--) {
      const op = this.deleteAtIndex(i + k);
      if (op) ops.push(op);
    }

    // Insert new characters
    for (let k = 0; k < newRest.length; k++) {
      const op = this.insertAtIndex(i + k, newRest[k]);
      ops.push(op);
    }

    return ops;
  }

  serialize() {
    return {
      chars: Object.fromEntries(this.chars),
      order: this.order,
      operations: this.operations,
      vectorClock: cloneVectorClock(this.vectorClock),
    };
  }

  static deserialize(data, clientId) {
    const doc = new DocumentCRDT(clientId);
    doc.chars = new Map(Object.entries(data.chars));
    doc.order = data.order;
    doc.operations = data.operations ?? [];
    doc.vectorClock = data.vectorClock ?? {};

    // Restore counter from max local ops
    let maxCounter = 0;
    for (const op of doc.operations) {
      if (op.clientId === clientId && op.counter > maxCounter) {
        maxCounter = op.counter;
      }
    }
    doc.counter = maxCounter;
    return doc;
  }

  indexToCharId(index) {
    const visible = this.getVisibleChars();
    if (index <= 0) return START_ID;
    if (index >= visible.length) {
      const last = visible[visible.length - 1];
      return last ? makeCharId(last.id.clientId, last.id.counter) : START_ID;
    }
    const c = visible[index - 1];
    return makeCharId(c.id.clientId, c.id.counter);
  }

  charIdToIndex(charId) {
    if (charId === START_ID) return 0;
    const visible = this.getVisibleChars();
    const idx = visible.findIndex(
      (c) => makeCharId(c.id.clientId, c.id.counter) === charId
    );
    return idx === -1 ? 0 : idx + 1;
  }
}
