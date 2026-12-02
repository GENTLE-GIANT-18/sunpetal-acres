// Boot and the one loop: input is read every frame, the garden advances in
// fixed 1/60 s steps for its ambient animation (sparkles, the gardener's
// bob), and the renderer paints what is there. The game moves between four
// screens: title, play, paused and season over. The garden itself is
// turn-based: days pass only when the player ends one.
//
// ?seed=N fixes the garden's random mornings. ?shot=start|play|harvest|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, GRID, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGarden, EVENT_DAY, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_SEASON, EVENT_WATER, EVENT_WEED } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();
// A read-only hook for play-testing (and nothing else): the live garden state.
window.__garden = garden;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden.state, scene.screen, scene.best, sound.muted);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (clientX, clientY) => renderer.toLogical(clientX, clientY));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();
  let lastMoveAt = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each harvest.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    garden.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing Sunpetal Acres. Plant seeds, water them, harvest when ripe.');
  }

  function endSeason() {
    screen = SCREEN_OVER;
    if (garden.state.earned > best) {
      best = garden.state.earned;
      saveBest(best);
    }
    announce(`Season over. You earned ${garden.state.earned} coins. Best ${best}.`);
  }

  function playSoundFor(events) {
    if (events & EVENT_OVER) sound.day();
    else if (events & EVENT_SEASON) sound.season();
    else if (events & EVENT_DAY) sound.day();
    else if (events & EVENT_HARVEST) {
      sound.harvest();
      sound.coin();
    }
  }

  /** Apply the current tool to the selected bed. */
  function useToolOnSelected() {
    const events = garden.applyToPlot(garden.state.selectedPlot);
    if (events & EVENT_ERROR) sound.error();
    else if (events & EVENT_PLANT) sound.plant();
    else if (events & EVENT_WATER) sound.water();
    else if (events & EVENT_HARVEST) {
      sound.harvest();
      sound.coin();
    } else if (events & EVENT_WEED) sound.weed();
    else sound.click();
    if (events & EVENT_HARVEST) announce(garden.state.message);
  }

  function handleClick(point) {
    sound.unlock();
    const hit = renderer.hitTest(point.x, point.y);
    if (!hit) return;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      return;
    }
    const state = garden.state;
    if (hit.type === 'plot') {
      state.selectedPlot = hit.index;
      state.hoverPlot = hit.index;
      useToolOnSelected();
    } else if (hit.type === 'seed') {
      state.selectedCrop = hit.crop;
      state.tool = 'plant';
      sound.click();
      announce(`Planting ${hit.crop}. Click a bed to plant it.`);
    } else if (hit.type === 'buy') {
      const events = garden.buySeed(hit.crop);
      if (events & EVENT_ERROR) sound.error();
      else sound.coin();
    } else if (hit.type === 'tool') {
      state.tool = hit.tool;
      sound.click();
    } else if (hit.type === 'endDay') {
      const events = garden.endDay();
      playSoundFor(events);
      if (events & EVENT_OVER) endSeason();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      sound.unlock();
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // A frame can carry several queued presses at once (a fast Space then N):
    // handle each in turn instead of dropping the rest.
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      useToolOnSelected();
    }
    if (actions & ACTION_END_DAY) {
      const events = garden.endDay();
      playSoundFor(events);
      if (events & EVENT_OVER) endSeason();
    }
    const toolKey = input.takeToolKey();
    if (toolKey) {
      garden.state.tool = toolKey;
      sound.click();
    }
    const seedKey = input.takeSeedKey();
    if (seedKey) {
      garden.state.selectedCrop = seedKey;
      garden.state.tool = 'plant';
      sound.click();
    }
  }

  function handleMoves(now) {
    const move = input.move();
    if ((move.dx !== 0 || move.dy !== 0) && now - lastMoveAt > 140) {
      lastMoveAt = now;
      const state = garden.state;
      const col = state.selectedPlot % GRID.cols;
      const row = Math.floor(state.selectedPlot / GRID.cols);
      const nextCol = Math.min(GRID.cols - 1, Math.max(0, col + move.dx));
      const nextRow = Math.min(GRID.rows - 1, Math.max(0, row + move.dy));
      state.selectedPlot = nextRow * GRID.cols + nextCol;
      sound.click();
    }
    const point = input.takeMove();
    if (point) {
      const hit = renderer.hitTest(point.x, point.y);
      garden.state.hoverPlot = hit && hit.type === 'plot' ? hit.index : -1;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    for (const click of input.takeClicks()) handleClick(click);
    handleMoves(now);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        garden.step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(garden.state, screen, best, muted);
  }

  // Leaving the tab pauses a running game rather than letting a day pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpetal Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
