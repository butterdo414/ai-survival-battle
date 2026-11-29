// LOADLINE — materials and tools: what each build tool places, what it costs,
// how strong it is. Written fresh for this entry.

export const MATERIALS = {
  wood:   { name: 'Wood beam',  color: '#e8a94e', dark: '#a86f2a', cost: 10, breakAt: 0.22, kind: 'beam', key: '1', desc: 'Drag to place. Cost scales with length.' },
  steel:  { name: 'Steel beam', color: '#b9c7d6', dark: '#6d7d8f', cost: 26, breakAt: 0.10, kind: 'beam', key: '2', desc: 'Stiff and strong, snaps rather than bends.' },
  stone:  { name: 'Stone block', color: '#9a94a8', dark: '#5f5a6e', cost: 16, breakAt: 0, kind: 'block', key: '3', desc: 'Click to drop. Heavy, never breaks.' },
  plank:  { name: 'Wood plank', color: '#d9b06a', dark: '#8a6a35', cost: 12, breakAt: 0.30, kind: 'beam', key: '4', desc: 'A short flat beam. Drag to place.' },
  rope:   { name: 'Rope', color: '#efe3b0', dark: '#a89a5e', cost: 5, breakAt: 0.45, kind: 'rope', key: '5', desc: 'Holds only when pulled taut.' },
  spring: { name: 'Spring', color: '#7fd4e8', dark: '#3d8fa3', cost: 16, breakAt: 0.9, kind: 'spring', key: '6', desc: 'Bouncy link. Drag between two points.' },
  wheel:  { name: 'Wheel', color: '#8d99a8', dark: '#4c5866', cost: 20, breakAt: 0, kind: 'ball', key: '7', desc: 'Click to drop. Rolls freely.' },
  motor:  { name: 'Motor wheel', color: '#f5a623', dark: '#9c6408', cost: 42, breakAt: 0, kind: 'ball', key: '8', desc: 'Click to drop. Drives itself forward.' },
  ball:   { name: 'Iron ball', color: '#7c8794', dark: '#454f5a', cost: 15, breakAt: 0, kind: 'ball', key: '9', desc: 'Click to drop. Heavy wrecking ball.' },
  bomb:   { name: 'Explosive', color: '#e5484d', dark: '#8f1d20', cost: 30, breakAt: 0, kind: 'bomb', key: '0', desc: 'Click to plant. Blows up after a fuse.' },
  pin:    { name: 'Anchor pin', color: '#4ade80', dark: '#1d7a3d', cost: 0, breakAt: 0, kind: 'pin', key: 'Q', desc: 'Pins a point in place. Click a part.' },
  erase:  { name: 'Eraser', color: '#f87171', dark: '#991b1b', cost: 0, breakAt: 0, kind: 'erase', key: 'E', desc: 'Click a part to remove it.' },
  grab:   { name: 'Grab hand', color: '#34d399', dark: '#065f46', cost: 0, breakAt: 0, kind: 'grab', key: 'G', desc: 'Drag any part around while it runs.' },
};

export const TOOL_ORDER = ['wood', 'steel', 'stone', 'plank', 'rope', 'spring', 'wheel', 'motor', 'ball', 'bomb', 'pin', 'erase', 'grab'];

// Cost of a length-based part (beams, ropes, springs): base per 120px of length.
export function lengthCost(matKey, lengthPx) {
  const m = MATERIALS[matKey];
  if (!m) return 0;
  if (m.kind === 'beam' || m.kind === 'rope' || m.kind === 'spring') {
    return Math.max(2, Math.round((m.cost * Math.max(40, lengthPx)) / 120));
  }
  return m.cost;
}

// ---- part builders: each adds engine points/constraints and returns a part record ----
// Every part gets a unique id; the engine uses it to skip a part's own
// collision segments when testing its points.
let nextPartId = 1;
// A part record: { id, kind, mat, pts: [pointIdx...], cons: [conIdx...], cost, label, data }

export function buildBeamPart(engine, x1, y1, x2, y2, matKey, group) {
  const m = MATERIALS[matKey];
  const partId = nextPartId++;
  const a = engine.addPoint(x1, y1, { invMass: 1, r: 5, group, part: partId });
  const b = engine.addPoint(x2, y2, { invMass: 1, r: 5, group, part: partId });
  const c = engine.addConstraint(a, b, { kind: m.kind, breakAt: m.breakAt, mat: matKey, group });
  engine.addSegment(a, b, partId);
  return { id: partId, kind: matKey, mat: matKey, pts: [a, b], cons: [c], data: {}, group };
}

