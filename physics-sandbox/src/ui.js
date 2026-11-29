// LOADLINE — DOM interface: toolbar, side panels, challenge picker, toasts.
// Written fresh for this entry.

import { MATERIALS, TOOL_ORDER } from './materials.js';
import { CHALLENGES } from './levels.js';
import { fmtMoney } from './util.js';

export class UI {
  constructor(game) {
    this.game = game;
    this.toolButtons = {};
    this.toastTimer = null;
    this.build();
  }

  el(id) {
    return document.getElementById(id);
  }

  build() {
    this.buildTools();
    this.buildSide();
    this.buildChallengePicker();
    this.el('tab-sandbox').addEventListener('click', () => this.game.showSandbox());
    this.el('tab-challenges').addEventListener('click', () => this.game.showChallenges());
    this.el('btn-play').addEventListener('click', () => this.game.togglePause());
    this.el('btn-stress').addEventListener('click', () => this.game.toggleStress());
    this.el('btn-sound').addEventListener('click', () => this.game.toggleSound());
    this.el('btn-grid').addEventListener('click', () => this.game.toggleGrid());
    this.el('btn-undo').addEventListener('click', () => this.game.undo());
    this.el('btn-clear').addEventListener('click', () => this.game.clearUserParts());
    this.el('btn-save').addEventListener('click', () => this.game.saveBuild());
    this.el('btn-load').addEventListener('click', () => this.game.loadBuild());
    this.el('btn-run').addEventListener('click', () => this.game.runTest());
    this.el('btn-reset').addEventListener('click', () => this.game.resetTest());
    this.el('btn-back').addEventListener('click', () => this.game.showChallengePicker());
    this.el('btn-close-ch').addEventListener('click', () => this.game.showSandbox());
    const bindSlider = (id, fn) => {
      const s = this.el(id);
      if (s) s.addEventListener('input', () => fn(parseFloat(s.value)));
    };
    bindSlider('slider-speed', (v) => this.game.setSpeed(v));
    bindSlider('slider-gravity', (v) => this.game.setGravity(v));
    bindSlider('slider-wind', (v) => this.game.setWind(v));
    bindSlider('slider-brush', (v) => this.game.setBrush(v));
  }

  buildTools() {
    const wrap = this.el('tool-list');
    wrap.innerHTML = '';
    for (const key of TOOL_ORDER) {
      const m = MATERIALS[key];
      const b = document.createElement('button');
      b.className = 'tool-btn';
      b.dataset.tool = key;
      b.innerHTML = `<span class="swatch" style="background:${m.color}"></span>
        <span class="tool-name">${m.name}</span>
        <span class="tool-cost">${m.cost > 0 ? fmtMoney(m.cost) : ''}</span>
        <span class="tool-key">${m.key}</span>`;
      b.addEventListener('click', () => this.game.tools.setTool(key));
      wrap.appendChild(b);
      this.toolButtons[key] = b;
    }
    this.refreshToolButtons();
  }

  buildSide() {
    const scenes = this.el('scene-list');
    scenes.innerHTML = '';
    const defs = [
      { id: 'tower', label: 'Tower yard' },
      { id: 'domino', label: 'Domino run' },
      { id: 'pendulum', label: 'Pendulum' },
    ];
    for (const d of defs) {
      const b = document.createElement('button');
      b.className = 'side-btn';
      b.textContent = d.label;
      b.addEventListener('click', () => this.game.loadScene(d.id));
      scenes.appendChild(b);
    }
  }

  buildChallengePicker() {
    const wrap = this.el('challenge-cards');
    wrap.innerHTML = '';
    for (const c of CHALLENGES) {
      const card = document.createElement('button');
      card.className = 'challenge-card';
      card.innerHTML = `<span class="ch-name">${c.name}</span>
        <span class="ch-goal">${c.goal}</span>
        <span class="ch-budget">Budget ${fmtMoney(c.budget)}</span>`;
      card.addEventListener('click', () => this.game.openChallenge(c.id));
      wrap.appendChild(card);
    }
  }

  refreshToolButtons() {
    const cur = this.game.tools.current;
    for (const [key, b] of Object.entries(this.toolButtons)) {
      b.classList.toggle('active', key === cur);
    }
  }

  setStatus(text) {
    const s = this.el('status-line');
    if (s) s.textContent = text;
  }

  setClock(text) {
    const c = this.el('clock');
    if (c) c.textContent = text;
  }

  setPartsCount(n) {
    const p = this.el('parts-count');
    if (p) p.textContent = `${n} parts`;
  }

  setBudget(text) {
    // The live budget shows in two places: the top stats bar and the
    // challenge panel. Both must stay in sync when spending changes.
    for (const id of ['budget-line', 'ch-panel-budget']) {
      const b = this.el(id);
      if (b) b.textContent = text;
    }
  }

  setPlayLabel(paused) {
    const b = this.el('btn-play');
    if (b) b.textContent = paused ? 'Play' : 'Pause';
  }

  setToggle(id, label) {
    const b = this.el(id);
    if (b) b.textContent = label;
  }

  setSliderLabel(id, text) {
    const s = this.el(id);
    if (s) s.textContent = text;
  }

  showToastArea(html) {
    const t = this.el('toast');
    if (!t) return;
    t.innerHTML = html;
    t.classList.add('show');
  }

  hideToast() {
    const t = this.el('toast');
    if (t) t.classList.remove('show');
  }

  toast(text, kind) {
    const t = this.el('toast');
    if (!t) return;
    t.textContent = text;
    t.className = 'toast show ' + (kind || '');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.hideToast(), 2600);
  }

  showResult(won, text) {
    const box = this.el('result-box');
    const title = this.el('result-title');
    const body = this.el('result-body');
    if (!box || !title || !body) return;
    title.textContent = won ? '★ PASSED ★' : '✕ FAILED ✕';
    title.className = won ? 'pass' : 'fail';
    body.textContent = text;
    box.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => box.classList.remove('show'), 7000);
  }

  hideResult() {
    const box = this.el('result-box');
    if (box) box.classList.remove('show');
  }

  setChallengePanel(challenge, phase) {
    const panel = this.el('challenge-panel');
    const picker = this.el('challenge-picker');
    if (!challenge) {
      if (panel) panel.style.display = 'none';
      if (picker) picker.style.display = 'none';
      return;
    }
    if (picker) picker.style.display = 'none';
    if (panel) {
      panel.style.display = 'block';
      const name = this.el('ch-panel-name');
      const goal = this.el('ch-panel-goal');
      const hint = this.el('ch-panel-hint');
      const budget = this.el('ch-panel-budget');
      if (name) name.textContent = challenge.name;
      if (goal) goal.textContent = challenge.goal;
      if (hint) hint.textContent = 'Tip: ' + challenge.hint;
      if (budget) budget.textContent = 'Budget ' + fmtMoney(challenge.budget);
    }
  }

  showPicker() {
    const panel = this.el('challenge-panel');
    const picker = this.el('challenge-picker');
    if (panel) panel.style.display = 'none';
    if (picker) picker.style.display = 'block';
  }
}
