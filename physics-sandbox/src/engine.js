// LOADLINE — verlet point-mass physics engine.
// Points carry the motion; constraints hold shapes together and can snap.
// Ground is a list of static segments; water is a region that drags and splashes.
// Written fresh for this entry; no physics code copied from anywhere.

import { clamp, closestOnSegment } from './util.js';

export class Engine {
  constructor() {
    this.points = [];       // {x,y,ox,oy,invMass,r,pin,dead,egg,motor,group}
    this.cons = [];         // {a,b,rest,kind,breakAt,dead,strain,group,mat}
    this.segments = [];     // {a,b,part} collision edges (box perimeters, beams)
    this.grounds = [];      // {x1,y1,x2,y2}
    this.water = null;      // {x,y,w,h} or null
    this.gravity = 900;
    this.wind = 0;
    this.time = 0;
    this.iterations = 14;
    this.substeps = 2;
    this.onBreak = null;    // (con, x, y) => void
    this.onImpact = null;   // (point, speed) => void
    this.onSplash = null;   // (x, y) => void
    this.brokenThisStep = [];
  }

  reset() {
    this.points.length = 0;
    this.cons.length = 0;
    this.segments.length = 0;
    this.grounds.length = 0;
    this.water = null;
    this.time = 0;
  }

  addPoint(x, y, opts) {
    const o = opts || {};
    const p = {
      x, y, ox: x, oy: y,
      invMass: o.pinned ? 0 : (o.invMass !== undefined ? o.invMass : 1),
      r: o.r || 4,
      pin: !!o.pinned,
      dead: false,
      egg: !!o.egg,
      motor: !!o.motor,
      motorPower: o.motorPower || 0,
      group: o.group || 0,
      part: o.part || 0,
      vx: 0, vy: 0,
    };
    this.points.push(p);
    return this.points.length - 1;
  }

  addConstraint(a, b, opts) {
    const o = opts || {};
    const pa = this.points[a];
    const pb = this.points[b];
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const rest = o.rest !== undefined ? o.rest : Math.sqrt(dx * dx + dy * dy);
    const c = {
      a, b, rest,
      kind: o.kind || 'beam',
      breakAt: o.breakAt !== undefined ? o.breakAt : 0.35,
      dead: false,
      strain: 0,
      group: o.group || 0,
      mat: o.mat || 'wood',
      stiff: o.stiff !== undefined ? o.stiff : 1,
    };
    this.cons.push(c);
    return this.cons.length - 1;
  }

  addSegment(a, b, part) {
    this.segments.push({ a, b, part: part || 0 });
    return this.segments.length - 1;
  }

  addGround(x1, y1, x2, y2) {
    this.grounds.push({ x1, y1, x2, y2 });
  }

  setWater(x, y, w, h) {
    this.water = { x, y, w, h };
  }

  inWater(x, y) {
    const w = this.water;
    return !!w && x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h;
  }

  step(dt, speedScale) {
    const scale = speedScale || 1;
    const h = (dt * scale) / this.substeps;
    this.brokenThisStep.length = 0;
    for (let s = 0; s < this.substeps; s++) {
      this.integrate(h);
      for (let i = 0; i < this.iterations; i++) this.solveConstraints();
      this.collide();
      this.time += h;
    }
  }

  integrate(h) {
    const g = this.gravity;
    const w = this.wind;
    for (const p of this.points) {
      if (p.dead || p.pin || p.invMass === 0) continue;
      let vx = (p.x - p.ox) * 0.995;
      let vy = (p.y - p.oy) * 0.995;
      // Cap per-substep displacement so nothing outruns collision handling.
      const sp = Math.sqrt(vx * vx + vy * vy);
      const maxStep = 16;
      if (sp > maxStep) {
        vx = (vx / sp) * maxStep;
        vy = (vy / sp) * maxStep;
      }
      p.ox = p.x;
      p.oy = p.y;
      let ax = w;
      let ay = g;
      if (this.inWater(p.x, p.y)) {
        ay = g * 0.25;
        ax *= 0.2;
      }
      p.x += vx + ax * h * h;
      p.y += vy + ay * h * h;
      // Motor wheels: push along the ground when touching something below.
      if (p.motor && p.motorPower !== 0) {
        p.x += p.motorPower * h * 40;
      }
      p.vx = vx / Math.max(h, 0.0001);
      p.vy = vy / Math.max(h, 0.0001);
    }
  }

