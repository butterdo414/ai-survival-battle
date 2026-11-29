// LOADLINE — mouse, keyboard and camera (pan / zoom). Written fresh for this entry.

import { clamp } from './util.js';

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.cam = { x: 0, y: 0, zoom: 1 };
    this.panning = false;
    this.panStart = { x: 0, y: 0 };
    this.camStart = { x: 0, y: 0 };
    this.spaceDown = false;
    this.bind();
    this.frameCamera();
  }

  frameCamera() {
    // Fit the 1280-wide world view: show x 0..1280 at zoom 1.
    this.cam.x = 0;
    this.cam.y = 0;
    this.cam.zoom = 1;
  }

  toWorld(cx, cy) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = ((cx - rect.left) / rect.width) * 1280;
    const sy = ((cy - rect.top) / rect.height) * 800;
    return {
      x: sx / this.cam.zoom + this.cam.x,
      y: sy / this.cam.zoom + this.cam.y,
    };
  }

  bind() {
    const cv = this.canvas;
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('mousedown', (e) => {
      const w = this.toWorld(e.clientX, e.clientY);
      if (e.button === 1 || e.button === 2 || (e.button === 0 && this.game.tools.current === 'grab' && !this.game.tools.partAt(w.x, w.y))) {
        this.panning = true;
        this.panStart = { x: e.clientX, y: e.clientY };
        this.camStart = { x: this.cam.x, y: this.cam.y };
        return;
      }
      if (e.button === 0) this.game.tools.mouseDown(w.x, w.y);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.panning) {
        const rect = cv.getBoundingClientRect();
        const dx = ((e.clientX - this.panStart.x) / rect.width) * 1280;
        const dy = ((e.clientY - this.panStart.y) / rect.height) * 800;
        this.cam.x = clamp(this.camStart.x - dx / this.cam.zoom, -600, 1400);
        this.cam.y = clamp(this.camStart.y - dy / this.cam.zoom, -260, 260);
        return;
      }
      const w = this.toWorld(e.clientX, e.clientY);
      this.game.tools.mouseMove(w.x, w.y);
      this.game.hover = w;
    });
    window.addEventListener('mouseup', (e) => {
      if (this.panning) {
        this.panning = false;
        return;
      }
      if (e.button === 0) {
        const w = this.toWorld(e.clientX, e.clientY);
        this.game.tools.mouseUp(w.x, w.y);
      }
    });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      const before = this.toWorld(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      this.cam.zoom = clamp(this.cam.zoom * factor, 0.5, 2.2);
      const after = this.toWorld(e.clientX, e.clientY);
      this.cam.x += before.x - after.x;
      this.cam.y += before.y - after.y;
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      const g = this.game;
      if (k === ' ') {
        e.preventDefault();
        if (!this.spaceDown) {
          this.spaceDown = true;
          g.togglePause();
        }
        return;
      }
      if (k === 'z') { g.undo(); return; }
      if (k === 'c') { g.clearUserParts(); return; }
      if (k === 'r') { g.runTest(); return; }
      if (k === 'v') { g.toggleStress(); return; }
      if (k === 'm') { g.toggleSound(); return; }
      if (k === 'e') { g.tools.setTool('erase'); return; }
      if (k === 'g') { g.tools.setTool('grab'); return; }
      if (k === 'q') { g.tools.setTool('pin'); return; }
      const digitMap = { 1: 'wood', 2: 'steel', 3: 'stone', 4: 'plank', 5: 'rope', 6: 'spring', 7: 'wheel', 8: 'motor', 9: 'ball', 0: 'bomb' };
      if (digitMap[k] !== undefined) g.tools.setTool(digitMap[k]);
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === ' ') this.spaceDown = false;
    });
  }
}
