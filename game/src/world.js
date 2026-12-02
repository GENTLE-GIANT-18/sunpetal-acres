// Sunpetal Acres: the garden's rules and state, with no drawing and no browser
// in it. Twelve beds, four crops, water that carries between days, weeds,
// a seed sack you buy from and a harvest basket you sell into. Every action
// returns what happened as bit flags, so the caller can react (sound, toast)
// without the world knowing about screens.

import {
  CAN_CAPACITY, CROPS, DAYS_PER_SEASON, GOAL_COINS, PLOT_COUNT, SEASONS,
  START_COINS, TOTAL_DAYS, daysNeeded, seasonForDay, sellPrice,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_DAY = 8;
export const EVENT_OVER = 16;
export const EVENT_ERROR = 32;
export const EVENT_BUY = 64;
export const EVENT_WEED = 128;
export const EVENT_SEASON = 256;

/** A plot's growth stage, 0 (seed) to 4 (ripe), from watered days so far. */
export function growthStage(plot) {
  if (!plot.crop) return -1;
  const crop = CROPS[plot.crop];
  const needed = daysNeeded(crop, plot.seasonPlanted);
  if (plot.growth >= needed) return 4;
  return Math.min(3, Math.floor((plot.growth / needed) * 4));
}

export function isRipe(plot) {
  return plot.crop !== null && growthStage(plot) === 4;
}

/** Coins a ripe plot sells for right now (season bonus at harvest time). */
export function harvestValue(plot, seasonName) {
  return sellPrice(CROPS[plot.crop], seasonName);
}

export function createGarden(random) {
  const state = {
    day: 1,
    coins: START_COINS,
    earned: 0,
    seeds: { sunpetal: 4, carrot: 3, tomato: 2, pumpkin: 1 },
    harvested: { sunpetal: 0, carrot: 0, tomato: 0, pumpkin: 0 },
    plots: [],
    tool: 'plant',
    selectedCrop: 'sunpetal',
    selectedPlot: 5,
    hoverPlot: -1,
    canWater: CAN_CAPACITY,
    time: 0,
    message: '',
    messageAt: 0,
    over: false,
    won: false,
    stats: { planted: 0, watered: 0, harvested: 0, weedsCleared: 0 },
  };
  for (let index = 0; index < PLOT_COUNT; index += 1) {
    state.plots.push({ crop: null, growth: 0, water: 0, weed: false, seasonPlanted: 'Spring' });
  }

  function seasonName() {
    return seasonForDay(state.day).name;
  }

  function reset() {
    state.day = 1;
    state.coins = START_COINS;
    state.earned = 0;
    state.seeds = { sunpetal: 4, carrot: 3, tomato: 2, pumpkin: 1 };
    state.harvested = { sunpetal: 0, carrot: 0, tomato: 0, pumpkin: 0 };
    for (const plot of state.plots) {
      plot.crop = null;
      plot.growth = 0;
      plot.water = 0;
      plot.weed = false;
      plot.seasonPlanted = 'Spring';
    }
    state.tool = 'plant';
    state.selectedCrop = 'sunpetal';
    state.selectedPlot = 5;
    state.hoverPlot = -1;
    state.canWater = CAN_CAPACITY;
    state.over = false;
    state.won = false;
    state.stats = { planted: 0, watered: 0, harvested: 0, weedsCleared: 0 };
    state.message = 'Welcome to Sunpetal Acres!';
    state.messageAt = 0;
  }

  function say(text) {
    state.message = text;
    state.messageAt = state.time;
  }

  function plotAt(index) {
    return state.plots[index] ?? null;
  }

  /** Plant the selected seed in a plot. */
  function plant(index) {
    const plot = plotAt(index);
    if (!plot) return EVENT_ERROR;
    if (plot.weed) {
      say('A weed blocks this bed — clear it first.');
      return EVENT_ERROR;
    }
    if (plot.crop) {
      say('This bed is already planted.');
      return EVENT_ERROR;
    }
    const crop = CROPS[state.selectedCrop];
    if (state.seeds[crop.id] <= 0) {
      say(`No ${crop.name} seeds left — buy more in the Seed Sack.`);
      return EVENT_ERROR;
    }
    state.seeds[crop.id] -= 1;
    plot.crop = crop.id;
    plot.growth = 0;
    plot.water = 0.25;
    plot.seasonPlanted = seasonName();
    state.stats.planted += 1;
    say(`Planted ${crop.name}. Water it to help it grow!`);
    return EVENT_PLANT;
  }

  /** Water a planted plot: moisture jumps to full and carries into tomorrow. */
  function water(index) {
    const plot = plotAt(index);
    if (!plot) return EVENT_ERROR;
    if (plot.weed) {
      say('A weed blocks this bed — clear it first.');
      return EVENT_ERROR;
    }
    if (!plot.crop) {
      say('Nothing to water here — plant a seed first.');
      return EVENT_ERROR;
    }
    if (plot.water >= 0.99 && growthStage(plot) === 4) {
      say('Already ripe and watered — harvest it!');
      return EVENT_ERROR;
    }
    if (state.canWater <= 0) {
      say('The can is empty — it refills tomorrow morning.');
      return EVENT_ERROR;
    }
    plot.water = 1;
    state.canWater -= 1;
    state.stats.watered += 1;
    say('Splish! The soil drinks it in.');
    return EVENT_WATER;
  }

  /** Harvest a ripe crop: it sells at once, in-season crops for 50% more. */
  function harvest(index) {
    const plot = plotAt(index);
    if (!plot) return EVENT_ERROR;
    if (plot.weed) {
      plot.weed = false;
      state.stats.weedsCleared += 1;
      say('Weed pulled. The bed is clear again.');
      return EVENT_WEED;
    }
    if (!plot.crop) {
      say('Nothing to harvest here.');
      return EVENT_ERROR;
    }
    if (!isRipe(plot)) {
      const crop = CROPS[plot.crop];
      say(`${crop.name} is not ripe yet — stage ${growthStage(plot)} of 4.`);
      return EVENT_ERROR;
    }
    const crop = CROPS[plot.crop];
    const value = harvestValue(plot, seasonName());
    state.coins += value;
    state.earned += value;
    state.harvested[crop.id] += 1;
    state.stats.harvested += 1;
    plot.crop = null;
    plot.growth = 0;
    plot.water = 0.2;
    say(`Harvested ${crop.name} for ${value} coins${value > crop.sell ? ' — in-season bonus!' : ''}`);
    return EVENT_HARVEST;
  }

  /** Clear a weed without harvesting. */
  function clearWeed(index) {
    const plot = plotAt(index);
    if (!plot || !plot.weed) return EVENT_ERROR;
    plot.weed = false;
    state.stats.weedsCleared += 1;
    say('Weed pulled. The bed is clear again.');
    return EVENT_WEED;
  }

  /** One click on a plot does the obvious thing for what is there. */
  function applyToPlot(index) {
    const plot = plotAt(index);
    if (!plot) return EVENT_ERROR;
    if (plot.weed) return clearWeed(index);
    if (plot.crop && isRipe(plot)) return harvest(index);
    if (state.tool === 'water') return water(index);
    if (state.tool === 'harvest') return harvest(index);
    return plant(index);
  }

  /** Buy one seed of a crop from the Seed Sack. */
  function buySeed(cropId) {
    const crop = CROPS[cropId];
    if (!crop) return EVENT_ERROR;
    if (state.coins < crop.cost) {
      say(`Not enough coins for ${crop.name} seeds (${crop.cost} coins).`);
      return EVENT_ERROR;
    }
    if (state.seeds[cropId] >= 9) {
      say('The sack is full of those seeds already.');
      return EVENT_ERROR;
    }
    state.coins -= crop.cost;
    state.seeds[cropId] += 1;
    say(`Bought 1 ${crop.name} seed for ${crop.cost} coins.`);
    return EVENT_BUY;
  }

  /** End the day: watered crops grow, moisture fades, weeds sprout, seeds arrive. */
  function endDay() {
    if (state.over) return EVENT_ERROR;
    const season = seasonName();
    for (const plot of state.plots) {
      if (!plot.crop) {
        plot.water = Math.max(0, plot.water - 0.3);
        continue;
      }
      if (plot.water >= 0.5) plot.growth += 1;
      plot.water = Math.max(0, plot.water - 0.6);
    }
    state.day += 1;
    // The can refills every morning.
    state.canWater = CAN_CAPACITY;
    let events = EVENT_DAY;
    if (state.day > TOTAL_DAYS) {
      // The season ends on day 20: keep the calendar on day 20.
      state.day = TOTAL_DAYS;
      state.over = true;
      state.won = state.earned >= GOAL_COINS;
      say(state.won
        ? `Golden Trowel! You earned ${state.earned} coins in ${TOTAL_DAYS} days!`
        : `Season over — you earned ${state.earned} of ${GOAL_COINS} coins.`);
      return events | EVENT_OVER;
    }
    // Morning delivery: the market drops off sunpetals and carrots; the slow,
    // valuable crops (tomato, pumpkin) must be bought from the Seed Sack.
    // That is the season's real choice: free and fast, or dear and grand.
    state.seeds.sunpetal = Math.min(9, state.seeds.sunpetal + 2);
    state.seeds.carrot = Math.min(9, state.seeds.carrot + 1);
    // Weeds sprout on one or two empty beds, from the third morning on.
    let weeds = 0;
    if (state.day >= 3) {
      weeds = 1 + (random() < 0.4 ? 1 : 0);
    }
    const empty = state.plots
      .map((plot, index) => ({ plot, index }))
      .filter(({ plot }) => !plot.crop && !plot.weed);
    while (weeds > 0 && empty.length > 0) {
      const pick = empty.splice(Math.floor(random() * empty.length), 1)[0];
      pick.plot.weed = true;
      weeds -= 1;
    }
    const newSeason = seasonForDay(state.day).name;
    if (newSeason !== season) {
      events |= EVENT_SEASON;
      say(`${newSeason} begins! ${newSeason === 'Winter' ? 'Everything grows slower now.' : 'Check which crops it rewards.'}`);
    } else {
      say(`Day ${state.day} of ${TOTAL_DAYS} — ${newSeason}. The garden wakes up.`);
    }
    return events;
  }

  /** Ambient time for sparkles and bobbing; the garden itself is turn-based. */
  function step(dt) {
    state.time += dt;
  }

  reset();
  return {
    state, reset, plant, water, harvest, clearWeed, applyToPlot, buySeed, endDay,
    step, seasonName, say,
    seasonIndex() {
      return Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON));
    },
  };
}
