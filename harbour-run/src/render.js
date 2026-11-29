// Harbour Run — renderer: a pinhole camera over a 2.5D dusk harbour.
// Everything is drawn with canvas vector shapes; no images, no network.
import { VIEW, COLOURS, RUNWAY, COURSE } from './config.js';
import {
  BUILDINGS, NEEDLE_TOWER, CROWN_TOWER, ISLANDS, CLOUDS, RINGS,
  terrainHeight, ridgeProfile,
} from './world.js';
import { clamp, lerp, angleDelta } from './random.js';

const W = VIEW.width;
const H = VIEW.height;
const FOCAL = (H / 2) / Math.tan(VIEW.fov / 2);

// Camera frame from the plane state.
export function makeCamera(state) {
  const sh = Math.sin(state.heading);
  const ch = Math.cos(state.heading);
  return {
    x: state.x, y: state.y, z: state.z,
    heading: state.heading, pitch: state.pitch, roll: state.roll,
    fwd: [sh, 0, ch],
    right: [ch, 0, -sh],
  };
}

// World point -> screen point, or null when behind the camera.
export function project(cam, px, py, pz) {
  const dx = px - cam.x;
  const dy = py - cam.y;
  const dz = pz - cam.z;
  const cx = dx * cam.right[0] + dz * cam.right[2];
  const cy0 = dy;
  const cz0 = dx * cam.fwd[0] + dz * cam.fwd[2];
  // Pitch: rotate around the right axis (nose up tips the view up).
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const cy1 = cy0 * cp - cz0 * sp;
  const cz1 = cy0 * sp + cz0 * cp;
  // Roll: rotate around the forward axis.
  const cr = Math.cos(cam.roll);
  const sr = Math.sin(cam.roll);
  const cx2 = cx * cr - cy1 * sr;
  const cy2 = cx * sr + cy1 * cr;
  if (cz1 < 1.5) return null;
  return { x: W / 2 + (cx2 / cz1) * FOCAL, y: H / 2 - (cy2 / cz1) * FOCAL, d: cz1 };
}