export function buildBlockPart(engine, cx, cy, w, h, matKey, group) {
  const m = MATERIALS[matKey];
  const partId = nextPartId++;
  const hw = w / 2;
  const hh = h / 2;
  const mass = (w * h) / 900;
  // 8 points: 4 corners + 4 edge midpoints, so boxes rest on each other
  // along whole edges instead of balancing on two corner dots.
  const idx = [
    engine.addPoint(cx - hw, cy - hh, { invMass: 1 / mass, r: 5, group, part: partId }),
    engine.addPoint(cx + hw, cy - hh, { invMass: 1 / mass, r: 5, group, part: partId }),
    engine.addPoint(cx + hw, cy + hh, { invMass: 1 / mass, r: 5, group, part: partId }),
    engine.addPoint(cx - hw, cy + hh, { invMass: 1 / mass, r: 5, group, part: partId }),
    engine.addPoint(cx, cy - hh, { invMass: 1 / mass, r: 5, group, part: partId }),
    engine.addPoint(cx + hw, cy, { invMass: 1 / mass, r: 5, group, part: partId }),
    engine.addPoint(cx, cy + hh, { invMass: 1 / mass, r: 5, group, part: partId }),
    engine.addPoint(cx - hw, cy, { invMass: 1 / mass, r: 5, group, part: partId }),
  ];
  // Collision segments: the 8 perimeter edges (first 8 of the edge list).
  const perim = [[0, 4], [4, 1], [1, 5], [5, 2], [2, 6], [6, 3], [3, 7], [7, 0]];
  for (const [i, j] of perim) engine.addSegment(idx[i], idx[j], partId);
  const cons = [];
  const edges = [
    [0, 4], [4, 1], [1, 5], [5, 2], [2, 6], [6, 3], [3, 7], [7, 0],
    [0, 2], [1, 3], [4, 6], [5, 7],
  ];
  for (const [i, j] of edges) {
    cons.push(engine.addConstraint(idx[i], idx[j], { kind: 'beam', breakAt: 0, mat: matKey, group, stiff: 1 }));
  }
  return { id: partId, kind: matKey, mat: matKey, pts: idx, cons, data: { w, h }, group };
}

export function buildBallPart(engine, cx, cy, r, matKey, group, extra) {
  const m = MATERIALS[matKey];
  const mass = (r * r) / 180;
  const isMotor = matKey === 'motor';
  const idx = engine.addPoint(cx, cy, {
    invMass: 1 / mass, r,
    motor: isMotor, motorPower: isMotor ? 1 : 0,
    group,
  });
  const part = { kind: matKey, mat: matKey, pts: [idx], cons: [], data: { r, ...(extra || {}) }, group };
  return part;
}

export function buildBombPart(engine, cx, cy, group) {
  const idx = engine.addPoint(cx, cy, { invMass: 1 / 0.6, r: 10, group });
  return { kind: 'bomb', mat: 'bomb', pts: [idx], cons: [], data: { fuse: 1.4, timer: 0, armed: false }, group };
}

export function buildEgg(engine, cx, cy, group) {
  const idx = engine.addPoint(cx, cy, { invMass: 1 / 0.5, r: 14, egg: true, group });
  return { kind: 'egg', mat: 'egg', pts: [idx], cons: [], data: { cracked: false }, group };
}

// Truck: chassis box + two motor wheels joined by struts. Returns part records.
// The chassis rides high (its bottom well above the ground) and each wheel
// is triangulated to the two chassis corners on its own side — no crossed
// struts, so the truck settles without a sideways bias and the body never
// drags on the ground.
export function buildTruck(engine, cx, cy, group) {
  const parts = [];
  // Chassis as a light box, riding high above the wheels.
  const body = buildBlockPart(engine, cx, cy - 34, 92, 26, 'wood', group);
  body.kind = 'truckBody';
  body.data.isTruck = true;
  parts.push(body);
  const wheelL = buildBallPart(engine, cx - 30, cy, 17, 'motor', group, { isTruckWheel: true });
  const wheelR = buildBallPart(engine, cx + 30, cy, 17, 'motor', group, { isTruckWheel: true });
  parts.push(wheelL, wheelR);
  // Struts: each wheel triangulated to the two chassis corners on its side.
  const struts = [];
  struts.push(engine.addConstraint(body.pts[0], wheelL.pts[0], { kind: 'beam', breakAt: 0, mat: 'steel', group }));
  struts.push(engine.addConstraint(body.pts[3], wheelL.pts[0], { kind: 'beam', breakAt: 0, mat: 'steel', group }));
  struts.push(engine.addConstraint(body.pts[1], wheelR.pts[0], { kind: 'beam', breakAt: 0, mat: 'steel', group }));
  struts.push(engine.addConstraint(body.pts[2], wheelR.pts[0], { kind: 'beam', breakAt: 0, mat: 'steel', group }));
  body.cons.push(...struts);
  return parts;
}
