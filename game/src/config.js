// Sunpetal Acres: every tuning number, crop, season and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A season lasts this many days; a full year is 4 seasons = 20 days. */
export const DAYS_PER_SEASON = 5;
export const TOTAL_DAYS = 20;

/** Coins needed by the last day to earn the Golden Trowel. */
export const GOAL_COINS = 600;

/** The watering can holds this many waterings; it refills every morning. */
export const CAN_CAPACITY = 6;
export const START_COINS = 40;

/** The garden bed grid. */
export const GRID = { cols: 4, rows: 3, x: 24, y: 84, plotWidth: 216, plotHeight: 132, gapX: 16, gapY: 14 };
/** The grass strip under the beds where the gardener stands (y 508..568). */
export const PATH = { x: 24, y: 508, width: 912, height: 60 };
export const PLOT_COUNT = GRID.cols * GRID.rows;

/** Right-hand panel (seed sack + harvest basket) and bottom toolbar. */
export const PANEL = { x: 952, y: 84, width: 304, height: 476 };
export const TOOLBAR = { x: 24, y: 576, width: 1232, height: 128 };

/** Plot rectangle for a plot index, in logical coordinates. */
export function plotRect(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: GRID.x + col * (GRID.plotWidth + GRID.gapX),
    y: GRID.y + row * (GRID.plotHeight + GRID.gapY),
    width: GRID.plotWidth,
    height: GRID.plotHeight,
  };
}

export const TOOLS = { plant: 'plant', water: 'water', harvest: 'harvest' };

/**
 * The four crops. days: watered days to ripen. cost: coins per seed.
 * sell: coins on harvest. seasons: the seasons that reward this crop
 * (in season it ripens one day sooner and sells for 50% more).
 * Winter is nobody's season: everything grows one day slower there.
 */
export const CROPS = {
  sunpetal: {
    id: 'sunpetal', name: 'Sunpetal', days: 2, cost: 5, sell: 12,
    seasons: ['Spring', 'Summer'], blurb: 'Fast and sunny',
    leaf: '#5da83c', bloom: '#ffd94a', fruit: '#ffb703',
  },
  carrot: {
    id: 'carrot', name: 'Amber Carrot', days: 3, cost: 8, sell: 20,
    seasons: ['Spring', 'Autumn'], blurb: 'Sweet underground',
    leaf: '#3f9142', bloom: '#7ec850', fruit: '#ff8c2e',
  },
  tomato: {
    id: 'tomato', name: 'Ruby Tomato', days: 4, cost: 12, sell: 32,
    seasons: ['Summer'], blurb: 'Juicy summer star',
    leaf: '#2f7d32', bloom: '#ffe066', fruit: '#e63946',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Moon Pumpkin', days: 5, cost: 15, sell: 45,
    seasons: ['Summer', 'Autumn'], blurb: 'Slow but grand',
    leaf: '#2e7d32', bloom: '#ffb703', fruit: '#fb8500',
  },
};
export const CROP_ORDER = ['sunpetal', 'carrot', 'tomato', 'pumpkin'];

export const SEASONS = [
  { name: 'Spring', sky: '#bfe8c9', grass: '#7cc46a', tint: '#e8f7d9' },
  { name: 'Summer', sky: '#ffe9a8', grass: '#5fb84e', tint: '#fff3c4' },
  { name: 'Autumn', sky: '#ffd9a0', grass: '#a8a04a', tint: '#fdeec9' },
  { name: 'Winter', sky: '#dfe9f2', grass: '#8fae8b', tint: '#e8eef2' },
];

/** Season name for a day number (1-based). */
export function seasonForDay(day) {
  return SEASONS[Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON))];
}

/** Day number inside its season (1..5). */
export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Watered days a crop needs in a season: -1 in season (never below 2, so
 *  even the fastest crop shows its stages), +1 in Winter. */
export function daysNeeded(crop, seasonName) {
  let needed = crop.days;
  if (crop.seasons.includes(seasonName)) needed -= 1;
  if (seasonName === 'Winter') needed += 1;
  return Math.max(2, needed);
}

/** Coins a ripe crop sells for in a season: +50% in season. */
export function sellPrice(crop, seasonName) {
  return crop.seasons.includes(seasonName) ? Math.round(crop.sell * 1.5) : crop.sell;
}

export const PALETTE = {
  backdrop: '#20301f',
  header: '#1d4d2b',
  headerText: '#f4ffe8',
  headerMuted: '#b7d9a8',
  panel: '#fff8e6',
  panelEdge: '#d9c48f',
  panelText: '#33301f',
  panelMuted: '#7a6f4d',
  soil: '#6b4226',
  soilDark: '#54331d',
  soilWet: '#4a2c17',
  soilRow: '#7d5233',
  grassDark: '#4c8a3f',
  toolBar: '#fff8e6',
  toolActive: '#2e7d32',
  toolActiveText: '#ffffff',
  toolIdle: '#e8dfc3',
  endDay: '#2e7d32',
  endDayText: '#ffffff',
  coin: '#f2c94c',
  danger: '#c0392b',
  toast: '#1d4d2b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunpetal-acres.best';
