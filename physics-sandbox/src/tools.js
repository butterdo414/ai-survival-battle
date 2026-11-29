// LOADLINE — build tools: placing beams, ropes, blocks, balls, bombs, pins,
// erasing and grabbing. Written fresh for this entry.

import { MATERIALS, lengthCost, buildBeamPart, buildBlockPart, buildBallPart, buildBombPart } from './materials.js';
import { clamp, dist } from './util.js';

const SNAP = 16;

export class Tools {
  constructor(game) {
    this.game = game;
    this.current = 'wood';
    this.dragStart = null;   // {x, y} world coords where a drag began
    this.dragNow = null;
    this.grabbed = null;     // point index being dragged by the grab tool
    this.grabOffset = { x: 0, y: 0 };
    this.brush = 1;          // 0.6 .. 2 brush size multiplier
  }

  setTool(key) {
    if (!MATERIALS[key]) return;
    this.current = key;
    this.dragStart = null;
    this.dragNow = null;
    this.grabbed = null;
    this.game.ui.refreshToolButtons();
    this.game.ui.setStatus(MATERIALS[key].desc);
    this.game.sounds.click();
  }

  // Find the nearest live point within radius (for welding joints).
  nearestPoint(x, y, radius) {
    let best = -1;
    let bestD = radius;
    for (let i = 0; i < this.game.engine.points.length; i++) {
      const p = this.game.engine.points[i];
      if (p.dead) continue;
      const d = dist(x, y, p.x, p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  // Find the part whose shape is closest to a world point.
  partAt(x, y) {
    let best = null;
    let bestD = 26;
    for (const part of this.game.parts) {
      if (part.removed) continue;
      for (const pi of part.pts) {
        const p = this.game.engine.points[pi];
        if (!p || p.dead) continue;
        const d = dist(x, y, p.x, p.y);
        if (d < bestD) {
          bestD = d;
          best = part;
        }
      }
      // Beam midpoints count too.
      if (part.cons) {
        for (const ci of part.cons) {
          const c = this.game.engine.cons[ci];
          if (!c || c.dead) continue;
          const a = this.game.engine.points[c.a];
          const b = this.game.engine.points[c.b];
          if (!a || !b) continue;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          const d = dist(x, y, mx, my);
          if (d < bestD) {
            bestD = d;
            best = part;
          }
        }
      }
    }
    return best;
  }

  canAfford(cost) {
    return this.game.budgetLeft() >= cost;
  }

  mouseDown(wx, wy) {
    const tool = this.current;
    if (tool === 'grab') {
      const part = this.partAt(wx, wy);
      if (part) {
        // Grab the nearest point of the part.
        let best = -1;
        let bestD = 1e9;
        for (const pi of part.pts) {
          const p = this.game.engine.points[pi];
          if (!p || p.dead) continue;
          const d = dist(wx, wy, p.x, p.y);
          if (d < bestD) {
            bestD = d;
            best = pi;
          }
        }
        if (best >= 0) {
          this.grabbed = best;
          const p = this.game.engine.points[best];
          this.grabOffset.x = p.x - wx;
          this.grabOffset.y = p.y - wy;
        }
      }
      return;
    }
    if (tool === 'erase') {
      const part = this.partAt(wx, wy);
      if (part) {
        this.game.removePart(part);
        this.game.sounds.click();
        this.game.ui.setStatus('Part removed.');
      }
      return;
    }
    if (tool === 'pin') {
      const part = this.partAt(wx, wy);
      if (part) {
        // Pin the nearest point of the part.
        let best = -1;
        let bestD = 1e9;
        for (const pi of part.pts) {
          const p = this.game.engine.points[pi];
          if (!p || p.dead) continue;
          const d = dist(wx, wy, p.x, p.y);
          if (d < bestD) {
            bestD = d;
            best = pi;
          }
        }
        if (best >= 0) {
          const p = this.game.engine.points[best];
          p.pin = true;
          p.invMass = 0;
          part.pinned = true;
          this.game.sounds.place();
          this.game.ui.setStatus('Pinned in place.');
        }
      }
      return;
    }
    const m = MATERIALS[tool];
    if (m.kind === 'beam' || m.kind === 'rope' || m.kind === 'spring') {
      this.dragStart = { x: wx, y: wy };
      this.dragNow = { x: wx, y: wy };
      return;
    }
    // Click-to-place kinds.
    this.placeClick(tool, wx, wy);
  }

  mouseMove(wx, wy) {
    if (this.grabbed !== null && this.grabbed !== undefined) {
      const p = this.game.engine.points[this.grabbed];
      if (p && !p.dead) {
        p.x = wx + this.grabOffset.x;
        p.y = wy + this.grabOffset.y;
        p.ox = p.x;
        p.oy = p.y;
      }
      return;
    }
    if (this.dragStart) this.dragNow = { x: wx, y: wy };
  }

  mouseUp(wx, wy) {
    if (this.grabbed !== null && this.grabbed !== undefined) {
      this.grabbed = null;
      return;
    }
    if (!this.dragStart) return;
    const tool = this.current;
    const x1 = this.dragStart.x;
    const y1 = this.dragStart.y;
    const x2 = wx;
    const y2 = wy;
    this.dragStart = null;
    this.dragNow = null;
    const len = dist(x1, y1, x2, y2);
    if (len < 18) return;
    const cost = lengthCost(tool, len);
    if (!this.canAfford(cost)) {
      this.game.ui.toast('Not enough budget for that.', 'bad');
      return;
    }
    const m = MATERIALS[tool];
    const g = this.game;
    let part;
    if (m.kind === 'beam' || m.kind === 'spring') {
      part = this.weldedBeam(x1, y1, x2, y2, tool);
    } else if (m.kind === 'rope') {
      part = this.weldedRope(x1, y1, x2, y2);
    } else {
      return;
    }
    if (part) {
      part.cost = cost;
      g.pushUndo();
      g.addPart(part, cost);
      g.sounds.place();
    }
  }

  // A beam whose ends weld to nearby existing points.
  weldedBeam(x1, y1, x2, y2, tool) {
    const g = this.game;
    const a = this.nearestPoint(x1, y1, SNAP);
    const b = this.nearestPoint(x2, y2, SNAP);
    const pa = a >= 0 ? a : g.engine.addPoint(x1, y1, { invMass: 1, r: 5, group: 0 });
    const pb = b >= 0 ? b : g.engine.addPoint(x2, y2, { invMass: 1, r: 5, group: 0 });
    if (pa === pb) return null;
    const m = MATERIALS[tool];
    const c = g.engine.addConstraint(pa, pb, { kind: m.kind, breakAt: m.breakAt, mat: tool, group: 0 });
    return { kind: tool, mat: tool, pts: [pa, pb], cons: [c], data: {}, group: 0 };
  }

  weldedRope(x1, y1, x2, y2) {
    const g = this.game;
    const segs = Math.max(2, Math.round(dist(x1, y1, x2, y2) / 26));
    const pts = [];
    const cons = [];
    let prev = this.nearestPoint(x1, y1, SNAP);
    if (prev < 0) prev = g.engine.addPoint(x1, y1, { invMass: 1, r: 4, group: 0 });
    pts.push(prev);
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      let idx = -1;
      if (i === segs) idx = this.nearestPoint(x, y, SNAP);
      if (idx < 0) idx = g.engine.addPoint(x, y, { invMass: 1, r: 4, group: 0 });
      pts.push(idx);
      cons.push(g.engine.addConstraint(prev, idx, { kind: 'rope', breakAt: 0.45, mat: 'rope', group: 0 }));
      prev = idx;
    }
    return { kind: 'rope', mat: 'rope', pts, cons, data: {}, group: 0 };
  }

  placeClick(tool, wx, wy) {
    const g = this.game;
    const m = MATERIALS[tool];
    const s = this.brush;
    let part = null;
    let cost = m.cost;
    if (tool === 'stone') {
      part = buildBlockPart(g.engine, wx, wy, 54 * s, 42 * s, 'stone', 0);
    } else if (tool === 'plank') {
      part = buildBlockPart(g.engine, wx, wy, 90 * s, 14 * s, 'plank', 0);
    } else if (tool === 'wheel') {
      part = buildBallPart(g.engine, wx, wy, 17 * s, 'wheel', 0);
    } else if (tool === 'motor') {
      part = buildBallPart(g.engine, wx, wy, 17 * s, 'motor', 0);
    } else if (tool === 'ball') {
      part = buildBallPart(g.engine, wx, wy, 15 * s, 'ball', 0);
    } else if (tool === 'bomb') {
      if (g.challenge.active === 'demolish' && g.challenge.bombsUsed >= 3) {
        g.ui.toast('All 3 bombs are already planted.', 'bad');
        return;
      }
      part = buildBombPart(g.engine, wx, wy, 0);
      if (g.challenge.active === 'demolish') g.challenge.bombsUsed++;
    }
    if (!part) return;
    if (!this.canAfford(cost)) {
      g.ui.toast('Not enough budget for that.', 'bad');
      return;
    }
    part.cost = cost;
    g.pushUndo();
    g.addPart(part, cost);
    g.sounds.place();
  }
}
