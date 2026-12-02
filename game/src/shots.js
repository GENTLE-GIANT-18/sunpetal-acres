// The screenshot scenes behind ?shot=start|play|harvest|end. Each one is a
// real garden state, built with the world's own rules: 'start' stages a
// Spring garden by hand so every growth stage shows at once; 'play' and
// 'end' play the real rules forward with a simple autopilot (harvest what
// is ripe, plant in-season crops, water everything, end the day), so the
// frame is what a real game looks like and the same seed always gives the
// same frame. 'harvest' stages a ripe Autumn garden the same way.

import { CROP_ORDER, CROPS, TOTAL_DAYS, daysNeeded } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

/** Put a crop in a plot at a chosen growth, as if it had grown that far. */
function stagePlot(garden, index, cropId, growth, water) {
  const plot = garden.state.plots[index];
  plot.crop = cropId;
  plot.growth = growth;
  plot.water = water;
  plot.weed = false;
  plot.seasonPlanted = garden.seasonName();
}

/** One morning of the autopilot: harvest, plant a mix, water what the can allows. */
function autopilotMorning(garden) {
  const state = garden.state;
  const season = garden.seasonName();
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (plot.crop && plot.growth >= daysNeeded(CROPS[plot.crop], plot.seasonPlanted)) {
      garden.harvest(index);
    }
  }
  // Plant a mix: among the in-season crops, pick the one with the fewest
  // beds so far, so the garden never becomes a single-crop field.
  const inSeason = CROP_ORDER.filter((id) => CROPS[id].seasons.includes(season));
  const order = [...inSeason, ...CROP_ORDER.filter((id) => !CROPS[id].seasons.includes(season))];
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (plot.crop || plot.weed) continue;
    const counts = {};
    for (const id of CROP_ORDER) counts[id] = 0;
    for (const other of state.plots) if (other.crop) counts[other.crop] += 1;
    const ranked = [...order].sort((a, b) => counts[a] - counts[b]);
    let planted = false;
    for (const id of ranked) {
      if (state.seeds[id] > 0) {
        state.selectedCrop = id;
        garden.plant(index);
        planted = true;
        break;
      }
    }
    if (!planted) {
      for (const id of ranked) {
        if (state.coins >= CROPS[id].cost) {
          garden.buySeed(id);
          state.selectedCrop = id;
          garden.plant(index);
          break;
        }
      }
    }
  }
  // Water the thirstiest beds first; the can runs out after 6.
  const thirsty = state.plots
    .map((plot, index) => ({ plot, index }))
    .filter(({ plot }) => plot.crop && plot.water < 0.5)
    .sort((a, b) => a.plot.water - b.plot.water);
  for (const { index } of thirsty) {
    if (state.canWater <= 0) break;
    garden.water(index);
  }
}

/** Play forward until the garden's day reaches `day` (or the season ends). */
function playUntilDay(garden, day) {
  let guard = 0;
  while (garden.state.day < day && !garden.state.over && guard < 40) {
    autopilotMorning(garden);
    garden.endDay();
    guard += 1;
  }
}

function stageStart(garden) {
  garden.reset();
  const state = garden.state;
  state.day = 3;
  state.coins = 86;
  state.earned = 46;
  state.seeds = { sunpetal: 3, carrot: 2, tomato: 3, pumpkin: 1 };
  state.harvested = { sunpetal: 2, carrot: 1, tomato: 0, pumpkin: 0 };
  state.stats.harvested = 3;
  state.stats.planted = 9;
  state.stats.watered = 14;
  stagePlot(garden, 0, 'sunpetal', 0, 1);
  stagePlot(garden, 1, 'sunpetal', 2, 1);
  stagePlot(garden, 2, 'carrot', 1, 1);
  stagePlot(garden, 3, 'carrot', 0, 0.3);
  stagePlot(garden, 4, 'tomato', 1, 1);
  stagePlot(garden, 5, 'tomato', 2, 1);
  stagePlot(garden, 6, 'tomato', 3, 0.4);
  stagePlot(garden, 7, 'pumpkin', 2, 1);
  stagePlot(garden, 8, 'pumpkin', 4, 1);
  stagePlot(garden, 9, 'pumpkin', 5, 1);
  state.plots[10].weed = true;
  state.tool = 'water';
  state.selectedCrop = 'tomato';
  state.selectedPlot = 6;
  garden.say('Splish! The soil drinks it in.');
  return { screen: SCREEN_PLAY, best: 46 };
}

function stagePlay(garden) {
  garden.reset();
  playUntilDay(garden, 8);
  garden.state.tool = 'water';
  garden.state.selectedPlot = 5;
  garden.say('Summer! Ruby Tomatoes are in season — plant them now.');
  return { screen: SCREEN_PLAY, best: garden.state.earned };
}

function stageHarvest(garden) {
  garden.reset();
  playUntilDay(garden, 12);
  const state = garden.state;
  // An Autumn morning with the beds full and ripe: re-stage the ripest mix.
  const ripe = [
    ['pumpkin', 5], ['pumpkin', 5], ['tomato', 4], ['carrot', 2],
    ['carrot', 2], ['sunpetal', 1], ['tomato', 4], ['pumpkin', 4],
    ['carrot', 1], ['sunpetal', 0], ['tomato', 2], ['pumpkin', 3],
  ];
  for (let index = 0; index < ripe.length; index += 1) {
    const [cropId, growth] = ripe[index];
    const plot = state.plots[index];
    plot.crop = cropId;
    plot.growth = growth;
    plot.water = 1;
    plot.weed = false;
    plot.seasonPlanted = 'Autumn';
  }
  state.coins = 148;
  state.earned = 188;
  state.seeds = { sunpetal: 4, carrot: 3, tomato: 2, pumpkin: 2 };
  state.harvested = { sunpetal: 6, carrot: 5, tomato: 3, pumpkin: 2 };
  state.stats.harvested = 16;
  state.tool = 'harvest';
  state.selectedCrop = 'pumpkin';
  state.selectedPlot = 0;
  garden.say('The Autumn beds are bursting — harvest the Moon Pumpkins!');
  return { screen: SCREEN_PLAY, best: 188 };
}

function stageEnd(garden) {
  garden.reset();
  playUntilDay(garden, TOTAL_DAYS + 1);
  garden.state.tool = 'harvest';
  return { screen: SCREEN_OVER, best: garden.state.earned };
}

/**
 * Set `garden` to the named scene (start, play, harvest or end; any other
 * name is start) and return the screen to draw over it and the best score.
 */
export function stageShot(name, garden) {
  if (name === 'play') return stagePlay(garden);
  if (name === 'harvest') return stageHarvest(garden);
  if (name === 'end') return stageEnd(garden);
  return stageStart(garden);
}
