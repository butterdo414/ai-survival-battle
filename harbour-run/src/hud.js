// Harbour Run — HUD and full-screen states, all drawn on the canvas so
// they show up in screenshots: title, pause, crash, landing and game over.
import { VIEW, COLOURS, COURSE, RUNWAY } from './config.js';
import { clamp, angleDelta } from './random.js';

const W = VIEW.width;
const H = VIEW.height;

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 16, 28, 0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(159, 195, 216, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function headingDeg(heading) {
  return Math.round(((heading * 180) / Math.PI % 360 + 360) % 360);
}

// Bearing and distance to the runway threshold (z = 300), for the return leg.
function runwayGuide(state) {
  const dx = RUNWAY.x - state.x;
  const dz = 300 - state.z;
  const dist = Math.hypot(dx, dz);
  const targetHeading = Math.atan2(dx, dz);
  return { dist, delta: angleDelta(state.heading, targetHeading), targetHeading };
}

function runwayMarkerDeg(state) {
  if (state.mode !== 'FLYING' || state.ringIndex < COURSE.ringCount) return null;
  return headingDeg(runwayGuide(state).targetHeading);
}

function drawCompass(ctx, x, y, w, heading, markerDeg) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, 26);
  ctx.clip();
  const deg = headingDeg(heading);
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const a = deg + d;
    const px = x + w / 2 + (d / 60) * (w / 2);
    const norm = ((a % 360) + 360) % 360;
    const label = norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : norm === 270 ? 'W' : String(norm);
    ctx.fillText(label, px, y + 18);
    ctx.fillRect(px, y + 21, 1, 4);
  }
  // Runway bearing marker (green diamond) once the rings are done.
  if (markerDeg !== null && markerDeg !== undefined) {
    const d = ((markerDeg - deg + 540) % 360) - 180;
    if (Math.abs(d) <= 60) {
      const px = x + w / 2 + (d / 60) * (w / 2);
      ctx.fillStyle = COLOURS.hudGreen;
      ctx.beginPath();
      ctx.moveTo(px, y + 4);
      ctx.lineTo(px + 5, y + 13);
      ctx.lineTo(px, y + 22);
      ctx.lineTo(px - 5, y + 13);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 5, y - 2);
  ctx.lineTo(x + w / 2 + 5, y - 2);
  ctx.lineTo(x + w / 2, y + 6);
  ctx.closePath();
  ctx.fill();
}

