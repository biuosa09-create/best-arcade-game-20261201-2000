// Keyboard and mouse, read as one input: WASD or arrows steer the wisp, Space dashes in the
// steered direction, a mouse click dashes toward the cursor, P pauses, R or Enter restarts.
// Actions are latched and taken once per frame, so a tap is never lost between frames.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_DASH = 8;

const STEER_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, inside: false };
  let clicked = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    if (STEER_KEYS[event.code]) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      actions |= ACTION_DASH;
      event.preventDefault();
    } else if (event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyR') {
      actions |= ACTION_RESTART;
    } else if (event.code === 'KeyM') {
      actions |= 16; // ACTION_MUTE, read by the audio module's owner
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top, inside: true };
  }

  function onMouseDown(event) {
    onMouseMove(event);
    clicked = true;
    event.preventDefault();
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** The steered direction this frame, normalised, or [0, 0] when nothing is held. */
    steer() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = STEER_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      if (x === 0 && y === 0) return [0, 0];
      const length = Math.hypot(x, y);
      return [x / length, y / length];
    },
    /** The mouse position in canvas pixels, and whether it has ever moved over the game. */
    pointer() {
      return mouse;
    },
    /** True once when the mouse was clicked since the last call. */
    takeClick() {
      const was = clicked;
      clicked = false;
      return was;
    },
    /** The latched actions since the last call, then cleared. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
