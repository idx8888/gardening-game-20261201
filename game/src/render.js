// Everything the player sees, drawn on one canvas with plain shapes — no images,
// no fonts to load. Layout: a top bar (coins, day, season, water, score), a seed
// shop on the left, the garden beds in the middle, and the season calendar on the
// right. The watering can follows the mouse wherever it goes.
import {
  CROPS, DAY_SECONDS, DAYS_PER_SEASON, FIELD, FONT, GARDEN, PALETTE,
  SEASONS, TANK_MAX, TOTAL_DAYS, WATER_PER_PLOT,
} from './config.js';
import { bonusCrop, dayInSeason, isRipe, plotRect, seasonOf, sellPrice } from './state.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TOP_H = 56;
const LEFT = { x: 8, y: 64, w: 152 };
const RIGHT = { x: 1120, y: 64, w: 152 };
const SEED_CARD_H = 62;
const SEED_GAP = 8;

export function seedCardRect(index) {
  return { x: LEFT.x, y: LEFT.y + 22 + index * (SEED_CARD_H + SEED_GAP), w: LEFT.w, h: SEED_CARD_H };
}
export function canCardRect() {
  return { x: LEFT.x, y: LEFT.y + 22 + 5 * (SEED_CARD_H + SEED_GAP) + 8, w: LEFT.w, h: 52 };
}
export function wellRect() {
  const c = canCardRect();
  return { x: LEFT.x, y: c.y + c.h + 8, w: LEFT.w, h: 52 };
}
export function endDayRect() {
  return { x: 1152, y: 10, w: 120, h: 36 };
}
export function soundRect() {
  return { x: 1096, y: 10, w: 44, h: 36 };
}

export function hit(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'left', weight = '') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A crop at its growth stage: sprout, bush, nearly grown, then ripe with fruit. */
function drawCrop(ctx, crop, stage, cx, cy, scale) {
  const s = scale;
  ctx.save();
  ctx.translate(cx, cy);
  if (stage <= 0) {
    // Sprout: two small leaves.
    ctx.fillStyle = crop.leaf;
    ellipse(ctx, -6 * s, -4 * s, 7 * s, 3.5 * s);
    ellipse(ctx, 6 * s, -4 * s, 7 * s, 3.5 * s);
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -8 * s); ctx.stroke();
  } else if (stage < 0.5) {
    // Young bush.
    ctx.fillStyle = crop.leaf;
    ellipse(ctx, 0, -10 * s, 12 * s, 9 * s);
    ellipse(ctx, -9 * s, -6 * s, 8 * s, 6 * s);
    ellipse(ctx, 9 * s, -6 * s, 8 * s, 6 * s);
  } else if (stage < 1) {
    // Nearly grown: leaves plus a hint of the fruit.
    ctx.fillStyle = crop.leaf;
    ellipse(ctx, 0, -14 * s, 15 * s, 11 * s);
    ellipse(ctx, -12 * s, -8 * s, 9 * s, 7 * s);
    ellipse(ctx, 12 * s, -8 * s, 9 * s, 7 * s);
    ctx.fillStyle = crop.fruit;
    ellipse(ctx, 0, -6 * s, 5 * s, 5 * s);
  } else if (crop.id === 'sunflower') {
    ctx.strokeStyle = '#2f7d32';
    ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34 * s); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ellipse(ctx, Math.cos(a) * 13 * s, -38 * s + Math.sin(a) * 13 * s, 7 * s, 4 * s);
    }
    ctx.fillStyle = '#8a5a2b';
    ellipse(ctx, 0, -38 * s, 9 * s, 9 * s);
  } else if (crop.id === 'pumpkin') {
    ctx.fillStyle = crop.leaf;
    ellipse(ctx, -14 * s, -8 * s, 12 * s, 6 * s);
    ellipse(ctx, 14 * s, -8 * s, 12 * s, 6 * s);
    ctx.fillStyle = crop.fruit;
    ellipse(ctx, 0, -12 * s, 17 * s, 14 * s);
    ctx.strokeStyle = '#c85f16';
    ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(0, -26 * s); ctx.lineTo(0, -32 * s); ctx.stroke();
  } else if (crop.id === 'tomato') {
    ctx.fillStyle = crop.leaf;
    ellipse(ctx, 0, -16 * s, 16 * s, 12 * s);
    ellipse(ctx, -13 * s, -9 * s, 10 * s, 8 * s);
    ellipse(ctx, 13 * s, -9 * s, 10 * s, 8 * s);
    ctx.fillStyle = crop.fruit;
    ellipse(ctx, -8 * s, -12 * s, 6 * s, 6 * s);
    ellipse(ctx, 8 * s, -14 * s, 6 * s, 6 * s);
    ellipse(ctx, 0, -6 * s, 6 * s, 6 * s);
  } else if (crop.id === 'carrot') {
    ctx.fillStyle = crop.leaf;
    ellipse(ctx, -6 * s, -16 * s, 5 * s, 10 * s);
    ellipse(ctx, 6 * s, -16 * s, 5 * s, 10 * s);
    ellipse(ctx, 0, -19 * s, 5 * s, 11 * s);
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.moveTo(-8 * s, -6 * s); ctx.lineTo(8 * s, -6 * s); ctx.lineTo(0, 8 * s);
    ctx.closePath(); ctx.fill();
  } else {
    // Lettuce: a leafy green head.
    ctx.fillStyle = crop.leaf;
    ellipse(ctx, 0, -12 * s, 15 * s, 11 * s);
    ellipse(ctx, -11 * s, -7 * s, 9 * s, 7 * s);
    ellipse(ctx, 11 * s, -7 * s, 9 * s, 7 * s);
    ctx.fillStyle = '#a8e063';
    ellipse(ctx, 0, -14 * s, 9 * s, 7 * s);
  }
  ctx.restore();
}

