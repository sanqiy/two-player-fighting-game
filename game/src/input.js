// Keyboard input for two players on one keyboard. Held keys are read every
// frame; action keys (jump, light, heavy, special) are edge-triggered and
// consumed once per frame, so a held button never fires twice.
import { CONTROLS, GLOBAL_KEYS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const GAME_CODES = new Set([
    ...Object.values(CONTROLS.p1), ...Object.values(CONTROLS.p2), ...GLOBAL_KEYS,
  ]);

  function onKeyDown(event) {
    if (!GAME_CODES.has(event.code)) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', () => pressed.add('Pointer'));

  function playerInput(bind) {
    const edge = (code) => pressed.has(code);
    return {
      left: held.has(bind.left),
      right: held.has(bind.right),
      jump: edge(bind.jump),
      block: held.has(bind.block),
      light: edge(bind.light),
      heavy: edge(bind.heavy),
      special: edge(bind.special),
      confirm: edge(bind.confirm),
    };
  }

  return {
    p1() { return playerInput(CONTROLS.p1); },
    p2() { return playerInput(CONTROLS.p2); },
    /** Global actions pressed this frame (confirm, pause, mute). */
    takeActions() {
      let actions = 0;
      if (pressed.has('Enter') || pressed.has('Space') || pressed.has('Pointer')) actions |= ACTION_CONFIRM;
      if (pressed.has('Escape') || pressed.has('KeyP')) actions |= ACTION_PAUSE;
      if (pressed.has('KeyM')) actions |= ACTION_MUTE;
      return actions;
    },
    /** Clear the edge set after the frame has read it. */
    endFrame() { pressed.clear(); },
  };
}
