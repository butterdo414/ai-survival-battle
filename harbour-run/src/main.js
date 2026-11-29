// Harbour Run — game core: state, physics, collisions, scoring, main loop.
// A seaplane takes off from a harbour runway, threads 8 slalom rings over
// Victoria Harbour at dusk, then turns back and lands. Three lives.
import { VIEW, RUNWAY, PLANE, COURSE } from './config.js';
import { RINGS, terrainHeight, buildingAt } from './world.js';
import { drawScene, drawPlane, drawCockpit } from './render.js';
import { drawHUD, drawTitle, drawPaused, drawCrashed, drawLanded, drawGameOver } from './hud.js';
import { createInput } from './input.js';
import { audio } from './audio.js';
import { SHOT_NAMES, applyShot } from './shots.js';
import { clamp, angleDelta } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const START = { x: 0, y: RUNWAY.surface, z: -450, heading: 0 };

export function createState() {
  return {
    mode: 'TITLE', // TITLE | FLYING | PAUSED | CRASHED | LANDED | GAMEOVER
    x: START.x, y: START.y, z: START.z,
    heading: START.heading, roll: 0, pitch: 0,
    speed: 0, throttle: 0, vspeed: 0,
    onGround: true, flying: false,
    ringIndex: 0, ringsPassed: 0, score: 0, lives: COURSE.lives,
    time: 0, message: '', messageT: 0,
    view: 'chase', crashReason: '', landingBonus: 0,
    respawn: { x: START.x, y: START.y, z: START.z, heading: START.heading, air: false },
  };
}

export function resetState(state) {
  Object.assign(state, createState());
}

function setMessage(state, text) {
  state.message = text;
  state.messageT = 3;
}

function onRunway(state) {
  return Math.abs(state.x - RUNWAY.x) < RUNWAY.width / 2 && state.z >= -600 && state.z <= 300;
}

function crash(state, reason) {
  state.mode = 'CRASHED';
  state.crashReason = reason;
  state.lives -= 1;
  audio.crash();
}

function checkRings(state, prevZ) {
  if (state.ringIndex >= RINGS.length) return;
  if (Math.cos(state.heading) < 0.2) return; // must cross heading roughly north
  const ring = RINGS[state.ringIndex];
  if (prevZ < ring.z && state.z >= ring.z) {
    const d = Math.hypot(state.x - ring.x, state.y - ring.y);
    if (d < ring.r) {
      state.ringsPassed += 1;
      state.score += COURSE.ringScore;
      state.respawn = { x: ring.x, y: ring.y, z: ring.z, heading: 0, air: true };
      setMessage(state, `光環 ${state.ringsPassed}/${COURSE.ringCount}！ +100`);
      audio.ring();
      if (state.ringIndex >= RINGS.length - 1) {
        setMessage(state, '全部光環！返航降落！');
      }
    } else {
      setMessage(state, '錯過光環… 繼續飛！');
    }
    state.ringIndex += 1;
  }
}

function tryLandOrCrash(state, ground) {
  const gentle = state.vspeed > -6;
  const level = Math.abs(state.roll) < 0.3;
  const speedOk = state.speed >= 30 && state.speed <= 58;
  if (onRunway(state) && gentle && level && speedOk && state.flying) {
    state.mode = 'LANDED';
    state.landingBonus = Math.max(0, 100 - Math.round(Math.abs(state.x) * 3));
    state.score += COURSE.landingScore + state.landingBonus;
    audio.land();
  } else if (ground < 1) {
    crash(state, '墜入海中！');
  } else if (onRunway(state)) {
    crash(state, '降落太快 / 太斜！');
  } else {
    crash(state, '撞到地面！');
  }
}

