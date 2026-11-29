// Harbour Run — shared constants. All units are metres, seconds and radians.
// Heading 0 faces north (+z); east is +x; up is +y. Angles grow clockwise from above.
export const VIEW = { width: 1280, height: 720, fov: 1.22 };

export const RUNWAY = {
  x: 0, z: -150, heading: 0, length: 900, width: 46, surface: 2,
  // centreline runs z -600 .. 300; threshold (landing end) is at z = 300.
};

export const PLANE = {
  maxSpeed: 96,        // m/s at full throttle
  cruiseSpeed: 62,
  stallSpeed: 27,
  accel: 14,           // m/s^2 towards throttle target
  drag: 0.35,
  rollRate: 1.25,      // rad/s at full input (was 1.9 — too twitchy)
  maxRoll: 0.9,
  pitchRate: 0.55,     // was 0.85 — too twitchy
  maxPitchUp: 0.42,
  maxPitchDown: -0.38,
  turnFactor: 0.62,    // heading rate per radian of roll
  climbFactor: 0.9,
  sinkOnStall: 9,
};

export const COURSE = {
  ringCount: 8,
  ringRadius: 26,
  ringScore: 100,
  landingScore: 500,
  lives: 3,
};

export const COLOURS = {
  skyTop: '#1c2a52',
  skyMid: '#e8805a',
  skyLow: '#f7c873',
  sunCore: '#fff3c4',
  sunGlow: 'rgba(255, 196, 110, 0.55)',
  waterDeep: '#173e52',
  waterMid: '#1f5f6e',
  waterSun: '#e8a34c',
  ridgeFar: '#6d5a86',
  ridgeNear: '#453a5e',
  towerLit: '#ffd98a',
  towerSide: '#3a3348',
  towerTop: '#241f31',
  ring: '#39e6a3',
  ringNext: '#ffd23e',
  ringDone: '#3fae8a',
  hudInk: '#eaf6ff',
  hudDim: '#9fc3d8',
  hudAmber: '#ffb454',
  hudGreen: '#59e6a8',
  hudRed: '#ff6b5e',
  panel: '#101623',
  panelEdge: '#2a3550',
};

export const SEED = 20261126;
