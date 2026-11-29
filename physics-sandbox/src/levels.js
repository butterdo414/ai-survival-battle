// LOADLINE — scenery and preset scenes: ground, water, labels, and the three
// sandbox scenes. Written fresh for this entry.

import { buildBlockPart, buildBallPart, buildBeamPart, buildTruck, buildEgg } from './materials.js';

export const GROUND_Y = 620;
export const WORLD = { left: -1400, right: 2600, top: -300, bottom: 900 };

// A scenery label drawn in the world: {x, y, text}.
export function flatGround(engine) {
  engine.addGround(WORLD.left, GROUND_Y, WORLD.right, GROUND_Y);
  return [{ x: 640, y: GROUND_Y + 46, text: 'HARBOUR YARD' }];
}

// Gap with water between two banks, for the bridge challenge.
export function gapGround(engine, gapLeft, gapRight) {
  engine.addGround(WORLD.left, GROUND_Y, gapLeft, GROUND_Y);
  engine.addGround(gapRight, GROUND_Y, WORLD.right, GROUND_Y);
  engine.setWater(gapLeft, GROUND_Y, gapRight - gapLeft, 260);
  return [
    { x: gapLeft - 180, y: GROUND_Y - 40, text: 'NEAR BANK' },
    { x: gapRight + 30, y: GROUND_Y - 40, text: 'FAR BANK · CLINIC' },
  ];
}

export function towerYard(engine, addPart) {
  const labels = flatGround(engine);
  labels.push({ x: 640, y: 300, text: 'TOWER YARD' });
  // A pyramid of blocks: each upper block rests on two below it, so the
  // stack stands on its own until the player knocks it over.
  const rows = [
    { y: GROUND_Y - 24, xs: [520, 580, 640, 700], w: 56 },
    { y: GROUND_Y - 72, xs: [550, 610, 670], w: 56 },
    { y: GROUND_Y - 120, xs: [580, 640], w: 56 },
    { y: GROUND_Y - 168, xs: [610], w: 56 },
  ];
  rows.forEach((row, ri) => {
    for (const cx of row.xs) {
      addPart(buildBlockPart(engine, cx, row.y, row.w, 38, ri % 2 === 0 ? 'stone' : 'wood', 1));
    }
  });
  return labels;
}

export function dominoRun(engine, addPart) {
  const labels = flatGround(engine);
  labels.push({ x: 640, y: 300, text: 'DOMINO RUN' });
  for (let i = 0; i < 12; i++) {
    const x = 300 + i * 62;
    addPart(buildBlockPart(engine, x, GROUND_Y - 35, 22, 60, 'plank', 1));
  }
  // Starter ball at the top of a little ramp.
  addPart(buildBallPart(engine, 200, GROUND_Y - 130, 18, 'ball', 1));
  addPart(buildBeamPart(engine, 150, GROUND_Y - 5, 260, GROUND_Y - 110, 'wood', 1));
  return labels;
}

export function pendulumScene(engine, addPart) {
  const labels = flatGround(engine);
  labels.push({ x: 640, y: 300, text: 'PENDULUM' });
  // High anchor with a rope chain down to a heavy ball.
  const ax = 640;
  const ay = 140;
  const anchor = engine.addPoint(ax, ay, { pinned: true, r: 6, group: 1 });
  let prev = anchor;
  const N = 9;
  for (let i = 1; i <= N; i++) {
    const p = engine.addPoint(ax + i * 2, ay + i * 34, { invMass: 1 / 0.4, r: 4, group: 1 });
    engine.addConstraint(prev, p, { kind: 'rope', breakAt: 0.6, mat: 'rope', group: 1 });
    prev = p;
  }
  const ball = buildBallPart(engine, ax + 20, ay + N * 34 + 20, 26, 'ball', 1);
  engine.addConstraint(prev, ball.pts[0], { kind: 'rope', breakAt: 0.6, mat: 'rope', group: 1 });
  addPart(ball);
  // A stack of blocks for the pendulum to knock over.
  for (let i = 0; i < 3; i++) {
    addPart(buildBlockPart(engine, 880 + i * 52, GROUND_Y - 26, 48, 42, 'wood', 1));
  }
  return labels;
}

// ---- challenge setups. Each returns { labels, parts, truck?, egg?, tower? } ----

export const CHALLENGES = [
  {
    id: 'bridge', name: 'Bridge the Gap', short: 'Bridge',
    goal: 'Build a bridge across the water so the supply truck can reach the far bank clinic.',
    budget: 120, hint: 'Triangles are strong. Anchor beams to both banks.',
  },
  {
    id: 'demolish', name: 'Demolition: Three Bombs', short: 'Demolition',
    goal: 'Topple the condemned tower with exactly 3 bombs. 8 of 12 blocks must hit the ground.',
    budget: 90, hint: 'Blast the base, not the top.',
  },
  {
    id: 'egg', name: 'Protect the Egg', short: 'Egg',
    goal: 'Build a shelter over the last egg of the season. A wrecking ball drops — keep the egg whole.',
    budget: 100, hint: 'A roof of planks over two stone feet works.',
  },
  {
    id: 'tower', name: 'Lighthouse Tower', short: 'Tower',
    goal: 'Stack a tower that reaches the height line and holds for 3 seconds.',
    budget: 140, hint: 'Wide base, light top. Pin the corners.',
  },
];

export function setupChallenge(engine, addPart, id) {
  if (id === 'bridge') {
    const labels = gapGround(engine, 350, 650);
    labels.push({ x: 500, y: 300, text: 'BRIDGE THE GAP' });
    const truckParts = buildTruck(engine, 170, GROUND_Y - 14, 2);
    for (const p of truckParts) addPart(p);
    return { labels, truck: truckParts, budget: 120 };
  }
  if (id === 'demolish') {
    const labels = flatGround(engine);
    labels.push({ x: 640, y: 300, text: 'CONDEMNED TOWER' });
    const tower = [];
    for (let row = 0; row < 4; row++) {
      const y = GROUND_Y - 25 - row * 50;
      for (let col = 0; col < 3; col++) {
        const cx = 560 + col * 56;
        const part = buildBlockPart(engine, cx, y, 52, 40, row % 2 ? 'wood' : 'stone', 2);
        part.data.homeX = cx;
        part.data.homeY = y;
        addPart(part);
        tower.push(part);
      }
    }
    return { labels, tower, budget: 90 };
  }
  if (id === 'egg') {
    const labels = flatGround(engine);
    labels.push({ x: 640, y: 300, text: 'LAST EGG OF THE SEASON' });
    const egg = buildEgg(engine, 640, GROUND_Y - 14, 2);
    addPart(egg);
    // Two stone feet to hint the shelter shape.
    addPart(buildBlockPart(engine, 560, GROUND_Y - 35, 40, 60, 'stone', 2));
    addPart(buildBlockPart(engine, 720, GROUND_Y - 35, 40, 60, 'stone', 2));
    return { labels, egg, budget: 100 };
  }
  // tower
  const labels = flatGround(engine);
  labels.push({ x: 640, y: 300, text: 'LIGHTHOUSE TOWER' });
  labels.push({ x: 640, y: 196, text: '— HEIGHT LINE —', line: true });
  return { labels, heightLine: 200, budget: 140 };
}
