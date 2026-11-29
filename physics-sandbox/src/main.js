// LOADLINE — game state and main loop: scenes, challenges, budget, undo,
// save/load, bombs, truck and egg helpers. Written fresh for this entry.

import { Engine } from './engine.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Tools } from './tools.js';
import { UI } from './ui.js';
import { SoundKit } from './audio.js';
import { Particles } from './particles.js';
import { ChallengeRun } from './challenges.js';
import { installShotsApi } from './shots.js';
import { MATERIALS, lengthCost, buildBallPart } from './materials.js';
import { GROUND_Y, flatGround, towerYard, dominoRun, pendulumScene, setupChallenge, CHALLENGES } from './levels.js';
import { clamp, fmtMoney } from './util.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = new Engine();
    this.renderer = new Renderer(this);
    this.particles = new Particles();
    this.sounds = new SoundKit();
    this.tools = new Tools(this);
    this.ui = new UI(this);
    this.input = new Input(this, canvas);
    this.challenge = new ChallengeRun(this);
    this.parts = [];
    this.labels = [];
    this.paused = false;
    this.stressView = false;
    this.gridOn = true;
    this.soundOn = true;
    this.speed = 1;
    this.gravityMul = 1;
    this.windVal = 0;
    this.mode = 'sandbox';
    this.scene = 'tower';
    this.spent = 0;
    this.undoStack = [];
    this.bombs = [];
    this.truckParts = [];
    this.towerParts = [];
    this.eggPart = null;
    this.challengeSetup = null;
    this.lastTick = 0;
    this.fps = 60;
    this.frameCount = 0;
    this.hover = null;

    this.engine.onBreak = (c, x, y) => {
      this.particles.debris(x, y, '#d9a05a');
      this.sounds.snap();
    };
    this.engine.onImpact = (p, speed) => {
      if (p.egg && speed > 520 && !this.eggCracked) {
        this.crackEgg(p);
        return;
      }
      if (speed > 420) {
        this.sounds.thud(speed);
        this.particles.sparks(p.x, p.y - p.r, '#ffe9a8');
      }
    };
    this.engine.onSplash = (x, y) => {
      this.particles.splash(x, y);
      this.sounds.noise(0.3, 0.4, 900);
    };

    installShotsApi(this);
    this.loadScene('tower');
    this.ui.setStatus('Wood beam — drag to place. Cost scales with length.');
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // ---- parts ----

  addPart(part, cost) {
    part.id = this.parts.length + 1;
    part.removed = false;
    part.cost = cost || 0;
    part.spent = part.cost;
    this.parts.push(part);
    this.spent += part.cost;
    this.refreshCounts();
    return part;
  }

  removePart(part) {
    this.pushUndo();
    part.removed = true;
    for (const ci of part.cons || []) {
      const c = this.engine.cons[ci];
      if (c) c.dead = true;
    }
    for (const pi of part.pts || []) {
      const p = this.engine.points[pi];
      if (p) p.dead = true;
    }
    this.spent -= part.cost || 0;
    this.refreshCounts();
  }

  clearUserParts() {
    this.pushUndo();
    for (const part of this.parts) {
      if (part.group === 0 && !part.removed) {
        part.removed = true;
        for (const ci of part.cons || []) {
          const c = this.engine.cons[ci];
          if (c) c.dead = true;
        }
        for (const pi of part.pts || []) {
          const p = this.engine.points[pi];
          if (p) p.dead = true;
        }
        this.spent -= part.cost || 0;
      }
    }
    this.bombs.length = 0;
    this.particles.clear();
    this.refreshCounts();
    this.ui.setStatus('Cleared your parts. Scene parts stay.');
    this.ui.toast('Cleared your parts. Scene parts stay.');
  }

  // ---- scenes ----

  resetWorld() {
    this.engine.reset();
    this.parts.length = 0;
    this.labels.length = 0;
    this.spent = 0;
    this.undoStack.length = 0;
    this.bombs.length = 0;
    this.truckParts = [];
    this.towerParts = [];
    this.eggPart = null;
    this.eggCracked = false;
    this.challengeSetup = null;
    this.particles.clear();
    this.ui.hideResult();
  }

  loadScene(id) {
    this.challenge.stop();
    this.mode = 'sandbox';
    this.scene = id;
    this.resetWorld();
    const add = (p) => this.addPart(p, 0);
    if (id === 'tower') this.labels = towerYard(this.engine, add);
    else if (id === 'domino') this.labels = dominoRun(this.engine, add);
    else if (id === 'pendulum') this.labels = pendulumScene(this.engine, add);
    else this.labels = flatGround(this.engine);
    this.ui.setChallengePanel(null);
    this.ui.setBudget('');
    this.ui.setStatus(`${id === 'tower' ? 'Tower yard' : id === 'domino' ? 'Domino run' : 'Pendulum'} — build, then press Space to run it.`);
    this.refreshCounts();
    this.syncTabs();
  }

  // ---- challenges ----

  showSandbox() {
    if (this.mode === 'sandbox') return;
    this.loadScene(this.scene);
  }

  showChallenges() {
    this.mode = 'challenges';
    this.syncTabs();
    this.ui.showPicker();
    this.ui.setStatus('Pick a challenge. Build within budget, then Run test.');
  }

  showChallengePicker() {
    this.challenge.stop();
    this.loadScene(this.scene);
    this.mode = 'challenges';
    this.syncTabs();
    this.ui.showPicker();
  }

  openChallenge(id) {
    const def = CHALLENGES.find((c) => c.id === id);
    if (!def) return;
    this.mode = 'challenges';
    this.resetWorld();
    const add = (p) => this.addPart(p, 0);
    this.challengeSetup = setupChallenge(this.engine, add, id);
    this.labels = this.challengeSetup.labels || [];
    if (this.challengeSetup.truck) this.truckParts = this.challengeSetup.truck;
    // The truck stays parked while the player builds; Run test starts it.
    this.setTruckRunning(false);
    if (this.challengeSetup.tower) this.towerParts = this.challengeSetup.tower;
    if (this.challengeSetup.egg) this.eggPart = this.challengeSetup.egg;
    this.challenge.start(id);
    this.ui.setChallengePanel(def, 'building');
    this.ui.setBudget(`Budget ${fmtMoney(def.budget)} · spent ${fmtMoney(0)}`);
    this.ui.setStatus(`${def.name} — ${def.hint}`);
    this.refreshCounts();
    this.syncTabs();
  }

  reloadChallenge(id) {
    this.openChallenge(id);
  }

  syncTabs() {
    const sb = document.getElementById('tab-sandbox');
    const ch = document.getElementById('tab-challenges');
    if (sb) sb.classList.toggle('active', this.mode === 'sandbox');
    if (ch) ch.classList.toggle('active', this.mode === 'challenges');
  }

  runTest() {
    if (this.mode !== 'challenges' || !this.challenge.active) {
      this.ui.toast('Open a challenge first, then Run test.');
      return;
    }
    if (this.paused) this.togglePause();
    this.challenge.runTest();
    this.ui.setStatus('Test running…');
    this.sounds.click();
  }

  resetTest() {
    this.challenge.resetTest();
    this.ui.setStatus('Challenge reset. Build again.');
  }

  onChallengeEnd(won, text) {
    this.ui.showResult(won, text);
    if (won) this.sounds.win();
    else this.sounds.fail();
    this.setTruckRunning(false);
  }

  // ---- budget ----

  budgetLeft() {
    if (this.mode !== 'challenges' || !this.challenge.active) return Infinity;
    const def = CHALLENGES.find((c) => c.id === this.challenge.active);
    return Math.max(0, (def ? def.budget : 0) - this.spent);
  }

  budgetLeftText() {
    const left = this.budgetLeft();
    return left === Infinity ? '' : fmtMoney(left);
  }

  refreshCounts() {
    const n = this.parts.filter((p) => !p.removed).length;
    this.ui.setPartsCount(n);
    if (this.mode === 'challenges' && this.challenge.active) {
      const def = CHALLENGES.find((c) => c.id === this.challenge.active);
      this.ui.setBudget(`Budget ${fmtMoney(def.budget)} · spent ${fmtMoney(this.spent)} · left ${fmtMoney(this.budgetLeft())}`);
    }
  }

  // ---- toggles ----

  togglePause() {
    this.paused = !this.paused;
    this.ui.setPlayLabel(this.paused);
    this.ui.setStatus(this.paused ? 'Paused. Press Space to run.' : 'Running.');
  }

  toggleStress() {
    this.stressView = !this.stressView;
    this.ui.setToggle('btn-stress', `Stress view: ${this.stressView ? 'on' : 'off'}`);
  }

  toggleSound() {
    this.soundOn = !this.soundOn;
    this.sounds.setEnabled(this.soundOn);
    this.ui.setToggle('btn-sound', `Sound: ${this.soundOn ? 'on' : 'off'}`);
  }

  toggleGrid() {
    this.gridOn = !this.gridOn;
    this.ui.setToggle('btn-grid', `Grid: ${this.gridOn ? 'on' : 'off'}`);
  }

  setSpeed(v) {
    this.speed = clamp(v, 0.2, 2);
    this.ui.setSliderLabel('speed-val', `${this.speed.toFixed(1)}×`);
  }

  setGravity(v) {
    this.gravityMul = clamp(v, 0.2, 2);
    this.engine.gravity = 900 * this.gravityMul;
    this.ui.setSliderLabel('gravity-val', `${this.gravityMul.toFixed(1)}×`);
  }

  setWind(v) {
    this.windVal = clamp(v, -300, 300);
    this.engine.wind = this.windVal;
    this.ui.setSliderLabel('wind-val', `${Math.round(this.windVal)}`);
  }

  setBrush(v) {
    this.tools.brush = clamp(v, 0.6, 2);
    this.ui.setSliderLabel('brush-val', `${this.tools.brush.toFixed(1)}×`);
  }

  // ---- undo / save / load ----

  snapshot() {
    const pts = this.engine.points.map((p) => (p.dead ? null : {
      x: p.x, y: p.y, ox: p.ox, oy: p.oy, invMass: p.invMass, r: p.r,
      pin: p.pin, egg: p.egg, motor: p.motor, motorPower: p.motorPower, group: p.group,
    }));
    const cons = this.engine.cons.map((c) => (c.dead ? null : {
      a: c.a, b: c.b, rest: c.rest, kind: c.kind, breakAt: c.breakAt, mat: c.mat, group: c.group, stiff: c.stiff,
    }));
    const parts = this.parts.map((p) => ({
      kind: p.kind, mat: p.mat, pts: p.pts, cons: p.cons, cost: p.cost,
      data: p.data || {}, removed: p.removed, pinned: !!p.pinned,
    }));
    return JSON.stringify({ pts, cons, parts, spent: this.spent });
  }

  restore(json) {
    try {
      const s = JSON.parse(json);
      this.engine.points.length = 0;
      this.engine.cons.length = 0;
      for (const p of s.pts) {
        if (!p) {
          this.engine.points.push({ dead: true, x: 0, y: 0, ox: 0, oy: 0, invMass: 0, r: 0 });
          continue;
        }
        this.engine.points.push({ ...p, dead: false, vx: 0, vy: 0, wasWet: false });
      }
      for (const c of s.cons) {
        if (!c) {
          this.engine.cons.push({ dead: true });
          continue;
        }
        this.engine.cons.push({ ...c, dead: false, strain: 0 });
      }
      this.parts.length = 0;
      for (const p of s.parts) this.parts.push({ ...p, data: p.data || {} });
      this.spent = s.spent || 0;
      // Re-derive live references (restore rebuilds part objects).
      this.truckParts = this.parts.filter((p) => p.data.isTruck || p.data.isTruckWheel);
      this.eggPart = this.parts.find((p) => p.kind === 'egg') || null;
      this.towerParts = this.parts.filter((p) => p.group === 2 && (p.kind === 'stone' || p.kind === 'wood'));
      this.refreshCounts();
      return true;
    } catch {
      return false;
    }
  }

  pushUndo() {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > 30) this.undoStack.shift();
  }

  undo() {
    const s = this.undoStack.pop();
    if (!s) {
      this.ui.toast('Nothing to undo.');
      return;
    }
    // Each snapshot is the state BEFORE one action; restoring it undoes it.
    this.restore(s);
    this.refreshCounts();
  }

  saveBuild() {
    try {
      localStorage.setItem('loadline-save', this.snapshot());
      this.ui.toast('Build saved.');
    } catch {
      this.ui.toast('Could not save in this browser.', 'bad');
    }
  }

  loadBuild() {
    try {
      const s = localStorage.getItem('loadline-save');
      if (!s) {
        this.ui.toast('No saved build yet.');
        return;
      }
      if (this.restore(s)) this.ui.toast('Build loaded.');
      else this.ui.toast('Saved build could not be read.', 'bad');
    } catch {
      this.ui.toast('Could not load in this browser.', 'bad');
    }
  }

  // ---- truck / egg / tower helpers ----

  setTruckRunning(on) {
    for (const part of this.truckParts) {
      for (const pi of part.pts) {
        const p = this.engine.points[pi];
        if (p && p.motor) p.motorPower = on ? 1 : 0;
      }
    }
  }

  truckCenter() {
    if (!this.truckParts.length) return null;
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const part of this.truckParts) {
      for (const pi of part.pts) {
        const p = this.engine.points[pi];
        if (p && !p.dead) {
          sx += p.x;
          sy += p.y;
          n++;
        }
      }
    }
    return n ? { x: sx / n, y: sy / n } : null;
  }

  truckPartsGone() {
    const c = this.truckCenter();
    if (!c) return false;
    return c.y > 700 || (c.x > 350 && c.x < 650 && c.y > 640);
  }

  countFallenTowerBlocks() {
    let n = 0;
    for (const part of this.towerParts) {
      if (part.removed) continue;
      let cx = 0;
      let cy = 0;
      let cnt = 0;
      for (const pi of part.pts) {
        const p = this.engine.points[pi];
        if (p && !p.dead) {
          cx += p.x;
          cy += p.y;
          cnt++;
        }
      }
      if (!cnt) continue;
      cx /= cnt;
      cy /= cnt;
      const moved = Math.abs(cx - (part.data.homeX ?? cx)) > 25;
      if (cy > 585 && moved) n++;
    }
    return n;
  }

  eggState() {
    if (!this.eggPart) return null;
    const p = this.engine.points[this.eggPart.pts[0]];
    if (!p || p.dead) return { cracked: true, gone: true };
    return { cracked: !!this.eggPart.data.cracked, gone: false, x: p.x, y: p.y };
  }

  crackEgg(p) {
    if (this.eggPart) this.eggPart.data.cracked = true;
    this.eggCracked = true;
    this.particles.burst(p.x, p.y, { count: 12, color: '#f3e6c8', speed: 160, life: 0.6, size: 3 });
    this.sounds.crack();
  }

  spawnWrecker() {
    // A heavy iron ball dropped above the egg once the test runs.
    const part = buildBallPart(this.engine, 640 + (Math.random() * 60 - 30), 40, 26, 'ball', 2);
    part.cost = 0;
    this.addPart(part, 0);
    return part;
  }

  highestPlayerY() {
    let top = null;
    for (const part of this.parts) {
      if (part.removed || part.group !== 0) continue;
      for (const pi of part.pts) {
        const p = this.engine.points[pi];
        if (p && !p.dead) {
          if (top === null || p.y < top) top = p.y;
        }
      }
    }
    return top;
  }

  // ---- bombs ----

  explodeBomb(part) {
    const p = this.engine.points[part.pts[0]];
    if (!p || p.dead) return;
    const bx = p.x;
    const by = p.y;
    part.removed = true;
    p.dead = true;
    this.particles.burst(bx, by, { count: 40, color: '#ff9a3d', speed: 520, life: 0.9, size: 5 });
    this.particles.burst(bx, by, { count: 20, color: '#5a5a5a', speed: 300, life: 1.1, size: 6 });
    this.sounds.boom();
    const R = 260;
    for (const q of this.engine.points) {
      if (q.dead || q.pin || q.invMass === 0) continue;
      const dx = q.x - bx;
      const dy = q.y - by;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < R && d > 1) {
        const f = (1 - d / R) * 620;
        q.x += (dx / d) * f * 0.016;
        q.y += (dy / d) * f * 0.016 - 30 * 0.016;
        q.ox = q.x - (dx / d) * f * 0.05;
        q.oy = q.y - (dy / d) * f * 0.05;
      }
    }
    // Break nearby weak constraints.
    for (const c of this.engine.cons) {
      if (c.dead) continue;
      const a = this.engine.points[c.a];
      const b = this.engine.points[c.b];
      if (!a || !b) continue;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      if (Math.hypot(mx - bx, my - by) < R * 0.6 && c.breakAt > 0) {
        c.dead = true;
        this.particles.debris(mx, my, '#d9a05a');
      }
    }
    this.refreshCounts();
  }

  updateBombs(dt) {
    for (const part of this.parts) {
      if (part.removed || part.kind !== 'bomb') continue;
      if (!part.data.armed) {
        part.data.armed = true;
        part.data.timer = part.data.fuse;
      }
      part.data.timer -= dt;
      if (part.data.timer <= 0) this.explodeBomb(part);
    }
  }

  // ---- main loop ----

  tick(dt) {
    if (!this.paused) {
      this.engine.step(dt, this.speed);
      this.updateBombs(dt);
      this.challenge.update(dt);
    }
    this.particles.update(dt);
  }

  loop(t) {
    const now = t / 1000;
    let dt = this.lastTick ? now - this.lastTick : 1 / 60;
    this.lastTick = now;
    if (dt > 0.1) dt = 0.1;
    this.frameCount++;
    if (this.frameCount % 30 === 0) this.fps = Math.round(1 / Math.max(dt, 0.001));
    this.tick(dt);
    // Clock + status.
    this.ui.setClock(`${this.engine.time.toFixed(1)}s`);
    // Grid overlay.
    this.renderer.draw(this.ctx);
    if (this.gridOn) this.drawGrid();
    requestAnimationFrame(this.loop);
  }

  drawGrid() {
    const ctx = this.ctx;
    const cam = this.input.cam;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    const step = 40 * cam.zoom;
    const x0 = ((-cam.x * cam.zoom) % step + step) % step;
    const y0 = ((-cam.y * cam.zoom) % step + step) % step;
    ctx.beginPath();
    for (let x = x0; x <= 1280; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 800);
    }
    for (let y = y0; y <= 800; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(1280, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}
