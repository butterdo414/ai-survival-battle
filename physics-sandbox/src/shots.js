// LOADLINE — deterministic staging hooks for screenshots and tests.
// Exposes a small window.__loadline API the screenshot script drives; the game
// itself never depends on it. Written fresh for this entry.

import { buildBlockPart, buildBombPart } from './materials.js';

export function installShotsApi(game) {
  window.__loadline = {
    game,
    // Load a sandbox scene by id: tower | domino | pendulum.
    scene(id) {
      game.loadScene(id);
      return true;
    },
    // Open a challenge by id: bridge | demolish | egg | tower.
    challenge(id) {
      game.openChallenge(id);
      return true;
    },
    // Place a part directly (used to stage exact compositions).
    placeBeam(x1, y1, x2, y2, mat) {
      const g = game;
      const part = g.tools.weldedBeam(x1, y1, x2, y2, mat || 'wood');
      if (!part) return false;
      part.cost = 0;
      g.addPart(part, 0);
      return true;
    },
    placeBlock(x, y, w, h, mat) {
      const part = buildBlockPart(game.engine, x, y, w, h, mat || 'stone', 0);
      part.cost = 0;
      game.addPart(part, 0);
      return true;
    },
    // Place a bomb directly (staging use).
    placeBomb(x, y) {
      const part = buildBombPart(game.engine, x, y, 0);
      part.cost = 0;
      game.addPart(part, 0);
      if (game.challenge.active === 'demolish') game.challenge.bombsUsed++;
      return true;
    },
    pin(x, y) {
      const g = game;
      let best = -1;
      let bestD = 30;
      for (let i = 0; i < g.engine.points.length; i++) {
        const p = g.engine.points[i];
        if (p.dead) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = i; }
      }
      if (best < 0) return false;
      const p = g.engine.points[best];
      p.pin = true;
      p.invMass = 0;
      return true;
    },
    // Run the challenge test.
    run() {
      game.runTest();
      return true;
    },
    // Current snapshot for the test driver.
    state() {
      const eng = game.engine;
      return {
        parts: game.parts.filter((p) => !p.removed).length,
        points: eng.points.filter((p) => !p.dead).length,
        time: +eng.time.toFixed(2),
        paused: game.paused,
        challenge: game.challenge.active,
        phase: game.challenge.phase,
        bombsUsed: game.challenge.bombsUsed,
      };
    },
    // Truck centre for the bridge shot.
    truck() {
      return game.truckCenter();
    },
    // Pause / resume the simulation.
    setPaused(p) {
      game.paused = !!p;
      game.ui.setPlayLabel(game.paused);
      return game.paused;
    },
    // Step the simulation a fixed number of frames (deterministic-ish).
    stepFrames(n) {
      for (let i = 0; i < n; i++) game.tick(1 / 60);
      return true;
    },
  };
}
