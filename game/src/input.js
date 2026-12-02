// Keyboard and pointer input. Held keys give a move direction; one-shot
// presses (tools, seeds, end day, pause) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never
// counted twice. Pointer clicks are queued with their logical coordinates —
// the loop maps them to plots, tools and buttons through the renderer.

import { CROP_ORDER } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_DAY = new Set(['KeyN']);
const MUTE = new Set(['KeyM']);
const WATER_TOOL = new Set(['KeyQ']);
const HARVEST_TOOL = new Set(['KeyH', 'KeyE']);
const PLANT_TOOL = new Set(['KeyF']);

export function createInput(canvas, toLogical) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let toolKey = '';
  let seedKey = '';
  const clicks = [];
  const moves = [];

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (WATER_TOOL.has(event.code)) toolKey = 'water';
    else if (HARVEST_TOOL.has(event.code)) toolKey = 'harvest';
    else if (PLANT_TOOL.has(event.code)) toolKey = 'plant';
    else if (event.code.startsWith('Digit')) {
      const digit = Number(event.code.slice(5));
      if (digit >= 1 && digit <= CROP_ORDER.length) seedKey = CROP_ORDER[digit - 1];
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    clicks.push(point);
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    moves.push(point);
  });

  return {
    /** Move direction as {dx, dy} across the bed grid. */
    move() {
      return { dx: (right ? 1 : 0) - (left ? 1 : 0), dy: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Tool key pressed since the last call ('plant' | 'water' | 'harvest' | ''). */
    takeToolKey() {
      const taken = toolKey;
      toolKey = '';
      return taken;
    },
    /** Seed key pressed since the last call (a crop id, or ''). */
    takeSeedKey() {
      const taken = seedKey;
      seedKey = '';
      return taken;
    },
    /** Clicks since the last call, as logical {x, y} points. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** Latest pointer position, or null. */
    takeMove() {
      if (moves.length === 0) return null;
      const last = moves[moves.length - 1];
      moves.length = 0;
      return last;
    },
  };
}
