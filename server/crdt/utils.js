/**
 * Shared CRDT utilities used by server and client.
 */

/** Sentinel ID for the virtual start-of-document character. */
export const START_ID = '__START__';

/** Build a globally unique character identifier. */
export function makeCharId(clientId, counter) {
  return `${clientId}:${counter}`;
}

/** Parse a char ID back into { clientId, counter }. */
export function parseCharId(charId) {
  if (charId === START_ID) return { clientId: START_ID, counter: 0 };
  const sep = charId.lastIndexOf(':');
  return {
    clientId: charId.slice(0, sep),
    counter: parseInt(charId.slice(sep + 1), 10),
  };
}

/** Compare two fractional position arrays lexicographically. */
export function comparePositions(a, b) {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av < bv) return -1;
    if (av > bv) return 1;
  }
  return 0;
}

/**
 * Generate a position between two existing positions.
 * Uses midpoint splitting for concurrent insert resolution.
 */
export function generatePosition(beforePos, afterPos, siteId) {
  const pos = [...beforePos];
  let i = 0;

  while (i < beforePos.length && i < afterPos.length && beforePos[i] === afterPos[i]) {
    i++;
  }

  if (i < beforePos.length) {
    pos[i] = beforePos[i] + 1;
    pos.length = i + 1;
    return pos;
  }

  if (i < afterPos.length) {
    const mid = Math.floor(((beforePos[i] ?? 0) + afterPos[i]) / 2) || siteId;
    if (mid === (beforePos[i] ?? 0)) {
      pos.push(siteId);
    } else {
      pos[i] = mid;
      pos.length = i + 1;
    }
    return pos;
  }

  pos.push(siteId);
  return pos;
}

/** Deep clone a vector clock object. */
export function cloneVectorClock(clock) {
  return { ...clock };
}

/** Merge two vector clocks (element-wise max). */
export function mergeVectorClocks(a, b) {
  const merged = { ...a };
  for (const [clientId, count] of Object.entries(b)) {
    merged[clientId] = Math.max(merged[clientId] ?? 0, count);
  }
  return merged;
}

/** Increment a client's counter in the vector clock. */
export function incrementClock(clock, clientId) {
  return { ...clock, [clientId]: (clock[clientId] ?? 0) + 1 };
}

/** Check if clock `a` happened-before clock `b`. */
export function happenedBefore(a, b) {
  let strictlyLess = false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    const av = a[key] ?? 0;
    const bv = b[key] ?? 0;
    if (av > bv) return false;
    if (av < bv) strictlyLess = true;
  }
  return strictlyLess;
}

/** Check if two clocks are concurrent (neither happened-before the other). */
export function areConcurrent(a, b) {
  return !happenedBefore(a, b) && !happenedBefore(b, a) && JSON.stringify(a) !== JSON.stringify(b);
}