export function drawHUD(ctx, state) {
  const kts = Math.round(state.speed * 1.944);
  const altFt = Math.max(0, Math.round(state.y * 3.281));

  // Top-left: speed, altitude, heading + compass.
  panel(ctx, 16, 14, 250, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SPD', 30, 34);
  ctx.fillText('ALT', 30, 62);
  ctx.fillText('HDG', 30, 90);
  ctx.fillStyle = COLOURS.hudInk;
  ctx.font = 'bold 22px system-ui, monospace';
  ctx.fillText(`${kts} kts`, 84, 36);
  ctx.fillText(`${altFt} ft`, 84, 64);
  ctx.fillText(`${String(headingDeg(state.heading)).padStart(3, '0')}°`, 84, 92);
  drawCompass(ctx, 30, 116, 222, state.heading, runwayMarkerDeg(state));

  // Runway guidance after all rings: persistent arrow + distance, so the
  // return leg is never a blind hunt for the strip.
  if (state.mode === 'FLYING' && state.ringIndex >= COURSE.ringCount) {
    const guide = runwayGuide(state);
    if (guide) {
      const distText = guide.dist >= 1000 ? `${(guide.dist / 1000).toFixed(1)} km` : `${Math.round(guide.dist)} m`;
      const arrow = Math.abs(guide.delta) < 0.12 ? '▲ 直去' : guide.delta > 0 ? '➜ 右轉' : '⬅ 左轉';
      const text = `🛬 跑道 RUNWAY　${distText}　${arrow}`;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(text).width;
      panel(ctx, W / 2 - tw / 2 - 16, 14, tw + 32, 44);
      ctx.fillStyle = COLOURS.hudGreen;
      ctx.fillText(text, W / 2, 44);
    }
  }

  // Top-right: score, rings, time.
  panel(ctx, W - 266, 14, 250, 96);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SCORE', W - 180, 34);
  ctx.fillText('RINGS', W - 180, 62);
  ctx.fillText('TIME', W - 180, 90);
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.font = 'bold 22px system-ui, monospace';
  ctx.fillText(String(state.score), W - 30, 36);
  ctx.fillStyle = COLOURS.hudInk;
  ctx.fillText(`${state.ringsPassed}/${COURSE.ringCount}`, W - 30, 64);
  ctx.fillText(fmtTime(state.time), W - 30, 92);

  // Bottom-left: throttle bar.
  panel(ctx, 16, H - 58, 210, 42);
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THR', 30, H - 31);
  ctx.fillStyle = 'rgba(159, 195, 216, 0.25)';
  ctx.fillRect(76, H - 42, 130, 12);
  ctx.fillStyle = state.throttle > 0.85 ? COLOURS.hudRed : COLOURS.hudGreen;
  ctx.fillRect(76, H - 42, 130 * state.throttle, 12);

  // Bottom-right: view + lives.
  panel(ctx, W - 226, H - 58, 210, 42);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(state.view === 'cockpit' ? 'COCKPIT' : 'CHASE', W - 30, H - 31);
  ctx.textAlign = 'left';
  for (let i = 0; i < COURSE.lives; i++) {
    ctx.fillStyle = i < state.lives ? COLOURS.hudGreen : 'rgba(159, 195, 216, 0.25)';
    ctx.beginPath();
    ctx.arc(W - 196 + i * 26, H - 37, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Centre message.
  if (state.message && state.messageT > 0) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(state.message).width;
    panel(ctx, W / 2 - tw / 2 - 18, 130, tw + 36, 44);
    ctx.fillStyle = COLOURS.hudAmber;
    ctx.fillText(state.message, W / 2, 160);
  }

  // Low-altitude / stall warnings. No pull-up call while climbing away
  // after takeoff, or while on a normal final approach to the runway.
  const onFinal = Math.abs(state.x) < 80 && state.z > 300 && state.z < 1400
    && Math.abs(angleDelta(state.heading, Math.PI)) < 0.5;
  if (state.mode === 'FLYING' && !state.onGround) {
    if (state.y < 18 && state.vspeed < 1 && !onFinal) {
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = COLOURS.hudRed;
      ctx.fillText('太低！拉起！ PULL UP', W / 2, H - 84);
    } else if (state.speed < 30) {
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = COLOURS.hudRed;
      ctx.fillText('失速！加油門！ STALL', W / 2, H - 84);
    }
  }
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(6, 12, 24, ${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function bigTitle(ctx, text, y, colour, size) {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  ctx.fillText(text, W / 2, y);
}

function lines(ctx, items, y0, gap, size, colour) {
  ctx.font = `${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  items.forEach((t, i) => ctx.fillText(t, W / 2, y0 + i * gap));
}

export function drawTitle(ctx) {
  overlay(ctx, 0.45);
  bigTitle(ctx, 'HARBOUR RUN', 190, COLOURS.hudAmber, 74);
  bigTitle(ctx, 'Butter Airways · Hong Kong', 240, COLOURS.hudInk, 28);
  lines(ctx, [
    '黃昏維港上空，穿過 8 個光環，返嚟跑道降落。',
    '穿晒 8 個光環後，跟住綠色光柱同 HUD 箭咀返跑道降落。',
    '← → / A D 傾側　↑ ↓ 俯仰　W / S 油門　C 駕駛艙視角',
    '滑鼠都可以操控　P 暫停　M 靜音　R 重開',
    '',
    '按 Enter 或點擊開始',
  ], 300, 34, 21, COLOURS.hudInk);
}

export function drawPaused(ctx) {
  overlay(ctx, 0.5);
  bigTitle(ctx, '已暫停 PAUSED', 320, COLOURS.hudInk, 48);
  lines(ctx, ['按 P 繼續　按 R 重開'], 380, 34, 22, COLOURS.hudDim);
}

export function drawCrashed(ctx, state) {
  overlay(ctx, 0.55);
  bigTitle(ctx, '墜毀了 CRASHED', 280, COLOURS.hudRed, 56);
  lines(ctx, [
    state.crashReason || '',
    state.lives > 0 ? `仲有 ${state.lives} 條命 — 按 Enter 喺上一個光環重生` : '按 Enter 睇結果',
  ], 340, 36, 22, COLOURS.hudInk);
}

export function drawLanded(ctx, state) {
  overlay(ctx, 0.5);
  bigTitle(ctx, '成功降落！LANDED', 230, COLOURS.hudGreen, 56);
  const rows = [
    `光環 ${state.ringsPassed}/${COURSE.ringCount} × 100 = ${state.ringsPassed * 100}`,
    `降落 +500　準確獎分 +${state.landingBonus}`,
    `用時 ${fmtTime(state.time)}`,
    '',
    `總分 ${state.score}`,
  ];
  lines(ctx, rows, 300, 36, 23, COLOURS.hudInk);
  lines(ctx, ['按 R 再飛一次'], 520, 34, 20, COLOURS.hudDim);
}

export function drawGameOver(ctx, state) {
  overlay(ctx, 0.6);
  bigTitle(ctx, 'GAME OVER', 260, COLOURS.hudRed, 64);
  lines(ctx, [
    `總分 ${state.score}　光環 ${state.ringsPassed}/${COURSE.ringCount}`,
    '',
    '按 R 再飛一次',
  ], 330, 36, 23, COLOURS.hudInk);
}
