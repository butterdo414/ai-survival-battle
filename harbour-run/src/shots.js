// Harbour Run — screenshot scenes: ?shot=<name> renders one frozen frame.
// An autopilot flies the plane toward the next ring or the runway, stepping
// the same physics the game uses, so every screenshot is a real game state.
import { RUNWAY, COURSE, PLANE } from './config.js';
import { RINGS } from './world.js';
import { clamp, angleDelta } from './random.js';

const DT = 1 / 60;

// Steer toward a target point: returns { roll, pitch, throttleDelta }.
export function autopilot(state, target, throttleTarget) {
  const desiredHeading = Math.atan2(target.x - state.x, target.z - state.z);
  const headingErr = angleDelta(state.heading, desiredHeading);
  const desiredRoll = clamp(headingErr * 1.4, -PLANE.maxRoll, PLANE.maxRoll);
  const roll = clamp((desiredRoll - state.roll) * 3, -1, 1);
  const desiredPitch = clamp((target.y - state.y) * 0.004, -0.22, 0.3);
  const pitch = clamp((desiredPitch - state.pitch) * 3, -1, 1);
  const throttleDelta = state.throttle < throttleTarget ? 1 : state.throttle > throttleTarget + 0.02 ? -1 : 0;
  return { roll, pitch, throttleDelta };
}

// Run the game's own step function with autopilot inputs.
function simulate(state, step, targetFn, throttleTarget, maxSteps, stopFn) {
  for (let i = 0; i < maxSteps; i++) {
    const target = targetFn(state);
    if (!target) break;
    const input = autopilot(state, target, throttleTarget);
    step(state, input, DT);
    if (stopFn && stopFn(state)) break;
    if (state.mode === 'CRASHED' || state.mode === 'LANDED' || state.mode === 'GAMEOVER') break;
  }
}

// Next ring centre, or the runway threshold approach point once all are done.
function nextTarget(state) {
  if (state.ringIndex < RINGS.length) {
    const r = RINGS[state.ringIndex];
    return { x: r.x, y: r.y, z: r.z };
  }
  return { x: 0, y: 26, z: 900 };
}

export const SHOT_NAMES = ['rings', 'takeoff', 'cockpit', 'landing'];

// Set up the state for one named shot, then freeze it. Returns nothing;
// main.js renders the single frame afterwards.
export function applyShot(state, step, name) {
  if (name === 'takeoff') {
    // On the runway at 0.8 throttle, rolling fast, then climbing away so
    // the runway shows below the plane.
    state.mode = 'FLYING';
    state.throttle = 0.8;
    state.speed = 0;
    simulate(state, step, () => ({ x: 0, y: 8, z: 800 }), 0.8, 60 * 6, (s) => s.speed > 44);
    simulate(state, step, () => ({ x: 0, y: 22, z: 1200 }), 0.8, 60 * 4, (s) => s.y > 14);
    state.message = '全速前進！ FULL THROTTLE';
    state.messageT = 99;
    return;
  }
  if (name === 'landing') {
    // Final approach from the north, heading south, low over the water,
    // close enough that the runway reads as a strip ahead.
    state.mode = 'FLYING';
    state.x = 18;
    state.y = 16;
    state.z = 500;
    state.heading = Math.PI;
    state.roll = 0;
    state.pitch = -0.08;
    state.speed = 46;
    state.throttle = 0.5;
    state.onGround = false;
    state.flying = true;
    state.ringsPassed = COURSE.ringCount;
    state.ringIndex = COURSE.ringCount;
    state.score = COURSE.ringCount * COURSE.ringScore;
    state.time = 74;
    state.view = 'chase';
    simulate(state, step, () => ({ x: 0, y: 6, z: 200 }), 0.5, 60 * 1.5, null);
    // Pose the frozen frame: look down the runway so the strip reads.
    state.pitch = -0.2;
    state.roll = 0;
    state.message = '最後進場 — 準備降落';
    state.messageT = 99;
    return;
  }
  // rings / cockpit: fly the slalom from the runway.
  state.mode = 'FLYING';
  state.throttle = 0.7;
  state.view = name === 'cockpit' ? 'cockpit' : 'chase';
  const stopZ = name === 'cockpit' ? 1500 : 2050;
  simulate(state, step, nextTarget, 0.7, 60 * 45, (s) => s.z > stopZ);
  if (name === 'cockpit') {
    // Level the wings for a clean cockpit frame.
    state.roll = 0;
    state.pitch = 0.05;
  }
  state.message = name === 'cockpit' ? '穿過光環！' : '光環 4 號 — 衝呀！';
  state.messageT = 99;
}