function drawWeed(ctx, cx, cy, s) {
  ctx.strokeStyle = '#2f7d32';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 12 * s, cy); ctx.lineTo(cx - 16 * s, cy - 22 * s);
  ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 28 * s);
  ctx.moveTo(cx + 12 * s, cy); ctx.lineTo(cx + 16 * s, cy - 20 * s);
  ctx.stroke();
  ctx.fillStyle = '#2f7d32';
  ellipse(ctx, cx - 16 * s, cy - 22 * s, 3 * s, 3 * s);
  ellipse(ctx, cx, cy - 28 * s, 3 * s, 3 * s);
  ellipse(ctx, cx + 16 * s, cy - 20 * s, 3 * s, 3 * s);
}

function drawPest(ctx, cx, cy, s) {
  ctx.fillStyle = '#3a2a18';
  ellipse(ctx, cx, cy, 6 * s, 5 * s);
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 1.5 * s;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath(); ctx.moveTo(cx - 4 * s, cy + i * 3 * s); ctx.lineTo(cx - 10 * s, cy + i * 4 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 4 * s, cy + i * 3 * s); ctx.lineTo(cx + 10 * s, cy + i * 4 * s); ctx.stroke();
  }
  ctx.fillStyle = '#e5534b';
  ctx.font = `bold ${Math.round(16 * s)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('!', cx + 14 * s, cy - 8 * s);
}

function drawCan(ctx, x, y, watering) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(watering ? -0.5 : -0.12);
  // Body.
  ctx.fillStyle = '#5b8def';
  roundRect(ctx, -16, -14, 32, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#3f6fd1';
  roundRect(ctx, -16, 6, 32, 6, 3);
  ctx.fill();
  // Spout with rose.
  ctx.strokeStyle = '#3f6fd1';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(14, -8); ctx.lineTo(30, -20); ctx.stroke();
  ctx.fillStyle = '#7fb0ff';
  ellipse(ctx, 32, -22, 7, 5);
  // Handle.
  ctx.strokeStyle = '#3f6fd1';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-16, -10); ctx.quadraticCurveTo(-30, -4, -16, 8); ctx.stroke();
  // Water drops when watering.
  if (watering) {
    ctx.fillStyle = '#4fc3f7';
    ellipse(ctx, 38, -8, 3, 5);
    ellipse(ctx, 44, 2, 3, 5);
    ellipse(ctx, 36, 12, 3, 5);
  }
  ctx.restore();
}

function drawPlot(ctx, state, plot, hover) {
  const r = plotRect(plot);
  const wet = plot.wet;
  ctx.fillStyle = wet ? PALETTE.soilWet : PALETTE.soilDry;
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.soilEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.stroke();
  // Furrows.
  ctx.strokeStyle = wet ? '#5f3d22' : '#a3763f';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i += 1) {
    const fy = r.y + (r.h / 4) * i;
    ctx.beginPath(); ctx.moveTo(r.x + 10, fy); ctx.lineTo(r.x + r.w - 10, fy); ctx.stroke();
  }
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h - 42;
  if (plot.crop >= 0) {
    const crop = CROPS[plot.crop];
    const stage = plot.growth / crop.days;
    drawCrop(ctx, crop, stage, cx, cy, 1.15);
    if (isRipe(plot)) {
      // Ripe: gold ring and sparkles.
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      roundRect(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 10);
      ctx.stroke();
      ctx.fillStyle = '#fff3b0';
      const tw = (Date.now() / 300) % 1;
      ellipse(ctx, r.x + 24, r.y + 22 + tw * 4, 3, 3);
      ellipse(ctx, r.x + r.w - 26, r.y + 30 - tw * 4, 3, 3);
      text(ctx, `READY ${sellPrice(plot.crop, state.day)}c`, cx, r.y + 24, 13, '#fff3b0', 'center', 'bold');
    } else {
      const pct = Math.min(1, stage);
      // Growth bar.
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(ctx, r.x + 14, r.y + r.h - 16, r.w - 28, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#7ed957';
      roundRect(ctx, r.x + 14, r.y + r.h - 16, (r.w - 28) * pct, 8, 4);
      ctx.fill();
      text(ctx, crop.name, cx, r.y + 24, 12, '#fff8e7', 'center', 'bold');
    }
  } else {
    text(ctx, 'empty', cx, r.y + 26, 12, 'rgba(255,248,231,0.75)', 'center');
  }
  if (plot.weed) {
    drawWeed(ctx, r.x + 26, r.y + r.h - 26, 1);
    text(ctx, 'WEED! click to pull', cx, r.y + r.h - 30, 11, '#ffe08a', 'center', 'bold');
  }
  if (plot.pest) drawPest(ctx, r.x + r.w - 24, r.y + 34, 1);
  if (!wet && plot.crop >= 0) {
    text(ctx, '💧 dry — water me', cx, r.y + r.h - 30, 11, '#bfe8ff', 'center', 'bold');
  }
  if (hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    roundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 11);
    ctx.stroke();
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#5b7a3a';
  ctx.fillRect(0, 0, FIELD.width, TOP_H);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(0, TOP_H - 4, FIELD.width, 4);
  text(ctx, '🌻 Sunny Plot', 16, 36, 26, '#fff8e7', 'left', 'bold');
  // Coins.
  ctx.fillStyle = PALETTE.gold;
  ellipse(ctx, 232, 28, 11, 11);
  text(ctx, 'c', 232, 32, 13, '#7a5230', 'center', 'bold');
  text(ctx, `${state.coins}`, 250, 36, 22, '#fff8e7', 'left', 'bold');
  text(ctx, `earned ${state.earned}c`, 250, 52, 11, '#d9ecc2', 'left');
  // Day + season.
  const season = SEASONS[seasonOf(state.day)];
  text(ctx, `Day ${state.day} / ${TOTAL_DAYS}  ·  ${season} ${dayInSeason(state.day)}`, 420, 34, 20, '#fff8e7', 'left', 'bold');
  text(ctx, state.weather === 'rainy' ? '🌧 rain — beds watered' : state.weather === 'cloudy' ? '☁ cloudy' : '☀ sunny', 420, 52, 12, '#d9ecc2', 'left');
  // Day progress bar.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, 700, 22, 150, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  roundRect(ctx, 700, 22, 150 * Math.min(1, state.dayTime / DAY_SECONDS), 10, 5);
  ctx.fill();
  text(ctx, 'day ends →', 700, 48, 11, '#d9ecc2', 'left');
  // Water tank.
  text(ctx, 'Water', 872, 26, 12, '#d9ecc2', 'left', 'bold');
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, 872, 30, 120, 12, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  roundRect(ctx, 872, 30, 120 * (state.tank / TANK_MAX), 12, 6);
  ctx.fill();
  text(ctx, `${state.tank}/${TANK_MAX}`, 1000, 42, 11, '#fff8e7', 'left');
  // Sound + End Day buttons.
  const s = soundRect();
  ctx.fillStyle = '#4a6330';
  roundRect(ctx, s.x, s.y, s.w, s.h, 8);
  ctx.fill();
  text(ctx, '♪', s.x + s.w / 2, s.y + 25, 18, '#fff8e7', 'center', 'bold');
  const e = endDayRect();
  ctx.fillStyle = '#f2c94c';
  roundRect(ctx, e.x, e.y, e.w, e.h, 8);
  ctx.fill();
  text(ctx, 'End Day ⏎', e.x + e.w / 2, e.y + 24, 15, '#3a2a18', 'center', 'bold');
}

function drawSeedShop(ctx, state) {
  text(ctx, 'SEED SHOP', LEFT.x, LEFT.y + 14, 14, PALETTE.text, 'left', 'bold');
  for (let i = 0; i < CROPS.length; i += 1) {
    const crop = CROPS[i];
    const r = seedCardRect(i);
    const picked = state.tool === 'seed' && state.selected === i;
    const bonus = bonusCrop(state.day).id === crop.id;
    ctx.fillStyle = picked ? '#ffe9a8' : PALETTE.panel;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = picked ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = picked ? 3 : 1.5;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.stroke();
    drawCrop(ctx, crop, 1, r.x + 26, r.y + 44, 0.85);
    text(ctx, `${crop.name}${bonus ? ' ★2x' : ''}`, r.x + 48, r.y + 22, 14, PALETTE.text, 'left', 'bold');
    text(ctx, `${crop.cost}c · ${crop.days}d · sells ${sellPrice(i, state.day)}c`, r.x + 48, r.y + 40, 11, PALETTE.muted, 'left');
    text(ctx, `own ${state.seeds[i]}  [${crop.key}]`, r.x + 48, r.y + 54, 11, state.seeds[i] > 0 ? PALETTE.green : PALETTE.red, 'left', 'bold');
  }
  // Watering can tool card.
  const c = canCardRect();
  const canPicked = state.tool === 'can';
  ctx.fillStyle = canPicked ? '#d6ecff' : PALETTE.panel;
  roundRect(ctx, c.x, c.y, c.w, c.h, 10);
  ctx.fill();
  ctx.strokeStyle = canPicked ? PALETTE.water : PALETTE.panelEdge;
  ctx.lineWidth = canPicked ? 3 : 1.5;
  roundRect(ctx, c.x, c.y, c.w, c.h, 10);
  ctx.stroke();
  drawCan(ctx, c.x + 28, c.y + 28, false);
  text(ctx, 'Watering can [W]', c.x + 52, c.y + 24, 13, PALETTE.text, 'left', 'bold');
  text(ctx, `${WATER_PER_PLOT} water / plot`, c.x + 52, c.y + 41, 11, PALETTE.muted, 'left');
  // Well refill button.
  const w = wellRect();
  ctx.fillStyle = '#cfe8ff';
  roundRect(ctx, w.x, w.y, w.w, w.h, 10);
  ctx.fill();
  ctx.strokeStyle = '#7fb0ff';
  ctx.lineWidth = 1.5;
  roundRect(ctx, w.x, w.y, w.w, w.h, 10);
  ctx.stroke();
  text(ctx, '⛲ Well — refill can', w.x + w.w / 2, w.y + 22, 13, '#2a4a6b', 'center', 'bold');
  text(ctx, 'free · click any time', w.x + w.w / 2, w.y + 40, 11, '#5b7a9a', 'center');
  // Help.
  const hy = w.y + w.h + 22;
  text(ctx, 'How to play', LEFT.x, hy, 12, PALETTE.text, 'left', 'bold');
  const lines = [
    '1. Buy seeds, pick one (1-5)',
    '2. Click an empty bed to plant',
    '3. Water it with the can (W)',
    '4. Click ripe crops to harvest',
    '5. Pull weeds, shoo aphids!',
    'Space ends the day. 28 days,',
    '4 seasons — best harvest wins.',
  ];
  lines.forEach((line, i) => text(ctx, line, LEFT.x, hy + 18 + i * 15, 11, PALETTE.muted, 'left'));
}

function drawCalendar(ctx, state) {
  text(ctx, 'SEASON CALENDAR', RIGHT.x, RIGHT.y + 14, 14, PALETTE.text, 'left', 'bold');
  let y = RIGHT.y + 26;
  for (let s = 0; s < SEASONS.length; s += 1) {
    const seasonStart = s * DAYS_PER_SEASON + 1;
    const current = seasonOf(state.day) === s;
    text(ctx, SEASONS[s], RIGHT.x, y + 14, 12, current ? PALETTE.green : PALETTE.muted, 'left', 'bold');
    for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
      const day = seasonStart + d;
      const cx = RIGHT.x + 4 + d * 21;
      const cy = y + 22;
      ctx.fillStyle = day < state.day ? '#bfe3a8' : day === state.day ? PALETTE.gold : '#ffffff';
      roundRect(ctx, cx, cy, 18, 18, 4);
      ctx.fill();
      ctx.strokeStyle = day === state.day ? '#b8860b' : PALETTE.panelEdge;
      ctx.lineWidth = day === state.day ? 2 : 1;
      roundRect(ctx, cx, cy, 18, 18, 4);
      ctx.stroke();
      text(ctx, String(day), cx + 9, cy + 13, 10, PALETTE.text, 'center');
    }
    y += 46;
  }
  // Season bonus + stats.
  const bonus = bonusCrop(state.day);
  const by = y + 8;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, RIGHT.x, by, RIGHT.w, 92, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, RIGHT.x, by, RIGHT.w, 92, 10);
  ctx.stroke();
  text(ctx, 'Season bonus', RIGHT.x + 10, by + 20, 12, PALETTE.muted, 'left', 'bold');
  drawCrop(ctx, bonus, 1, RIGHT.x + 26, by + 52, 0.9);
  text(ctx, `${bonus.name} sells 2x`, RIGHT.x + 48, by + 40, 12, PALETTE.text, 'left', 'bold');
  text(ctx, `${sellPrice(CROPS.indexOf(bonus), state.day)}c each`, RIGHT.x + 48, by + 58, 11, PALETTE.muted, 'left');
  text(ctx, `in ${SEASONS[seasonOf(state.day)]}`, RIGHT.x + 48, by + 76, 11, PALETTE.muted, 'left');
  const sy = by + 106;
  text(ctx, 'This year', RIGHT.x, sy, 12, PALETTE.text, 'left', 'bold');
  text(ctx, `Harvested  ${state.harvested}`, RIGHT.x, sy + 18, 12, PALETTE.muted, 'left');
  text(ctx, `Planted  ${state.planted}`, RIGHT.x, sy + 36, 12, PALETTE.muted, 'left');
  text(ctx, `Weeds pulled  ${state.weedsPulled}`, RIGHT.x, sy + 54, 12, PALETTE.muted, 'left');
  text(ctx, `Aphids shooed  ${state.pestsShooed}`, RIGHT.x, sy + 72, 12, PALETTE.muted, 'left');
  text(ctx, `Score  ${state.earned}c`, RIGHT.x, sy + 92, 13, PALETTE.text, 'left', 'bold');
}

function drawGardenBackdrop(ctx) {
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, TOP_H, FIELD.width, FIELD.height - TOP_H);
  // Grass tufts and flowers for texture.
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 24; i += 1) {
    const x = (i * 197) % 1280;
    const y = 90 + ((i * 89) % 600);
    ellipse(ctx, x, y, 14, 5);
  }
  ctx.fillStyle = '#fff';
  ellipse(ctx, 60, 660, 4, 4);
  ellipse(ctx, 1200, 120, 4, 4);
  ellipse(ctx, 1240, 640, 4, 4);
  ctx.fillStyle = '#ffd23f';
  ellipse(ctx, 90, 120, 4, 4);
  ellipse(ctx, 1180, 690, 4, 4);
  // Fence along the top of the garden.
  ctx.fillStyle = '#a9805a';
  ctx.fillRect(GARDEN.x - 8, GARDEN.y - 22, GARDEN.cols * (GARDEN.plotW + GARDEN.gapX) + 8, 8);
  for (let i = 0; i <= GARDEN.cols * 2; i += 1) {
    ctx.fillRect(GARDEN.x - 8 + i * 78, GARDEN.y - 30, 6, 16);
  }
}

function drawRain(ctx, state) {
  if (state.weather !== 'rainy') return;
  ctx.strokeStyle = 'rgba(120,180,255,0.55)';
  ctx.lineWidth = 2;
  for (const drop of state.rainDrops) {
    ctx.beginPath();
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - 4, drop.y + 14);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.colour;
    ellipse(ctx, p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawOverlay(ctx, title, lines, foot) {
  ctx.fillStyle = 'rgba(30,40,20,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const w = 640;
  const h = 120 + lines.length * 30;
  const x = (FIELD.width - w) / 2;
  const y = (FIELD.height - h) / 2;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  text(ctx, title, FIELD.width / 2, y + 52, 34, PALETTE.text, 'center', 'bold');
  lines.forEach((line, i) => text(ctx, line, FIELD.width / 2, y + 96 + i * 30, 18, PALETTE.muted, 'center'));
  if (foot) text(ctx, foot, FIELD.width / 2, y + h - 22, 15, PALETTE.green, 'center', 'bold');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 720;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale.x = canvas.width / FIELD.width;
    scale.y = canvas.height / FIELD.height;
  }
  resize();
  window.addEventListener('resize', resize);

  function draw(state, screen, best, mouse) {
    ctx.setTransform(scale.x, 0, 0, scale.y, 0, 0);
    // Sky + grass.
    ctx.fillStyle = PALETTE.sky;
    ctx.fillRect(0, 0, FIELD.width, TOP_H);
    drawGardenBackdrop(ctx);
    drawTopBar(ctx, state);
    drawSeedShop(ctx, state);
    drawCalendar(ctx, state);
    // Plots.
    const hover = mouse ? (function () {
      for (const plot of state.plots) {
        const r = plotRect(plot);
        if (hit(r, mouse.x, mouse.y)) return plot;
      }
      return null;
    })() : null;
    for (const plot of state.plots) drawPlot(ctx, state, plot, plot === hover);
    drawParticles(ctx, state);
    drawRain(ctx, state);
    // The watering can follows the mouse while playing.
    if (screen === SCREEN_PLAY && mouse) {
      const overPlot = hover !== null;
      drawCan(ctx, mouse.x, mouse.y - 6, mouse.down && overPlot);
    }
    // Message toast.
    if (state.messageTime > 0 && state.message) {
      ctx.fillStyle = 'rgba(30,40,20,0.8)';
      const mw = ctx.measureText(state.message).width + 28;
      roundRect(ctx, (FIELD.width - mw) / 2, FIELD.height - 44, mw, 30, 8);
      ctx.fill();
      text(ctx, state.message, FIELD.width / 2, FIELD.height - 24, 14, '#fff8e7', 'center');
    }
    if (screen === SCREEN_TITLE) {
      drawOverlay(ctx, '🌻 Sunny Plot', [
        'Grow a garden through four seasons — 28 days,',
        'five crops, weeds, aphids and rain. Plant seeds,',
        'water them, harvest ripe crops for coins.',
        `Best harvest so far: ${best}c`,
      ], 'Click or press Space to start');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay(ctx, 'Paused', ['Take a breath — the garden waits.'], 'Press P or click to keep gardening');
    } else if (screen === SCREEN_OVER) {
      drawOverlay(ctx, 'Harvest Year Complete!', [
        `Final score: ${state.earned} coins  ·  Best: ${Math.max(best, state.earned)}c`,
        `${state.harvested} crops harvested, ${state.planted} planted,`,
        `${state.weedsPulled} weeds pulled, ${state.pestsShooed} aphids shooed.`,
      ], 'Press Space to plant a new year');
    }
  }

  return { draw, hit };
}