// One physics step. Exported so shots.js can drive it with an autopilot.
export function step(state, input, dt) {
  if (state.mode !== 'FLYING') return;

  // Throttle and speed.
  state.throttle = clamp(state.throttle + input.throttleDelta * 0.55 * dt, 0, 1);
  const targetSpeed = state.throttle * PLANE.maxSpeed;
  if (targetSpeed > state.speed) state.speed = Math.min(targetSpeed, state.speed + PLANE.accel * dt);
  else state.speed = Math.max(targetSpeed, state.speed - PLANE.accel * 0.7 * dt);

  // Roll, with gentle auto-level when the stick is centred.
  state.roll += input.roll * PLANE.rollRate * dt;
  state.roll = clamp(state.roll, -PLANE.maxRoll, PLANE.maxRoll);
  if (input.roll === 0) state.roll *= Math.max(0, 1 - 1.2 * dt);

  // Heading follows the bank.
  const speedFactor = clamp(state.speed / PLANE.maxSpeed, 0.25, 1);
  state.heading += state.roll * PLANE.turnFactor * speedFactor * dt;

  // Pitch (limited on the ground so the plane cannot lift off early).
  const maxPitch = state.onGround ? 0.06 : PLANE.maxPitchUp;
  state.pitch += input.pitch * PLANE.pitchRate * dt;
  state.pitch = clamp(state.pitch, PLANE.maxPitchDown, maxPitch);

  // Move forward.
  const prevZ = state.z;
  state.x += Math.sin(state.heading) * state.speed * dt;
  state.z += Math.cos(state.heading) * state.speed * dt;

  if (state.onGround) {
    state.y = RUNWAY.surface;
    if (state.speed > PLANE.stallSpeed && state.pitch > 0.05) {
      state.onGround = false;
      state.flying = true;
      setMessage(state, '起飛！ AIRBORNE');
    } else if (!onRunway(state)) {
      crash(state, '衝出跑道，落咗水！');
      return;
    }
  } else {
    // Climb from pitch, sink when stalled.
    let vs = Math.sin(state.pitch) * state.speed * PLANE.climbFactor;
    if (state.speed < PLANE.stallSpeed) {
      vs -= PLANE.sinkOnStall * (1 - state.speed / PLANE.stallSpeed);
    }
    state.vspeed = vs;
    state.y += vs * dt;
    state.time += dt;

    checkRings(state, prevZ);

    const ground = terrainHeight(state.x, state.z);
    if (state.y <= ground + 0.2 && state.vspeed < 0.5) {
      tryLandOrCrash(state, ground);
      return;
    }
    if (state.y < 0.5) {
      crash(state, '墜入海中！');
      return;
    }
    const bld = buildingAt(state.x, state.z);
    if (bld > 0 && state.y < bld) {
      crash(state, '撞到大廈！');
      return;
    }
    // Hint: all rings done, head back south to land.
    if (state.ringIndex >= RINGS.length && state.z > 4300 && Math.abs(angleDelta(state.heading, Math.PI)) > 0.6) {
      setMessage(state, '返航：轉向南方，跑道等緊你');
    }
  }

  if (state.messageT > 0) state.messageT -= dt;
}

function render(state) {
  drawScene(ctx, state);
  if (state.mode !== 'TITLE') {
    if (state.view === 'cockpit') drawCockpit(ctx, state);
    else drawPlane(ctx, state);
  }
  drawHUD(ctx, state);
  if (state.mode === 'TITLE') drawTitle(ctx);
  else if (state.mode === 'PAUSED') drawPaused(ctx);
  else if (state.mode === 'CRASHED') drawCrashed(ctx, state);
  else if (state.mode === 'LANDED') drawLanded(ctx, state);
  else if (state.mode === 'GAMEOVER') drawGameOver(ctx, state);
}

function respawn(state) {
  const r = state.respawn;
  state.x = r.x;
  state.y = r.air ? r.y : RUNWAY.surface;
  state.z = r.z;
  state.heading = r.heading;
  state.roll = 0;
  state.pitch = 0;
  state.speed = r.air ? 45 : 0;
  state.throttle = r.air ? 0.6 : 0;
  state.vspeed = 0;
  state.onGround = !r.air;
  state.mode = 'FLYING';
  state.message = '';
  state.messageT = 0;
}

function startGame() {
  const state = createState();

  const input = createInput(canvas, {
    onConfirm() {
      audio.init();
      if (state.mode === 'TITLE') {
        state.mode = 'FLYING';
        setMessage(state, '油門全開，起飛！');
      } else if (state.mode === 'CRASHED') {
        if (state.lives > 0) respawn(state);
        else state.mode = 'GAMEOVER';
      } else if (state.mode === 'LANDED' || state.mode === 'GAMEOVER') {
        resetState(state);
        state.mode = 'FLYING';
      } else if (state.mode === 'PAUSED') {
        state.mode = 'FLYING';
      }
    },
    onPause() {
      if (state.mode === 'FLYING') state.mode = 'PAUSED';
      else if (state.mode === 'PAUSED') state.mode = 'FLYING';
    },
    onRestart() {
      resetState(state);
      state.mode = 'FLYING';
    },
    onToggleView() {
      state.view = state.view === 'cockpit' ? 'chase' : 'cockpit';
    },
    onMute() {
      audio.init();
      const muted = audio.toggleMute();
      setMessage(state, muted ? '靜音' : '有聲');
    },
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    input.tick();
    step(state, input, dt);
    audio.setEngine(state.throttle, state.speed, state.mode === 'FLYING');
    render(state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Screenshot mode: ?shot=<name> renders one frozen frame, no loop.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot && SHOT_NAMES.includes(shot)) {
  const state = createState();
  applyShot(state, step, shot);
  render(state);
} else {
  startGame();
}