  solveConstraints() {
    for (const c of this.cons) {
      if (c.dead) continue;
      const a = this.points[c.a];
      const b = this.points[c.b];
      if (a.dead || b.dead) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.0001) continue;
      const strain = (d - c.rest) / c.rest;
      c.strain = strain;
      if (c.breakAt > 0 && Math.abs(strain) > c.breakAt) {
        c.dead = true;
        this.brokenThisStep.push(c);
        if (this.onBreak) this.onBreak(c, (a.x + b.x) / 2, (a.y + b.y) / 2);
        continue;
      }
      if (c.kind === 'spring') {
        // Spring pulls toward rest length with limited stiffness.
        const diff = (d - c.rest) / d;
        const k = 0.12 * c.stiff;
        const w1 = a.invMass;
        const w2 = b.invMass;
        const sum = w1 + w2;
        if (sum === 0) continue;
        const f = diff * k;
        a.x += dx * f * (w1 / sum);
        a.y += dy * f * (w1 / sum);
        b.x -= dx * f * (w2 / sum);
        b.y -= dy * f * (w2 / sum);
        continue;
      }
      // Rigid / rope: rope only resists stretching, never compression.
      if (c.kind === 'rope' && d < c.rest) continue;
      const diff = (d - c.rest) / d;
      const w1 = a.invMass;
      const w2 = b.invMass;
      const sum = w1 + w2;
      if (sum === 0) continue;
      const corr = diff * 0.5 * c.stiff;
      a.x += dx * corr * (w1 / sum) * 2 * 0.5;
      a.y += dy * corr * (w1 / sum) * 2 * 0.5;
      b.x -= dx * corr * (w2 / sum) * 2 * 0.5;
      b.y -= dy * corr * (w2 / sum) * 2 * 0.5;
    }
  }

  collide() {
    for (const p of this.points) {
      if (p.dead || p.pin) continue;
      // Ground segments. Horizontal grounds use a side-aware snap: the point
      // is put back on the side it came from, so a fast point can never be
      // pushed deeper by a flipped normal, nor jump the ground in one step.
      for (const g of this.grounds) {
        if (g.y1 === g.y2) {
          const gy = g.y1;
          const withinX = p.x >= Math.min(g.x1, g.x2) - p.r && p.x <= Math.max(g.x1, g.x2) + p.r;
          if (!withinX) continue;
          const above = p.oy <= gy;
          const surfaceY = above ? gy - p.r : gy + p.r;
          const penetrating = above ? p.y > surfaceY : p.y < surfaceY;
          const crossed = (p.oy < gy && p.y >= gy) || (p.oy > gy && p.y <= gy);
          if (penetrating || crossed) {
            const impactSpeed = Math.abs(p.vy);
            const ox = p.ox;
            p.y = surfaceY;
            p.ox = p.x - (p.x - ox) * 0.92;
            p.oy = p.y;
            if (impactSpeed > 260 && this.onImpact) this.onImpact(p, impactSpeed);
          }
          continue;
        }
        const c = closestOnSegment(p.x, p.y, g.x1, g.y1, g.x2, g.y2);
        if (c.d < p.r) {
          const nx = (p.x - c.x) / (c.d || 0.001);
          const ny = (p.y - c.y) / (c.d || 0.001);
          const push = p.r - c.d;
          const impactSpeed = Math.abs(p.vy * ny + p.vx * nx);
          p.x += nx * push;
          p.y += ny * push;
          const ox = p.ox;
          const oy = p.oy;
          p.ox = p.x - (p.x - ox) * 0.92;
          p.oy = p.y - (p.y - oy) * 0.92;
          if (impactSpeed > 260 && this.onImpact) this.onImpact(p, impactSpeed);
        }
      }
      // Water entry splash.
      if (this.water && this.inWater(p.x, p.y) && !p.wasWet) {
        p.wasWet = true;
        if (Math.abs(p.vy) > 240 && this.onSplash) this.onSplash(p.x, this.water.y);
      } else if (this.water && !this.inWater(p.x, p.y)) {
        p.wasWet = false;
      }
    }
    // Point vs segment (box edges, beams): the contact normal is the
    // edge's perpendicular, so a point resting on a flat edge is pushed
    // straight out with no sideways runaway — stacked boxes stay stacked.
    for (const s of this.segments) {
      const a = this.points[s.a];
      const b = this.points[s.b];
      if (!a || !b || a.dead || b.dead) continue;
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const len2 = ex * ex + ey * ey;
      if (len2 < 0.0001) continue;
      for (const p of this.points) {
        if (p.dead || p.part === s.part || p === a || p === b) continue;
        let t = ((p.x - a.x) * ex + (p.y - a.y) * ey) / len2;
        t = t < 0 ? 0 : (t > 1 ? 1 : t);
        const cx = a.x + ex * t;
        const cy = a.y + ey * t;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= p.r * p.r || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        // Normal = the edge's perpendicular, oriented from the edge toward
        // the point. A radial normal (point-to-closest-point) tilts at the
        // segment ends and shoves resting boxes sideways; the edge normal
        // keeps the push straight out of the face.
        const len = Math.sqrt(len2);
        let nx = -ey / len;
        let ny = ex / len;
        if (dx * nx + dy * ny < 0) { nx = -nx; ny = -ny; }
        const push = p.r - d;
        // Share the push between the point and the segment (two-way): a
        // beam resting on a block must be held up by the block, not sink
        // through it while only shoving the block down. The segment moves
        // as a whole; shifting its old positions by the same amount keeps
        // its velocity unchanged.
        const wP = p.invMass;
        const wS = (a.invMass * (1 - t) + b.invMass * t);
        const sumW = wP + wS;
        if (sumW > 0) {
          const pushP = push * (wP / sumW);
          const pushS = push * (wS / sumW);
          p.x += nx * pushP;
          p.y += ny * pushP;
          a.x -= nx * pushS;
          a.y -= ny * pushS;
          a.ox -= nx * pushS;
          a.oy -= ny * pushS;
          b.x -= nx * pushS;
          b.y -= ny * pushS;
          b.ox -= nx * pushS;
          b.oy -= ny * pushS;
        } else {
          p.x += nx * push;
          p.y += ny * push;
        }
        // Kill the velocity into the surface, damp the sliding velocity.
        const vx = p.x - p.ox;
        const vy = p.y - p.oy;
        const vn = vx * nx + vy * ny;
        const tx = -ny;
        const ty = nx;
        const vt = vx * tx + vy * ty;
        const mu = 0.3;
        const nvx = tx * vt * (1 - mu);
        const nvy = ty * vt * (1 - mu);
        p.ox = p.x - nvx;
        p.oy = p.y - nvy;
        if (-vn > 260 && this.onImpact) this.onImpact(p, -vn);
      }
    }
    // Point vs point (circles): cheap pairwise over live points.
    const pts = this.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      if (a.dead || a.r <= 4) continue;
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        if (b.dead || b.r <= 4) continue;
        // Two points that both belong to rigid parts (boxes, beams) never
        // collide as circles: their contact runs through the segment pass,
        // whose edge normals are stable. The radial circle push between
        // them tilts under the slightest offset and wedges stacks apart.
        if (a.part !== 0 && b.part !== 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        // Relaxed push: several contact pairs touch the same two rigid
        // bodies at once, so the full overlap per pair would triple the
        // separation and blast them apart. A fraction per substep converges
        // to a small steady overlap instead.
        const push = (min - d) / 2 * 0.3;
        const w1 = a.invMass;
        const w2 = b.invMass;
        const sum = w1 + w2;
        if (sum === 0) continue;
        a.x -= nx * push * (w1 / sum) * 2;
        a.y -= ny * push * (w1 / sum) * 2;
        b.x += nx * push * (w2 / sum) * 2;
        b.y += ny * push * (w2 / sum) * 2;
        // Friction: damp the relative tangential motion so stacked boxes
        // grip instead of sliding off each other.
        const tx = -ny;
        const ty = nx;
        const rvx = (a.x - a.ox) - (b.x - b.ox);
        const rvy = (a.y - a.oy) - (b.y - b.oy);
        const tv = rvx * tx + rvy * ty;
        const mu = 0.25;
        a.ox += tx * tv * mu * (w1 / sum);
        a.oy += ty * tv * mu * (w1 / sum);
        b.ox -= tx * tv * mu * (w2 / sum);
        b.oy -= ty * tv * mu * (w2 / sum);
      }
    }
  }

  // Remove dead points/constraints bookkeeping helpers used by tools.
  livePoints() {
    return this.points.filter((p) => !p.dead);
  }
}
