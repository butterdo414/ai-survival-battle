// LOADLINE — small shared helpers (vectors, numbers, ids).
// Written fresh for this entry; no code copied from any earlier build.

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

export function dist2(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

export function angleOf(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

let nextId = 1;
export function newId() {
  return nextId++;
}

export function fmtMoney(n) {
  return '$' + Math.round(n);
}

export function fmtTime(s) {
  return s.toFixed(1) + 's';
}

// Closest point on segment (x1,y1)-(x2,y2) to (px,py); returns {x, y, t, d}.
export function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = 0;
  if (len2 > 0) t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
  const x = x1 + dx * t;
  const y = y1 + dy * t;
  return { x, y, t, d: dist(px, py, x, y) };
}

export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
