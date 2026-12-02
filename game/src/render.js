// Drawing only: the garden's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Everything is drawn with canvas shapes —
// no images, no fonts and no sounds are loaded from anywhere. The gardener
// stands on the grass path under the beds, holding the selected tool.

import {
  CAN_CAPACITY, CROP_ORDER, CROPS, FIELD, GOAL_COINS, GRID, PALETTE, PANEL, PATH,
  SEASONS, TOOLBAR, TOTAL_DAYS, dayInSeason, daysNeeded,
  plotRect, seasonForDay, sellPrice,
} from './config.js';
import { growthStage as stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Toolbar buttons, in logical coordinates. */
const TOOL_BUTTONS = [
  { tool: 'plant', label: 'Plant', hint: 'seeds 1-4', x: 24, y: 596, width: 150, height: 52 },
  { tool: 'water', label: 'Water', hint: 'Q', x: 186, y: 596, width: 150, height: 52 },
  { tool: 'harvest', label: 'Harvest', hint: 'H', x: 348, y: 596, width: 150, height: 52 },
];
const END_DAY_BUTTON = { x: 1060, y: 596, width: 196, height: 52 };
const SEED_ROWS = CROP_ORDER.map((id, index) => ({
  crop: id, x: PANEL.x + 12, y: 128 + index * 60, width: PANEL.width - 24, height: 52,
}));
const BUY_SIZE = 30;

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function ellipse(context, x, y, rx, ry) {
  context.beginPath();
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  context.fill();
}

function circle(context, x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

/** A four-point sparkle, for ripe crops. */
function sparkle(context, x, y, size, alpha) {
  context.save();
  context.globalAlpha = alpha;
  context.fillStyle = '#fff7ae';
  context.beginPath();
  context.moveTo(x, y - size);
  context.quadraticCurveTo(x, y, x + size, y);
  context.quadraticCurveTo(x, y, x, y + size);
  context.quadraticCurveTo(x, y, x - size, y);
  context.quadraticCurveTo(x, y, x, y - size);
  context.fill();
  context.restore();
}

/** A water droplet shape at (x, y), pointing up. */
function droplet(context, x, y, size, color) {
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(x, y - size);
  context.quadraticCurveTo(x + size * 0.85, y + size * 0.4, x, y + size * 0.7);
  context.quadraticCurveTo(x - size * 0.85, y + size * 0.4, x, y - size);
  context.fill();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Client (CSS) pixels to logical playfield coordinates. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function text(value, x, y, size, color, align, bold) {
    const key = `${size}:${bold ? 1 : 0}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px system-ui, -apple-system, "Segoe UI", sans-serif`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawCrop(plot, rect, time) {
    const crop = CROPS[plot.crop];
    const stage = stageOf(plot);
    const cx = rect.x + rect.width / 2;
    const baseY = rect.y + rect.height - 26;
    if (stage === 0) {
      context.fillStyle = '#3d2b1a';
      circle(context, cx - 26, baseY - 4, 4);
      circle(context, cx, baseY - 8, 4);
      circle(context, cx + 26, baseY - 4, 4);
      return;
    }
    const leaf = crop.leaf;
    // Stems and leaves, bigger every stage.
    const height = 12 + stage * 12;
    context.strokeStyle = leaf;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(cx, baseY);
    context.lineTo(cx, baseY - height);
    context.stroke();
    context.fillStyle = leaf;
    ellipse(context, cx - 14, baseY - height * 0.55, 13 + stage * 2, 6 + stage);
    ellipse(context, cx + 14, baseY - height * 0.7, 13 + stage * 2, 6 + stage);
    if (stage >= 2) {
      ellipse(context, cx - 8, baseY - height - 2, 12, 8);
      ellipse(context, cx + 10, baseY - height + 2, 11, 7);
    }
    if (stage === 3) {
      context.fillStyle = crop.bloom;
      circle(context, cx - 10, baseY - height - 8, 5);
      circle(context, cx + 10, baseY - height - 10, 5);
      circle(context, cx, baseY - height - 14, 5);
    }
    if (stage === 4) {
      if (crop.id === 'sunpetal') {
        context.fillStyle = crop.bloom;
        for (let petal = 0; petal < 6; petal += 1) {
          const angle = (petal / 6) * Math.PI * 2 + time * 0.2;
          ellipse(context, cx + Math.cos(angle) * 13, baseY - height - 10 + Math.sin(angle) * 13, 8, 5);
        }
        context.fillStyle = crop.fruit;
        circle(context, cx, baseY - height - 10, 8);
      } else if (crop.id === 'carrot') {
        context.fillStyle = crop.fruit;
        context.beginPath();
        context.moveTo(cx - 16, baseY - 6);
        context.lineTo(cx - 8, baseY - 26);
        context.lineTo(cx, baseY - 6);
        context.closePath();
        context.fill();
        context.beginPath();
        context.moveTo(cx - 2, baseY - 6);
        context.lineTo(cx + 8, baseY - 28);
        context.lineTo(cx + 18, baseY - 6);
        context.closePath();
        context.fill();
      } else if (crop.id === 'tomato') {
        context.fillStyle = crop.fruit;
        circle(context, cx - 14, baseY - height - 4, 9);
        circle(context, cx + 13, baseY - height - 8, 10);
        circle(context, cx, baseY - height - 18, 9);
      } else {
        context.fillStyle = crop.fruit;
        ellipse(context, cx, baseY - 16, 26, 19);
        context.strokeStyle = '#2e7d32';
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(cx, baseY - 32);
        context.quadraticCurveTo(cx + 4, baseY - 42, cx + 10, baseY - 40);
        context.stroke();
      }
      const twinkle = 0.45 + 0.4 * Math.sin(time * 3 + rect.x);
      sparkle(context, cx - 30, baseY - height - 22, 7, twinkle);
      sparkle(context, cx + 32, baseY - height - 6, 5, 1 - twinkle * 0.5);
    }
  }

  function drawPlot(plot, index, state) {
    const rect = plotRect(index);
    const selected = state.selectedPlot === index;
    const hovered = state.hoverPlot === index;
    context.fillStyle = plot.water >= 0.5 ? PALETTE.soilWet : PALETTE.soil;
    roundRect(context, rect.x, rect.y, rect.width, rect.height, 12);
    context.fill();
    context.fillStyle = PALETTE.soilRow;
    for (let row = 0; row < 3; row += 1) {
      context.fillRect(rect.x + 12, rect.y + 26 + row * 34, rect.width - 24, 5);
    }
    if (plot.crop) drawCrop(plot, rect, state.time);
    if (plot.weed) {
      context.fillStyle = '#1e5631';
      for (let spike = -1; spike <= 1; spike += 1) {
        context.beginPath();
        const wx = rect.x + rect.width / 2 + spike * 26;
        context.moveTo(wx - 12, rect.y + rect.height - 30);
        context.lineTo(wx, rect.y + rect.height - 78);
        context.lineTo(wx + 12, rect.y + rect.height - 30);
        context.closePath();
        context.fill();
      }
      text('WEED', rect.x + rect.width / 2, rect.y + 24, 15, '#c8f7c5', 'center', true);
    }
    if (plot.crop) {
      const stage = stageOf(plot);
      const crop = CROPS[plot.crop];
      const needed = daysNeeded(crop, plot.seasonPlanted);
      text(
        stage === 4 ? `${crop.name} — RIPE!` : `${crop.name} ${stage}/4`,
        rect.x + 12, rect.y + 22, 15, '#fff3d6', 'left', true,
      );
      // Growth pips, on their own row so they never collide with the name.
      for (let pip = 0; pip < needed; pip += 1) {
        context.fillStyle = pip < plot.growth ? '#8be04e' : 'rgba(255,255,255,0.35)';
        circle(context, rect.x + rect.width - 16 - pip * 16, rect.y + 38, 5);
      }
      // Moisture bar along the bottom of the bed.
      context.fillStyle = 'rgba(0,0,0,0.35)';
      context.fillRect(rect.x + 12, rect.y + rect.height - 14, rect.width - 24, 6);
      context.fillStyle = plot.water >= 0.5 ? '#4fc3f7' : '#f2c94c';
      context.fillRect(rect.x + 12, rect.y + rect.height - 14, (rect.width - 24) * plot.water, 6);
      if (plot.water < 0.5) droplet(context, rect.x + rect.width - 18, rect.y + rect.height - 34, 8, 'rgba(180,220,255,0.85)');
    }
    if (selected || hovered) {
      context.strokeStyle = selected ? '#ffd94a' : 'rgba(255,255,255,0.7)';
      context.lineWidth = selected ? 4 : 2;
      roundRect(context, rect.x - 3, rect.y - 3, rect.width + 6, rect.height + 6, 14);
      context.stroke();
    }
  }

  /** The gardener, standing on the path under the selected bed, tool in hand. */
  function drawGardener(state) {
    const rect = plotRect(state.selectedPlot);
    const x = rect.x + rect.width / 2;
    const y = PATH.y + PATH.height - 4;
    const bob = Math.sin(state.time * 2) * 1.5;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(context, x, y, 26, 6);
    // Body: green apron over a shirt.
    context.fillStyle = '#e07a5f';
    roundRect(context, x - 15, y - 44 + bob, 30, 30, 8);
    context.fill();
    context.fillStyle = '#2e7d32';
    roundRect(context, x - 13, y - 30 + bob, 26, 18, 6);
    context.fill();
    // Head and straw hat.
    context.fillStyle = '#f2c9a0';
    circle(context, x, y - 52 + bob, 11);
    context.fillStyle = '#f2d06b';
    ellipse(context, x, y - 58 + bob, 20, 5);
    context.fillStyle = '#e8b93e';
    context.beginPath();
    context.arc(x, y - 58 + bob, 10, Math.PI, 0);
    context.fill();
    // Arm + the tool in hand.
    const handX = x + 16;
    const handY = y - 34 + bob;
    context.strokeStyle = '#f2c9a0';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + 8, y - 38 + bob);
    context.lineTo(handX, handY);
    context.stroke();
    if (state.tool === 'water') {
      context.fillStyle = '#3d8bfd';
      roundRect(context, handX - 2, handY - 12, 22, 18, 4);
      context.fill();
      context.strokeStyle = '#3d8bfd';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(handX + 20, handY - 6);
      context.lineTo(handX + 34, handY + 2);
      context.stroke();
      const drop = (state.time * 1.4) % 1;
      droplet(context, handX + 36, handY + 6 + drop * 14, 5, `rgba(120,190,255,${1 - drop})`);
      droplet(context, handX + 30, handY + 8 + ((drop + 0.5) % 1) * 12, 4, 'rgba(120,190,255,0.7)');
    } else if (state.tool === 'plant') {
      context.fillStyle = '#9aa5b1';
      context.beginPath();
      context.moveTo(handX, handY - 14);
      context.lineTo(handX + 12, handY + 2);
      context.lineTo(handX + 2, handY + 4);
      context.closePath();
      context.fill();
      context.strokeStyle = '#8b5e3c';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(handX, handY - 14);
      context.lineTo(handX - 8, handY - 24);
      context.stroke();
    } else {
      context.fillStyle = '#8b5e3c';
      context.beginPath();
      context.ellipse(handX + 8, handY + 2, 15, 9, 0, Math.PI, 0);
      context.fill();
      context.fillStyle = '#e63946';
      circle(context, handX + 2, handY - 2, 5);
      circle(context, handX + 12, handY - 4, 5);
      context.fillStyle = '#ffb703';
      circle(context, handX + 8, handY - 6, 5);
    }
    const toolLabel = state.tool === 'water' ? 'Watering can in hand' : state.tool === 'plant' ? 'Trowel in hand' : 'Basket in hand';
    context.fillStyle = 'rgba(20,40,20,0.65)';
    roundRect(context, x - 78, PATH.y + 2, 156, 20, 10);
    context.fill();
    text(toolLabel, x, PATH.y + 16, 12, '#e8f7d9', 'center', false);
  }

  function drawHeader(state) {
    const season = seasonForDay(state.day);
    context.fillStyle = PALETTE.header;
    context.fillRect(0, 0, FIELD.width, 72);
    // Title with a little sun.
    context.fillStyle = '#ffd94a';
    circle(context, 44, 34, 13);
    context.strokeStyle = '#ffd94a';
    context.lineWidth = 3;
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = (ray / 8) * Math.PI * 2;
      context.beginPath();
      context.moveTo(44 + Math.cos(angle) * 17, 34 + Math.sin(angle) * 17);
      context.lineTo(44 + Math.cos(angle) * 22, 34 + Math.sin(angle) * 22);
      context.stroke();
    }
    text('Sunpetal Acres', 68, 46, 30, PALETTE.headerText, 'left', true);
    // Season calendar: season name, day boxes for this season, day count.
    const seasonIndex = SEASONS.findIndex((item) => item.name === season.name);
    text('SEASON CALENDAR', 430, 22, 11, PALETTE.headerMuted, 'left', true);
    text(`${season.name}  •  Day ${state.day} of ${TOTAL_DAYS}`, 430, 48, 19, PALETTE.headerText, 'left', true);
    for (let index = 0; index < 5; index += 1) {
      const boxX = 700 + index * 34;
      const done = index < dayInSeason(state.day) - 1;
      const today = index === dayInSeason(state.day) - 1;
      context.fillStyle = today ? '#ffd94a' : done ? '#5da83c' : 'rgba(255,255,255,0.18)';
      roundRect(context, boxX, 18, 28, 28, 6);
      context.fill();
      text(String(index + 1), boxX + 14, 38, 15, today ? '#33301f' : '#f4ffe8', 'center', true);
    }
    text(`${SEASONS[(seasonIndex + 1) % 4].name} next`, 700, 62, 12, PALETTE.headerMuted, 'left', false);
    // Coins.
    context.fillStyle = PALETTE.coin;
    circle(context, 1000, 34, 15);
    text('C', 1000, 40, 17, '#7a5b00', 'center', true);
    text(String(state.coins), 1022, 44, 28, PALETTE.headerText, 'left', true);
    text(`earned ${state.earned}`, 1022, 62, 13, PALETTE.headerMuted, 'left', false);
    text('coins', 1140, 44, 15, PALETTE.headerMuted, 'left', false);
  }

  function drawPanel(state) {
    const season = seasonForDay(state.day);
    context.fillStyle = PALETTE.panel;
    roundRect(context, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 14);
    context.stroke();
    // Seed Sack.
    text('Seed Sack', PANEL.x + 14, PANEL.y + 26, 20, PALETTE.panelText, 'left', true);
    text('click a seed, then a bed', PANEL.x + 14, PANEL.y + 44, 12, PALETTE.panelMuted, 'left', false);
    for (const row of SEED_ROWS) {
      const crop = CROPS[row.crop];
      const selected = state.selectedCrop === row.crop;
      const inSeason = crop.seasons.includes(season.name);
      context.fillStyle = selected ? '#dcefc2' : '#f3ead0';
      roundRect(context, row.x, row.y, row.width, row.height, 10);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.toolActive;
        context.lineWidth = 3;
        roundRect(context, row.x, row.y, row.width, row.height, 10);
        context.stroke();
      }
      context.fillStyle = crop.leaf;
      ellipse(context, row.x + 24, row.y + 26, 12, 8);
      context.fillStyle = crop.fruit;
      circle(context, row.x + 24, row.y + 20, 6);
      text(`${crop.name}${inSeason ? ' ★' : ''}`, row.x + 44, row.y + 22, 16, PALETTE.panelText, 'left', true);
      text(`${crop.days} days • ${crop.cost} coins • sells ${sellPrice(crop, season.name)}`, row.x + 44, row.y + 42, 12, PALETTE.panelMuted, 'left', false);
      text(`×${state.seeds[row.crop]}`, row.x + row.width - 52, row.y + 32, 20, PALETTE.panelText, 'right', true);
      context.fillStyle = '#2e7d32';
      roundRect(context, row.x + row.width - 38, row.y + 11, BUY_SIZE, BUY_SIZE, 8);
      context.fill();
      text('+', row.x + row.width - 23, row.y + 34, 22, '#ffffff', 'center', true);
    }
    // Harvest Basket.
    const basketY = PANEL.y + 292;
    text('Harvest Basket', PANEL.x + 14, basketY, 20, PALETTE.panelText, 'left', true);
    let rowY = basketY + 26;
    for (const id of CROP_ORDER) {
      const crop = CROPS[id];
      context.fillStyle = crop.fruit;
      circle(context, PANEL.x + 22, rowY - 5, 6);
      text(crop.name, PANEL.x + 36, rowY, 15, PALETTE.panelText, 'left', false);
      text(`×${state.harvested[id]}`, PANEL.x + PANEL.width - 16, rowY, 15, PALETTE.panelText, 'right', true);
      rowY += 26;
    }
    context.fillStyle = PALETTE.panelMuted;
    context.fillRect(PANEL.x + 14, basketY + 132, PANEL.width - 28, 1);
    text(`Total harvested: ${state.stats.harvested}`, PANEL.x + 14, basketY + 156, 14, PALETTE.panelText, 'left', false);
    text(`★ in season: grows 1 day faster, sells +50%`, PANEL.x + 14, basketY + 176, 12, PALETTE.panelMuted, 'left', false);
  }

  function drawToolbar(state, muted) {
    context.fillStyle = PALETTE.toolBar;
    roundRect(context, TOOLBAR.x, TOOLBAR.y, TOOLBAR.width, TOOLBAR.height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, TOOLBAR.x, TOOLBAR.y, TOOLBAR.width, TOOLBAR.height, 14);
    context.stroke();
    for (const button of TOOL_BUTTONS) {
      const active = state.tool === button.tool;
      context.fillStyle = active ? PALETTE.toolActive : PALETTE.toolIdle;
      roundRect(context, button.x, button.y, button.width, button.height, 10);
      context.fill();
      if (button.tool === 'water') {
        droplet(context, button.x + 24, button.y + 26, 9, active ? '#bfe3ff' : '#3d8bfd');
      } else if (button.tool === 'plant') {
        context.fillStyle = active ? '#dcefc2' : '#5da83c';
        ellipse(context, button.x + 24, button.y + 28, 11, 7);
        context.fillStyle = active ? '#ffffff' : '#2e7d32';
        circle(context, button.x + 24, button.y + 20, 5);
      } else {
        context.fillStyle = active ? '#ffd94a' : '#8b5e3c';
        context.beginPath();
        context.ellipse(button.x + 24, button.y + 30, 13, 8, 0, Math.PI, 0);
        context.fill();
      }
      text(button.label, button.x + 46, button.y + 28, 19, active ? PALETTE.toolActiveText : PALETTE.panelText, 'left', true);
      text(button.hint, button.x + 46, button.y + 45, 12, active ? '#dcefc2' : PALETTE.panelMuted, 'left', false);
      if (button.tool === 'water') {
        // The can's remaining charges, as droplets along the button's foot.
        const dropColor = active ? '#bfe3ff' : '#3d8bfd';
        for (let drop = 0; drop < CAN_CAPACITY; drop += 1) {
          droplet(context, button.x + button.width - 14 - drop * 11, button.y + 44, 4.5,
            drop < state.canWater ? dropColor : 'rgba(120,120,120,0.3)');
        }
      }
    }
    const crop = CROPS[state.selectedCrop];
    const season = seasonForDay(state.day);
    text(`Planting: ${crop.name} — ${daysNeeded(crop, season.name)} watered days, sells ${sellPrice(crop, season.name)} coins`,
      520, 622, 16, PALETTE.panelText, 'left', true);
    text('Move: arrows / WASD   •   Use tool: Space   •   End day: N   •   Pause: P   •   Sound: M',
      520, 648, 13, PALETTE.panelMuted, 'left', false);
    // End Day button and goal progress.
    context.fillStyle = PALETTE.endDay;
    roundRect(context, END_DAY_BUTTON.x, END_DAY_BUTTON.y, END_DAY_BUTTON.width, END_DAY_BUTTON.height, 10);
    context.fill();
    text('End Day  (N)', END_DAY_BUTTON.x + END_DAY_BUTTON.width / 2, END_DAY_BUTTON.y + 34, 20, PALETTE.endDayText, 'center', true);
    const goalWidth = END_DAY_BUTTON.width;
    const progress = Math.min(1, state.earned / GOAL_COINS);
    text(`Goal: ${GOAL_COINS} coins by Day ${TOTAL_DAYS}`, END_DAY_BUTTON.x, 676, 12, PALETTE.panelText, 'left', false);
    context.fillStyle = '#d9c48f';
    context.fillRect(END_DAY_BUTTON.x, 684, goalWidth, 10);
    context.fillStyle = progress >= 1 ? '#ffd94a' : '#2e7d32';
    context.fillRect(END_DAY_BUTTON.x, 684, goalWidth * progress, 10);
    text(muted ? 'Sound: off (M)' : 'Sound: on (M)', TOOLBAR.x + 2, 700, 12, PALETTE.panelMuted, 'left', false);
    // Toast message.
    if (state.message && state.time - state.messageAt < 5) {
      const alpha = state.time - state.messageAt > 4 ? 5 - (state.time - state.messageAt) : 1;
      context.save();
      context.globalAlpha = alpha;
      context.fillStyle = PALETTE.toast;
      const messageWidth = Math.min(760, state.message.length * 7.5 + 32);
      roundRect(context, 520, 664, messageWidth, 26, 8);
      context.fill();
      text(state.message, 536, 682, 14, '#f4ffe8', 'left', false);
      context.restore();
    }
  }

  function drawGarden(state, season) {
    context.fillStyle = season.grass;
    context.fillRect(0, 72, FIELD.width, 504);
    context.fillStyle = season.tint;
    context.fillRect(0, 72, FIELD.width, 6);
    for (let index = 0; index < state.plots.length; index += 1) {
      drawPlot(state.plots[index], index, state);
    }
    // The path and the gardener.
    context.fillStyle = '#d9c48f';
    context.fillRect(PATH.x, PATH.y, PATH.width, PATH.height);
    context.fillStyle = '#c9b078';
    for (let stone = 0; stone < 8; stone += 1) {
      ellipse(context, PATH.x + 60 + stone * 110, PATH.y + 30, 26, 8);
    }
    drawGardener(state);
  }

  function drawPanelOverlay(title, lines, prompt) {
    context.fillStyle = 'rgba(20,40,20,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 660;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 18);
    context.fill();
    context.strokeStyle = '#2e7d32';
    context.lineWidth = 3;
    roundRect(context, x, y, width, height, 18);
    context.stroke();
    text(title, FIELD.width / 2, y + 64, 40, PALETTE.panelText, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 108 + index * 32, 18, PALETTE.panelMuted, 'center', false);
    }
    text(prompt, FIELD.width / 2, y + height - 28, 20, '#2e7d32', 'center', true);
  }

  /** Paint one frame: header, garden, side panel and toolbar, or a panel screen. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const season = seasonForDay(state.day);
    drawHeader(state);
    if (screen === SCREEN_TITLE) {
      drawGarden(state, season);
      drawPanel(state);
      drawToolbar(state, muted);
      drawPanelOverlay('Sunpetal Acres', [
        `Plant seeds, water them, harvest when ripe — earn ${GOAL_COINS} coins in 20 days.`,
        'In-season crops grow 1 day faster and sell for 50% more. Winter slows everything.',
        'Click a seed, then a bed. Water with Q, harvest with H, end the day with N.',
        `Best so far: ${best} coins earned`,
      ], 'Press Space or click to start');
      return;
    }
    drawGarden(state, season);
    drawPanel(state);
    drawToolbar(state, muted);
    if (screen === SCREEN_PAUSED) {
      drawPanelOverlay('Paused', ['The garden waits for you.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_OVER) {
      const rank = state.earned >= GOAL_COINS ? 'Golden Trowel!' : state.earned >= GOAL_COINS / 2 ? 'Green Thumb!' : 'Sprout Gardener';
      drawPanelOverlay(state.won ? 'Golden Trowel!' : 'Season Complete', [
        `Rank: ${rank}`,
        `Coins earned: ${state.earned}  (goal ${GOAL_COINS})   •   Harvested: ${state.stats.harvested}`,
        `Planted: ${state.stats.planted}   •   Watered: ${state.stats.watered}   •   Weeds pulled: ${state.stats.weedsCleared}`,
        `Best: ${best} coins earned`,
      ], 'Press Space or click to play again');
    }
  }

  /** What a logical point hits, or null. */
  function hitTest(x, y) {
    if (x >= 0 && x < FIELD.width && y >= 0 && y < 72) return { type: 'header' };
    for (let index = 0; index < statePlotsCount(); index += 1) {
      const rect = plotRect(index);
      if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) {
        return { type: 'plot', index };
      }
    }
    for (const row of SEED_ROWS) {
      if (x >= row.x && x <= row.x + row.width && y >= row.y && y <= row.y + row.height) {
        const buy = { x: row.x + row.width - 38, y: row.y + 11, width: BUY_SIZE, height: BUY_SIZE };
        if (x >= buy.x && x <= buy.x + buy.width && y >= buy.y && y <= buy.y + buy.height) {
          return { type: 'buy', crop: row.crop };
        }
        return { type: 'seed', crop: row.crop };
      }
    }
    for (const button of TOOL_BUTTONS) {
      if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) {
        return { type: 'tool', tool: button.tool };
      }
    }
    if (x >= END_DAY_BUTTON.x && x <= END_DAY_BUTTON.x + END_DAY_BUTTON.width
      && y >= END_DAY_BUTTON.y && y <= END_DAY_BUTTON.y + END_DAY_BUTTON.height) {
      return { type: 'endDay' };
    }
    return null;
  }

  function statePlotsCount() {
    return GRID.cols * GRID.rows;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, hitTest, toLogical };
}