function quad(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function projectAll(cam, pts) {
  const out = [];
  for (const p of pts) {
    const q = project(cam, p[0], p[1], p[2]);
    if (!q) return null;
    out.push(q);
  }
  return out;
}

// --- Sky, sun and clouds -------------------------------------------------
function drawSky(ctx, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COLOURS.skyTop);
  g.addColorStop(0.42, COLOURS.skyMid);
  g.addColorStop(0.72, COLOURS.skyLow);
  g.addColorStop(1, COLOURS.waterDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Low sun, north-west over the harbour.
  const sunDir = [-0.38, 0.13, 0.92];
  const len = Math.hypot(sunDir[0], sunDir[1], sunDir[2]);
  const sun = project(cam, cam.x + (sunDir[0] / len) * 9000, cam.y + (sunDir[1] / len) * 9000, cam.z + (sunDir[2] / len) * 9000);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, 260);
    glow.addColorStop(0, COLOURS.sunCore);
    glow.addColorStop(0.25, COLOURS.sunGlow);
    glow.addColorStop(1, 'rgba(255, 196, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 260, sun.y - 260, 520, 520);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 34, 0, Math.PI * 2);
    ctx.fillStyle = COLOURS.sunCore;
    ctx.fill();
  }

  // Clouds, far to near, as soft radial-gradient billboards.
  const sorted = CLOUDS.slice().sort((a, b) => {
    const da = (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2;
    const db = (b.x - cam.x) ** 2 + (b.z - cam.z) ** 2;
    return db - da;
  });
  for (const c of sorted) {
    const p = project(cam, c.x, c.y, c.z);
    if (!p) continue;
    const r = (c.s * FOCAL) / p.d;
    if (r < 4) continue;
    const cg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    cg.addColorStop(0, `rgba(255, 214, 170, ${c.a})`);
    cg.addColorStop(0.6, `rgba(255, 190, 150, ${c.a * 0.55})`);
    cg.addColorStop(1, 'rgba(255, 190, 150, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- Northern ridge, two silhouette layers, only when facing north -------
function drawRidge(ctx, cam) {
  if (Math.abs(angleDelta(cam.heading, 0)) > 1.25) return;
  for (const [z, colour] of [[6900, COLOURS.ridgeFar], [6300, COLOURS.ridgeNear]]) {
    const top = [];
    for (let x = -4800; x <= 4800; x += 160) {
      const h = 320 * (0.3 + 0.7 * ridgeProfile(x));
      const p = project(cam, x, h, z);
      if (p) top.push(p);
    }
    if (top.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(top[0].x, H + 4);
    for (const p of top) ctx.lineTo(p.x, p.y);
    ctx.lineTo(top[top.length - 1].x, H + 4);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

// --- Water: everything below the horizon, with a sun glitter column ------
function drawWater(ctx, cam) {
  // Horizon: a far point at sea level straight ahead.
  const far = project(cam, cam.x + cam.fwd[0] * 8000, 0, cam.z + cam.fwd[2] * 8000);
  const horizonY = far ? far.y : (cam.pitch > 0 ? H + 40 : -40);
  if (horizonY >= H) return;
  const top = Math.max(0, horizonY);
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, COLOURS.waterDeep);
  g.addColorStop(0.55, COLOURS.waterMid);
  g.addColorStop(1, '#8a6a3a');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, H - top);

  // Sun glitter column on the water.
  const sunDir = [-0.38, 0.13, 0.92];
  const len = Math.hypot(sunDir[0], sunDir[1], sunDir[2]);
  const sun = project(cam, cam.x + (sunDir[0] / len) * 9000, cam.y + (sunDir[1] / len) * 9000, cam.z + (sunDir[2] / len) * 9000);
  if (sun && sun.y > top) {
    const gg = ctx.createLinearGradient(sun.x - 90, 0, sun.x + 90, 0);
    gg.addColorStop(0, 'rgba(232, 163, 76, 0)');
    gg.addColorStop(0.5, 'rgba(232, 163, 76, 0.34)');
    gg.addColorStop(1, 'rgba(232, 163, 76, 0)');
    ctx.fillStyle = gg;
    ctx.fillRect(sun.x - 90, Math.max(top, sun.y), 180, H - Math.max(top, sun.y));
  }

  // Sparkle points: fixed world positions on the water, projected.
  ctx.fillStyle = 'rgba(255, 226, 160, 0.5)';
  for (let i = 0; i < 48; i++) {
    const wx = -2200 + ((i * 977) % 4400);
    const wz = 200 + ((i * 613) % 6800);
    const p = project(cam, wx, 0.5, wz);
    if (!p || p.y < top + 4 || p.y > H - 4) continue;
    const s = clamp(900 / p.d, 0.6, 2.4);
    ctx.fillRect(p.x, p.y, s, s);
  }
}

// --- Skyline towers -------------------------------------------------------
function drawBuilding(ctx, cam, b, taper, crown) {
  const hw = b.w / 2;
  const hd = b.d / 2;
  const base = [
    [b.x - hw, 0, b.z - hd], [b.x + hw, 0, b.z - hd],
    [b.x + hw, 0, b.z + hd], [b.x - hw, 0, b.z + hd],
  ];
  const topW = taper ? 6 : hw;
  const topD = taper ? 6 : hd;
  const top = [
    [b.x - topW, b.h, b.z - topD], [b.x + topW, b.h, b.z - topD],
    [b.x + topW, b.h, b.z + topD], [b.x - topW, b.h, b.z + topD],
  ];
  const pb = projectAll(cam, base);
  const pt = projectAll(cam, top);
  if (!pb || !pt) return;
  // Front face (south, toward the harbour), sunlit warm.
  quad(ctx, [pb[0], pb[1], pt[1], pt[0]], COLOURS.towerLit);
  // Roof, dark.
  quad(ctx, [pt[0], pt[1], pt[2], pt[3]], COLOURS.towerTop);
  // One side face, dark.
  if (cam.x < b.x) quad(ctx, [pb[1], pb[2], pt[2], pt[1]], COLOURS.towerSide);
  else quad(ctx, [pb[3], pb[0], pt[0], pt[3]], COLOURS.towerSide);
  // Lit window bands on the front face.
  const lit = b.lit ?? 0.8;
  ctx.strokeStyle = `rgba(255, 224, 150, ${0.55 * lit})`;
  ctx.lineWidth = 1.5;
  for (const t of [0.3, 0.55, 0.8]) {
    const ax = lerp(pb[0].x, pt[0].x, t);
    const ay = lerp(pb[0].y, pt[0].y, t);
    const bx = lerp(pb[1].x, pt[1].x, t);
    const by = lerp(pb[1].y, pt[1].y, t);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  if (crown) {
    // Glowing crown ring on the roof.
    ctx.strokeStyle = 'rgba(255, 210, 110, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pt[0].x, pt[0].y);
    ctx.lineTo(pt[1].x, pt[1].y);
    ctx.lineTo(pt[2].x, pt[2].y);
    ctx.lineTo(pt[3].x, pt[3].y);
    ctx.closePath();
    ctx.stroke();
  }
}

function drawSkyline(ctx, cam) {
  const all = BUILDINGS.slice().sort((a, b) => {
    const da = (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2;
    const db = (b.x - cam.x) ** 2 + (b.z - cam.z) ** 2;
    return db - da;
  });
  for (const b of all) drawBuilding(ctx, cam, b, false, false);
  drawBuilding(ctx, cam, NEEDLE_TOWER, true, false);
  drawBuilding(ctx, cam, CROWN_TOWER, false, true);
}

// --- Islands as green mounds ----------------------------------------------
function drawIslands(ctx, cam) {
  for (const isl of ISLANDS) {
    const basePts = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = isl.x + Math.cos(a) * isl.r * 0.95;
      const z = isl.z + Math.sin(a) * isl.r * 0.95;
      basePts.push(project(cam, x, terrainHeight(x, z), z));
    }
    if (basePts.some((p) => !p)) continue;
    ctx.beginPath();
    ctx.moveTo(basePts[0].x, basePts[0].y);
    for (const p of basePts) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fillStyle = '#2c4a34';
    ctx.fill();
    const topPts = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = isl.x + Math.cos(a) * isl.r * 0.45;
      const z = isl.z + Math.sin(a) * isl.r * 0.45;
      topPts.push(project(cam, x, isl.h * 0.72, z));
    }
    if (topPts.some((p) => !p)) continue;
    ctx.beginPath();
    ctx.moveTo(topPts[0].x, topPts[0].y);
    for (const p of topPts) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fillStyle = '#4a6b43';
    ctx.fill();
  }
}

// --- Runway: grey strip, dashed centreline, chevrons, approach lights -----
// The strip is drawn in short segments so the part ahead of the camera
// still shows when the far end is behind it.
function drawRunway(ctx, cam) {
  const hw = RUNWAY.width / 2;
  for (let z = -600; z < 300; z += 60) {
    const seg = projectAll(cam, [
      [-hw, RUNWAY.surface, z], [hw, RUNWAY.surface, z],
      [hw, RUNWAY.surface, z + 60], [-hw, RUNWAY.surface, z + 60],
    ]);
    if (seg) quad(ctx, seg, '#5d6470');
  }
  // Centreline dashes.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  for (let z = -560; z <= 260; z += 60) {
    const a = project(cam, 0, RUNWAY.surface + 0.1, z);
    const b = project(cam, 0, RUNWAY.surface + 0.1, z + 30);
    if (!a || !b) continue;
    ctx.lineWidth = clamp(500 / a.d, 1, 5);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Threshold chevrons at the landing end (z = 300).
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  for (const off of [-14, 0, 14]) {
    const a = project(cam, off - 8, RUNWAY.surface + 0.1, 285);
    const b = project(cam, off, RUNWAY.surface + 0.1, 300);
    const c = project(cam, off + 8, RUNWAY.surface + 0.1, 285);
    if (!a || !b || !c) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
  }
  // Approach lights beyond the threshold.
  ctx.fillStyle = '#ffe9a8';
  for (let z = 340; z <= 560; z += 55) {
    for (const off of [-12, 12]) {
      const p = project(cam, off, 1, z);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(260 / p.d, 1, 4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Runway beacon: a tall light column over the threshold, so the runway
  // can be found from kilometres away on the return leg.
  const beamBase = project(cam, 0, RUNWAY.surface, 300);
  const beamTop = project(cam, 0, 520, 300);
  if (beamBase && beamTop) {
    ctx.save();
    ctx.strokeStyle = 'rgba(120, 255, 170, 0.85)';
    ctx.lineWidth = clamp(900 / beamTop.d, 2, 8);
    ctx.shadowColor = '#39e6a3';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(beamBase.x, beamBase.y);
    ctx.lineTo(beamTop.x, beamTop.y);
    ctx.stroke();
    const pulse = 5 + 2.5 * Math.sin(performance.now() / 300);
    ctx.fillStyle = '#b8ffdd';
    ctx.beginPath();
    ctx.arc(beamTop.x, beamTop.y, clamp(pulse + 260 / beamTop.d, 3, 10), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// --- Slalom rings: glowing circles facing the pilot ------------------------
function drawRings(ctx, cam, state) {
  for (let i = 0; i < RINGS.length; i++) {
    const ring = RINGS[i];
    const passed = i < state.ringIndex;
    const next = i === state.ringIndex;
    const colour = passed ? COLOURS.ringDone : next ? COLOURS.ringNext : COLOURS.ring;
    const pts = [];
    let ok = true;
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const p = project(cam, ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r, ring.z);
      if (!p) { ok = false; break; }
      pts.push(p);
    }
    if (!ok) continue;
    ctx.save();
    ctx.globalAlpha = passed ? 0.35 : 0.95;
    ctx.strokeStyle = colour;
    ctx.lineWidth = next ? 5 : 3.5;
    ctx.shadowColor = colour;
    ctx.shadowBlur = next ? 18 : 10;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// --- The whole world, in painter's order -----------------------------------
export function drawScene(ctx, state) {
  const cam = makeCamera(state);
  drawSky(ctx, cam);
  drawRidge(ctx, cam);
  drawWater(ctx, cam);
  drawIslands(ctx, cam);
  drawSkyline(ctx, cam);
  drawRunway(ctx, cam);
  drawRings(ctx, cam, state);
  return cam;
}

// --- Chase-view seaplane, screen-space, tilted by roll and pitch -----------
export function drawPlane(ctx, state) {
  const cx = W / 2;
  const cy = H * 0.60 + state.pitch * 140;
  // Soft shadow on the water when low.
  if (state.y < 70) {
    const sh = project(makeCamera(state), state.x, 0.5, state.z);
    if (sh) {
      ctx.save();
      ctx.globalAlpha = clamp(0.35 * (1 - state.y / 70), 0, 0.35);
      ctx.fillStyle = '#06222e';
      ctx.beginPath();
      ctx.ellipse(sh.x, sh.y, 46, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll * 0.9);
  ctx.scale(1.05, 1.05);
  // Prop blur disc at the nose.
  ctx.fillStyle = 'rgba(230, 240, 255, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, -58, 22, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 55, 75, 0.7)';
  ctx.beginPath();
  ctx.arc(0, -58, 4, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(-8, 52);
  ctx.lineTo(-30, 78);
  ctx.lineTo(-4, 76);
  ctx.lineTo(4, 76);
  ctx.lineTo(30, 78);
  ctx.lineTo(8, 52);
  ctx.closePath();
  ctx.fill();
  // Fuselage.
  const body = ctx.createLinearGradient(0, -60, 0, 60);
  body.addColorStop(0, '#fdf6e3');
  body.addColorStop(0.6, '#f3e3b8');
  body.addColorStop(1, '#d9b96a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.quadraticCurveTo(20, -40, 17, 0);
  ctx.quadraticCurveTo(15, 44, 0, 58);
  ctx.quadraticCurveTo(-15, 44, -17, 0);
  ctx.quadraticCurveTo(-20, -40, 0, -64);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Teal cheatline stripe.
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(-16, -6, 32, 7);
  // Amber pinstripe below the cheatline.
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-14, 4, 28, 3);
  // Cockpit windows.
  ctx.fillStyle = '#12324a';
  ctx.beginPath();
  ctx.moveTo(-10, -46);
  ctx.lineTo(10, -46);
  ctx.lineTo(8, -28);
  ctx.lineTo(-8, -28);
  ctx.closePath();
  ctx.fill();
  // Main wing.
  ctx.fillStyle = '#0d9488';
  ctx.beginPath();
  ctx.moveTo(-86, -18);
  ctx.lineTo(86, -18);
  ctx.lineTo(78, 2);
  ctx.lineTo(-78, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-86, -18, 8, 20);
  ctx.fillRect(78, -18, 8, 20);
  // Wingtip navigation lights: red port, green starboard.
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.arc(-86, -8, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#39e6a3';
  ctx.beginPath();
  ctx.arc(86, -8, 4, 0, Math.PI * 2);
  ctx.fill();
  // Floats.
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.ellipse(-24, 62, 10, 26, 0, 0, Math.PI * 2);
  ctx.ellipse(24, 62, 10, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-27, 34, 6, 22);
  ctx.fillRect(21, 34, 6, 22);
  ctx.restore();
}

// --- Cockpit view: dashboard, six lit gauges, windshield frame -------------
export function drawCockpit(ctx, state) {
  const panelTop = H * 0.60;
  // Nose cone.
  ctx.fillStyle = '#1d2b3a';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 130, H);
  ctx.quadraticCurveTo(W / 2, panelTop + 40, W / 2 + 130, H);
  ctx.closePath();
  ctx.fill();
  // Dashboard panel.
  const pg = ctx.createLinearGradient(0, panelTop, 0, H);
  pg.addColorStop(0, '#1a2233');
  pg.addColorStop(1, '#0a0e18');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, panelTop + 26);
  ctx.quadraticCurveTo(W / 2, panelTop - 14, W, panelTop + 26);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, panelTop + 26);
  ctx.quadraticCurveTo(W / 2, panelTop - 14, W, panelTop + 26);
  ctx.stroke();

  // Windshield pillars.
  ctx.fillStyle = '#0a0e18';
  ctx.fillRect(0, 0, 26, panelTop + 30);
  ctx.fillRect(W - 26, 0, 26, panelTop + 30);
  ctx.fillRect(0, 0, W, 18);

  // Six gauges.
  const gauges = [
    { label: 'ATT', draw: drawAttitude },
    { label: 'ALT', draw: drawAltimeter },
    { label: 'SPD', draw: drawAirspeed },
    { label: 'HDG', draw: drawHeadingGauge },
    { label: 'V/S', draw: drawVerticalSpeed },
    { label: 'THR', draw: drawThrottleGauge },
  ];
  const gy = panelTop + 96;
  const gx0 = W / 2 - 5 * 92;
  gauges.forEach((g, i) => {
    const gx = gx0 + i * 184;
    ctx.save();
    ctx.beginPath();
    ctx.arc(gx, gy, 62, 0, Math.PI * 2);
    ctx.fillStyle = '#05080f';
    ctx.fill();
    ctx.strokeStyle = '#3a4a66';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.clip();
    g.draw(ctx, gx, gy, state);
    ctx.restore();
    ctx.fillStyle = COLOURS.hudAmber;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(g.label, gx, gy + 84);
  });
}

function gaugeFace(ctx, gx, gy, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gx, gy, 52, 0, Math.PI * 2);
  ctx.stroke();
}

function drawAttitude(ctx, gx, gy, state) {
  gaugeFace(ctx, gx, gy, COLOURS.hudGreen);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(state.roll);
  ctx.translate(0, state.pitch * 120);
  ctx.fillStyle = '#2b6cb0';
  ctx.fillRect(-52, -52, 104, 52);
  ctx.fillStyle = '#b7791f';
  ctx.fillRect(-52, 0, 104, 52);
  ctx.fillStyle = '#eaf6ff';
  ctx.fillRect(-52, -1, 104, 2);
  ctx.restore();
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.beginPath();
  ctx.moveTo(gx - 18, gy);
  ctx.lineTo(gx, gy - 6);
  ctx.lineTo(gx + 18, gy);
  ctx.lineTo(gx, gy + 4);
  ctx.closePath();
  ctx.fill();
}

function drawAltimeter(ctx, gx, gy, state) {
  gaugeFace(ctx, gx, gy, '#7dd3fc');
  const altFt = Math.max(0, Math.round(state.y * 3.281));
  ctx.fillStyle = COLOURS.hudInk;
  ctx.font = 'bold 26px system-ui, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(altFt), gx, gy + 8);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.hudDim;
  ctx.fillText('FT', gx, gy + 28);
}

function drawAirspeed(ctx, gx, gy, state) {
  gaugeFace(ctx, gx, gy, '#7dd3fc');
  const kts = Math.round(state.speed * 1.944);
  ctx.fillStyle = COLOURS.hudInk;
  ctx.font = 'bold 26px system-ui, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(kts), gx, gy + 8);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.hudDim;
  ctx.fillText('KTS', gx, gy + 28);
}

function drawHeadingGauge(ctx, gx, gy, state) {
  gaugeFace(ctx, gx, gy, COLOURS.hudAmber);
  const deg = Math.round(((state.heading * 180) / Math.PI % 360 + 360) % 360);
  ctx.fillStyle = COLOURS.hudInk;
  ctx.font = 'bold 26px system-ui, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(deg).padStart(3, '0'), gx, gy + 8);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.hudDim;
  ctx.fillText('DEG', gx, gy + 28);
}

function drawVerticalSpeed(ctx, gx, gy, state) {
  gaugeFace(ctx, gx, gy, COLOURS.hudGreen);
  const vs = Math.round(state.vspeed * 196.85 / 60); // m/s -> ft/min /100
  const a = clamp(vs / 10, -1, 1) * Math.PI * 0.75;
  ctx.strokeStyle = COLOURS.hudGreen;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + Math.sin(a) * 40, gy - Math.cos(a) * 40);
  ctx.stroke();
  ctx.fillStyle = COLOURS.hudInk;
  ctx.font = 'bold 18px system-ui, monospace';
  ctx.textAlign = 'center';
  ctx.fillText((vs >= 0 ? '+' : '') + vs, gx, gy + 34);
}

function drawThrottleGauge(ctx, gx, gy, state) {
  gaugeFace(ctx, gx, gy, COLOURS.hudAmber);
  const h = 76 * state.throttle;
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.fillRect(gx - 12, gy + 38 - h, 24, h);
  ctx.fillStyle = COLOURS.hudInk;
  ctx.font = 'bold 18px system-ui, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(Math.round(state.throttle * 100) + '%', gx, gy + 34);
}

// Ring position helper for the HUD compass.
export function nextRing(state) {
  return state.ringsPassed < RINGS.length ? RINGS[state.ringsPassed] : null;
}
