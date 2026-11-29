// LOADLINE — canvas renderer: dusk sky, ground, water, parts, stress colours,
// particles and overlays. Written fresh for this entry.

import { MATERIALS } from './materials.js';
import { clamp } from './util.js';

export class Renderer {
  constructor(game) {
    this.game = game;
    this.sky = null;
  }

  makeSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 800);
    g.addColorStop(0, '#1b2140');
    g.addColorStop(0.42, '#4b3a6e');
    g.addColorStop(0.62, '#a8546b');
    g.addColorStop(0.78, '#e8804f');
    g.addColorStop(1, '#f7b267');
    this.sky = g;
  }

  draw(ctx) {
    const game = this.game;
    const cam = game.input.cam;
    if (!this.sky) this.makeSky(ctx);
    const W = 1280;
    const H = 800;

    // Sky (screen space, then world).
    ctx.fillStyle = this.sky;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(-cam.x * cam.zoom, -cam.y * cam.zoom);
    ctx.scale(cam.zoom, cam.zoom);

    this.drawClouds(ctx, cam);
    this.drawStars(ctx, cam);
    this.drawLabels(ctx);
    this.drawWater(ctx);
    this.drawGround(ctx);
    this.drawHeightLine(ctx);
    this.drawParts(ctx);
    this.drawDragPreview(ctx);
    game.particles.draw(ctx, cam);
    ctx.restore();

    this.drawVignette(ctx, W, H);
  }

  drawClouds(ctx, cam) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    const clouds = [
      { x: 180, y: 120, w: 260, h: 34 },
      { x: 700, y: 90, w: 300, h: 40 },
      { x: 1080, y: 170, w: 220, h: 30 },
      { x: 420, y: 210, w: 180, h: 26 },
    ];
    for (const c of clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.w / 2, c.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawStars(ctx, cam) {
    ctx.fillStyle = 'rgba(255,240,200,0.85)';
    // Deterministic star field from a fixed seed pattern.
    for (let i = 0; i < 70; i++) {
      const x = (i * 173 + 41) % 1400 - 60;
      const y = (i * 97 + 13) % 300 + 10;
      const r = 0.8 + ((i * 7) % 10) / 12;
      ctx.globalAlpha = 0.25 + ((i * 13) % 10) / 16;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawLabels(ctx) {
    const game = this.game;
    ctx.textAlign = 'center';
    for (const l of game.labels) {
      ctx.font = '700 15px system-ui, sans-serif';
      const w = ctx.measureText(l.text).width + 22;
      ctx.fillStyle = 'rgba(10,12,24,0.62)';
      ctx.beginPath();
      ctx.roundRect(l.x - w / 2, l.y - 15, w, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#f5b942';
      ctx.fillText(l.text, l.x, l.y + 5);
    }
  }

  drawWater(ctx) {
    const game = this.game;
    const w = game.engine.water;
    if (!w) return;
    const t = game.engine.time;
    ctx.fillStyle = '#1d6f7d';
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = 'rgba(160,225,235,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const y = w.y + 26 + i * 42;
      ctx.beginPath();
      for (let x = w.x + 8; x <= w.x + w.w - 8; x += 14) {
        const yy = y + Math.sin(x * 0.05 + t * 2 + i) * 3;
        if (x === w.x + 8) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }

  drawGround(ctx) {
    const game = this.game;
    for (const g of game.engine.grounds) {
      ctx.fillStyle = '#3a2f28';
      ctx.fillRect(Math.min(g.x1, g.x2), Math.min(g.y1, g.y2), Math.abs(g.x2 - g.x1), 220);
      ctx.fillStyle = '#4a3d33';
      ctx.fillRect(Math.min(g.x1, g.x2), Math.min(g.y1, g.y2), Math.abs(g.x2 - g.x1), 8);
      // Grass edge.
      ctx.fillStyle = '#5c7a45';
      ctx.fillRect(Math.min(g.x1, g.x2), Math.min(g.y1, g.y2) - 2, Math.abs(g.x2 - g.x1), 4);
    }
  }

  drawHeightLine(ctx) {
    const game = this.game;
    if (game.challenge.active !== 'tower') return;
    const y = 200;
    ctx.strokeStyle = 'rgba(74,222,128,0.9)';
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-200, y);
    ctx.lineTo(1600, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  stressColor(strain, base) {
    const s = clamp(Math.abs(strain) / 0.35, 0, 1);
    if (s < 0.45) return base;
    if (s < 0.8) return '#f5a623';
    return '#e5484d';
  }

  drawParts(ctx) {
    const game = this.game;
    const eng = game.engine;
    const showStress = game.stressView;
    for (const part of game.parts) {
      if (part.removed) continue;
      const mat = MATERIALS[part.mat] || MATERIALS.wood;
      if (part.kind === 'egg') {
        const p = eng.points[part.pts[0]];
        if (!p || p.dead) continue;
        this.drawEgg(ctx, p, part.data.cracked);
        continue;
      }
      if (part.kind === 'bomb') {
        const p = eng.points[part.pts[0]];
        if (!p || p.dead) continue;
        this.drawBomb(ctx, p, part.data);
        continue;
      }
      if (part.kind === 'ball' || part.kind === 'wheel' || part.kind === 'motor') {
        const p = eng.points[part.pts[0]];
        if (!p || p.dead) continue;
        this.drawWheel(ctx, p, part);
        continue;
      }
      // Blocks (stone / plank / truck body): draw as filled quads.
      if (part.kind === 'stone' || part.kind === 'plank' || part.kind === 'truckBody') {
        this.drawQuad(ctx, part, mat);
        continue;
      }
      // Beams / ropes / springs: draw constraints.
      for (const ci of part.cons) {
        const c = eng.cons[ci];
        if (!c || c.dead) continue;
        const a = eng.points[c.a];
        const b = eng.points[c.b];
        if (!a || !b || a.dead || b.dead) continue;
        if (c.kind === 'rope') {
          ctx.strokeStyle = mat.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        } else if (c.kind === 'spring') {
          this.drawSpring(ctx, a, b, mat.color);
        } else {
          const color = showStress ? this.stressColor(c.strain, mat.color) : mat.color;
          const w = part.mat === 'steel' ? 7 : 8;
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.strokeStyle = mat.dark;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        // Joint dots.
        ctx.fillStyle = '#e8f0f8';
        for (const p of [a, b]) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Pinned points get a green ring.
    for (const p of eng.points) {
      if (p.dead || !p.pin) continue;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawQuad(ctx, part, mat) {
    const eng = this.game.engine;
    // Only the 4 corner points form the visible quad; the edge midpoints
    // (pts[4..7]) are physics contact points and must not join the outline.
    const pts = part.pts.slice(0, 4).map((i) => eng.points[i]).filter((p) => p && !p.dead);
    if (pts.length < 3) return;
    ctx.fillStyle = mat.color;
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (part.kind === 'truckBody') {
      ctx.fillStyle = '#f5b942';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      ctx.fillText('SUPPLY', cx, cy + 4);
    }
  }

  drawWheel(ctx, p, part) {
    const mat = MATERIALS[part.mat] || MATERIALS.wheel;
    const r = part.data.r || p.r;
    ctx.fillStyle = mat.color;
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spokes.
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    const rot = (this.game.engine.time * (part.mat === 'motor' ? 2.4 : 1.2)) % (Math.PI * 2);
    for (let i = 0; i < 3; i++) {
      const a = rot + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (r - 3), p.y + Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    ctx.fillStyle = '#2b2f38';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBomb(ctx, p, data) {
    ctx.fillStyle = '#20242e';
    ctx.strokeStyle = '#e5484d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e5484d';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', p.x, p.y + 4);
    // Fuse spark.
    const t = this.game.engine.time;
    const fx = p.x + 8;
    const fy = p.y - 10 + Math.sin(t * 9) * 2;
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(fx, fy, 3, 0, Math.PI * 2);
    ctx.fill();
    if (data.armed) {
      ctx.strokeStyle = 'rgba(229,72,77,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 15 + Math.sin(t * 12) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawEgg(ctx, p, cracked) {
    ctx.fillStyle = cracked ? '#c9b896' : '#f3e6c8';
    ctx.strokeStyle = '#8a7a52';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (cracked) {
      ctx.strokeStyle = '#5c4d2e';
      ctx.beginPath();
      ctx.moveTo(p.x - 6, p.y - 4);
      ctx.lineTo(p.x, p.y + 2);
      ctx.lineTo(p.x + 6, p.y - 5);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#8a7a52';
      ctx.beginPath();
      ctx.arc(p.x - 3, p.y - 4, 1.6, 0, Math.PI * 2);
      ctx.arc(p.x + 4, p.y - 2, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSpring(ctx, a, b, color) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const coils = 6;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < coils; i++) {
      const t = i / coils;
      const off = (i % 2 === 0 ? 1 : -1) * 7;
      ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  drawDragPreview(ctx) {
    const game = this.game;
    const t = game.tools;
    if (!t.dragStart || !t.dragNow) return;
    const m = MATERIALS[t.current];
    if (!m) return;
    const { x: x1, y: y1 } = t.dragStart;
    const { x: x2, y: y2 } = t.dragNow;
    ctx.strokeStyle = m.color;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const len = Math.round(Math.hypot(x2 - x1, y2 - y1));
    ctx.fillText(`${m.name} · ${len}px`, x2 + 10, y2 - 8);
  }

  drawVignette(ctx, W, H) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(8,8,20,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}
