// LOADLINE — lightweight particle system for impacts, breaks and splashes.
// Written fresh for this entry.

import { clamp } from './util.js';

export class Particles {
  constructor() {
    this.list = [];
  }

  burst(x, y, opts) {
    const o = opts || {};
    const n = o.count || 14;
    const color = o.color || '#ffd27a';
    const speed = o.speed || 260;
    const life = o.life || 0.7;
    const size = o.size || 3;
    const up = o.up || 0;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.list.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - up,
        life: life * (0.5 + Math.random() * 0.7),
        maxLife: life,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        grav: o.grav === undefined ? 500 : o.grav,
      });
    }
    if (this.list.length > 600) this.list.splice(0, this.list.length - 600);
  }

  sparks(x, y, color) {
    this.burst(x, y, { count: 10, color: color || '#ffe9a8', speed: 200, life: 0.45, size: 2.5 });
  }

  debris(x, y, color) {
    this.burst(x, y, { count: 18, color: color || '#c98f4a', speed: 300, life: 0.9, size: 4 });
  }

  splash(x, y) {
    this.burst(x, y, { count: 22, color: '#5fb8c9', speed: 240, life: 0.8, size: 3.5, up: 120 });
  }

  update(dt) {
    const g = dt;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= g;
      if (p.life <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      p.vy += p.grav * g;
      p.x += p.vx * g;
      p.y += p.vy * g;
    }
  }

  draw(ctx, cam) {
    for (const p of this.list) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const sx = (p.x - cam.x) * cam.zoom;
      const sy = (p.y - cam.y) * cam.zoom;
      const r = Math.max(1, p.size * cam.zoom);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  clear() {
    this.list.length = 0;
  }
}
