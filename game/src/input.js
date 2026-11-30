// Keyboard + mouse, read once a frame. Movement keys give a unit direction, the
// mouse gives an aim point in canvas pixels, and one-shot actions (swing, eat,
// build, pause, confirm, mute) are queued and taken exactly once.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD_FIRE = 8;
export const ACTION_BUILD_SHELTER = 16;
export const ACTION_MUTE = 32;

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  const queue = [];
  const mouse = { x: 0, y: 0, inside: false };
  let swingHeld = false;
  let clickSwing = false;

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') queue.push(ACTION_CONFIRM);
    if (event.code === 'KeyP' || event.code === 'Escape') queue.push(ACTION_PAUSE);
    if (event.code === 'KeyF') queue.push(ACTION_EAT);
    if (event.code === 'Digit1') queue.push(ACTION_BUILD_FIRE);
    if (event.code === 'Digit2') queue.push(ACTION_BUILD_SHELTER);
    if (event.code === 'KeyM') queue.push(ACTION_MUTE);
    if (event.code === 'KeyE') swingHeld = true;
  }

  function onKeyUp(event) {
    held.delete(event.code);
    if (event.code === 'KeyE') swingHeld = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
    if (event.button === 0) {
      swingHeld = true;
      // A click is short: remember it so the next frame still swings once,
      // even if the button is already up by then. It also confirms on the
      // title and game-over screens, so a click starts the game.
      clickSwing = true;
      queue.push(ACTION_CONFIRM);
    }
  }

  function onMouseUp(event) {
    if (event.button === 0) swingHeld = false;
  }

  function onBlur() {
    held.clear();
    swingHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** Normalised movement direction from the held keys. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const d = MOVE_KEYS[code];
        if (d) {
          x += d[0];
          y += d[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** True while the player holds click, Space-swing or E, or just clicked. */
    get swinging() {
      if (clickSwing) {
        clickSwing = false;
        return true;
      }
      return swingHeld || held.has('Space');
    },
    mouse,
    takeActions() {
      let actions = 0;
      while (queue.length > 0) actions |= queue.shift();
      return actions;
    },
  };
}
