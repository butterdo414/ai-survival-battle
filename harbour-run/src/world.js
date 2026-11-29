// Harbour Run — the world: Victoria Harbour at dusk, Hong Kong.
// All units are metres. Heading 0 faces north (+z); east is +x; up is +y.
// The world is built once from the fixed seed, so every load is identical.
import { SEED, RUNWAY, COURSE } from './config.js';
import { mulberry32, range, clamp } from './random.js';

const rng = mulberry32(SEED);

// --- North-shore skyline: 16 towers, z 5000..5400, x -1700..1700 ---
export const BUILDINGS = [];
for (let i = 0; i < 16; i++) {
  const x = -1700 + (i * 3400) / 15 + range(rng, -70, 70);
  const z = 5000 + range(rng, 0, 400);
  const w = range(rng, 70, 170);
  const d = range(rng, 70, 130);
  const h = range(rng, 70, 260);
  BUILDINGS.push({ x, z, w, d, h, lit: 0.5 + rng() * 0.5 });
}

// Landmark towers on the skyline band.
export const NEEDLE_TOWER = { x: -350, z: 5200, w: 64, d: 64, h: 320, taper: true };
export const CROWN_TOWER = { x: 600, z: 5200, w: 110, d: 90, h: 200, crown: true };

// --- Islands in the harbour ---
export const ISLANDS = [
  { x: 1500, z: 2600, r: 500, h: 90 }, // east island, a green hill
  { x: -1400, z: 1800, r: 300, h: 50 }, // west islet
];

// --- Clouds, high over the harbour ---
export const CLOUDS = [];
for (let i = 0; i < 26; i++) {
  CLOUDS.push({
    x: range(rng, -2600, 2600),
    y: range(rng, 250, 420),
    z: range(rng, 400, 7800),
    s: range(rng, 130, 330),
    a: range(rng, 0.35, 0.75),
  });
}

// --- Slalom rings over the water, z 800..4200 ---
export const RINGS = [];
for (let i = 0; i < COURSE.ringCount; i++) {
  RINGS.push({
    x: 400 * Math.sin(i * 0.9 + 0.35),
    y: 130 + 50 * Math.sin(i * 1.35 + 0.6),
    z: 800 + (i * 3400) / (COURSE.ringCount - 1),
    r: COURSE.ringRadius,
  });
}

// Ridge profile across x, 0..1, used by the terrain and the silhouette.
export function ridgeProfile(x) {
  const a = 0.55 + 0.45 * Math.sin(x * 0.0016 + 1.7);
  const b = 0.5 + 0.5 * Math.sin(x * 0.0007 + 0.4);
  return clamp(a * 0.6 + b * 0.4, 0, 1);
}

// Height of the ground or water at (x, z). Water is 0, the runway is 2.
export function terrainHeight(x, z) {
  // Runway strip.
  if (Math.abs(x - RUNWAY.x) < RUNWAY.width / 2 && z >= -600 && z <= 300) {
    return RUNWAY.surface;
  }
  let h = 0;
  // Island hills (gaussian mounds).
  for (const isl of ISLANDS) {
    const dx = x - isl.x;
    const dz = z - isl.z;
    const d2 = (dx * dx + dz * dz) / (isl.r * isl.r);
    if (d2 < 4) h = Math.max(h, isl.h * Math.exp(-d2 * 1.6));
  }
  // Northern ridge, z 6200..7000, peaks up to 320 m.
  if (z > 6000) {
    const t = clamp((z - 6000) / 1000, 0, 1);
    h = Math.max(h, 320 * t * t * (0.3 + 0.7 * ridgeProfile(x)));
  }
  return h;
}

// Height of a building at (x, z), or 0 when there is none.
export function buildingAt(x, z) {
  let h = 0;
  for (const b of BUILDINGS) {
    if (Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) {
      h = Math.max(h, b.h);
    }
  }
  if (Math.abs(x - NEEDLE_TOWER.x) < NEEDLE_TOWER.w / 2 && Math.abs(z - NEEDLE_TOWER.z) < NEEDLE_TOWER.d / 2) {
    h = Math.max(h, NEEDLE_TOWER.h);
  }
  if (Math.abs(x - CROWN_TOWER.x) < CROWN_TOWER.w / 2 && Math.abs(z - CROWN_TOWER.z) < CROWN_TOWER.d / 2) {
    h = Math.max(h, CROWN_TOWER.h);
  }
  return h;
}
