// Harbour Run — input: keyboard, mouse and touch steering.
// ArrowUp climbs (arcade style); A/D or arrows bank; W/S set the throttle.
export function createInput(canvas, actions) {
  const input = {
    roll: 0, // -1 (left) .. 1 (right), from keys or pointer
    pitch: 0, // -1 (down) .. 1 (up)
    throttleDelta: 0, // -1 .. 1 while a throttle key is held
    pointerActive: false,
  };

  const keys = new Set();

  function recompute() {
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    const up = keys.has('ArrowUp');
    const down = keys.has('ArrowDown');
    input.roll = (right ? 1 : 0) - (left ? 1 : 0);
    input.pitch = (up ? 1 : 0) - (down ? 1 : 0);
    const tUp = keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight');
    const tDown = keys.has('KeyS') || keys.has('ControlLeft') || keys.has('ControlRight');
    input.throttleDelta = (tUp ? 1 : 0) - (tDown ? 1 : 0);
    if (input.pointerActive) {
      // Pointer steering wins while the pointer is moving.
      input.roll = input.pointerRoll;
      input.pitch = input.pointerPitch;
    }
  }

  function onKeyDown(e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Enter' || e.code === 'Space') actions.onConfirm();
    if (e.code === 'KeyP') actions.onPause();
    if (e.code === 'KeyR') actions.onRestart();
    if (e.code === 'KeyC') actions.onToggleView();
    if (e.code === 'KeyM') actions.onMute();
    recompute();
  }

  function onKeyUp(e) {
    keys.delete(e.code);
    recompute();
  }

  function onPointerMove(e) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    input.pointerRoll = Math.max(-1, Math.min(1, nx * 1.0));
    input.pointerPitch = Math.max(-1, Math.min(1, -ny * 0.9));
    input.pointerActive = true;
    input.pointerT = performance.now();
    recompute();
  }

  function onPointerDown(e) {
    onPointerMove(e);
    actions.onConfirm();
  }

  function onPointerLeave() {
    input.pointerActive = false;
    recompute();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onPointerMove);
  canvas.addEventListener('mousedown', onPointerDown);
  canvas.addEventListener('mouseleave', onPointerLeave);
  canvas.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    onPointerMove(t);
    actions.onConfirm();
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    onPointerMove(e.touches[0]);
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', onPointerLeave);

  // Pointer steering fades out a second after the pointer stops.
  input.tick = () => {
    if (input.pointerActive && performance.now() - (input.pointerT || 0) > 1200) {
      input.pointerActive = false;
      recompute();
    }
  };

  return input;
}
