// LOADLINE — challenge run logic: starting a test, judging win/fail, timers.
// Written fresh for this entry.

import { GROUND_Y } from './levels.js';

export class ChallengeRun {
  constructor(game) {
    this.game = game;
    this.active = null;   // challenge id or null
    this.phase = 'idle';  // idle | building | running | won | lost
    this.timer = 0;
    this.holdTimer = 0;
    this.bombsUsed = 0;
    this.resultText = '';
    this.dropDone = false;
    this.wrecker = null;
  }

  start(id) {
    this.active = id;
    this.phase = 'building';
    this.timer = 0;
    this.holdTimer = 0;
    this.bombsUsed = 0;
    this.resultText = '';
    this.dropDone = false;
    this.wrecker = null;
  }

  stop() {
    this.active = null;
    this.phase = 'idle';
    this.resultText = '';
    this.wrecker = null;
  }

  // Called when the player presses Run test.
  runTest() {
    if (!this.active || this.phase === 'running') return;
    this.phase = 'running';
    this.timer = 0;
    this.holdTimer = 0;
    this.dropDone = false;
    const g = this.game;
    if (this.active === 'bridge') {
      g.setTruckRunning(true);
    }
    if (this.active === 'egg') {
      // Drop the wrecking ball after a short beat.
      setTimeout(() => {
        if (this.phase !== 'running') return;
        const ball = g.spawnWrecker();
        this.wrecker = ball;
        this.dropDone = true;
      }, 900);
    }
  }

  resetTest() {
    if (!this.active) return;
    this.game.reloadChallenge(this.active);
    this.phase = 'building';
    this.timer = 0;
    this.holdTimer = 0;
    this.bombsUsed = 0;
    this.resultText = '';
    this.dropDone = false;
    this.wrecker = null;
  }

  win(text) {
    if (this.phase !== 'running') return;
    this.phase = 'won';
    this.resultText = text;
    this.game.onChallengeEnd(true, text);
  }

  lose(text) {
    if (this.phase !== 'running') return;
    this.phase = 'lost';
    this.resultText = text;
    this.game.onChallengeEnd(false, text);
  }

  update(dt) {
    if (!this.active || this.phase !== 'running') return;
    const g = this.game;
    this.timer += dt;

    if (this.active === 'bridge') {
      const truck = g.truckCenter();
      if (truck && truck.x > 700) {
        this.holdTimer += dt;
        if (this.holdTimer > 1.2) {
          this.win(`The supply truck crossed in ${this.timer.toFixed(1)}s with ${g.budgetLeftText()} of budget to spare. The bridge held.`);
        }
      } else {
        this.holdTimer = 0;
      }
      if (this.timer > 25) this.lose('The truck never made it across. Try a stronger bridge.');
      const t = g.truckPartsGone();
      if (t) this.lose('The truck fell into the water. The bridge gave way.');
    }

    if (this.active === 'demolish') {
      const fallen = g.countFallenTowerBlocks();
      if (fallen >= 8) {
        this.win(`The tower is down — ${fallen} of 12 blocks on the ground, ${this.bombsUsed} bomb${this.bombsUsed === 1 ? '' : 's'} used.`);
      } else if (this.bombsUsed >= 3 && this.timer > 6) {
        this.lose(`Only ${fallen} of 12 blocks fell. All 3 bombs are spent — reset and try the base.`);
      } else if (this.timer > 30) {
        this.lose('Time ran out with the tower still standing.');
      }
    }

    if (this.active === 'egg') {
      const egg = g.eggState();
      if (!egg) return;
      if (egg.cracked) {
        this.lose('The egg cracked. Build a stronger roof over it.');
        return;
      }
      if (this.dropDone && this.timer > 5) {
        this.win('The egg survived the wrecking ball. The shelter held.');
      } else if (this.timer > 20) {
        this.lose('The wrecking ball never came. Press Reset and Run again.');
      }
    }

    if (this.active === 'tower') {
      const top = g.highestPlayerY();
      if (top !== null && top <= 200) {
        this.holdTimer += dt;
        if (this.holdTimer > 3) {
          this.win(`Your tower reached the height line and held for 3 seconds.`);
        }
      } else {
        this.holdTimer = 0;
      }
      if (this.timer > 40) this.lose('The tower never reached the line in time.');
    }
  }
}
