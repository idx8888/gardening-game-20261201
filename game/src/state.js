// The garden's state: plots, inventory, calendar and weather. Pure data plus the
// small helpers that read it; the rules that change it live in sim.js.
import {
  CROPS, DAYS_PER_SEASON, GARDEN, SEASONS, SEASON_BONUS, START_COINS,
  START_SEEDS, TANK_MAX, TOTAL_DAYS,
} from './config.js';

export function createState(random) {
  const plots = [];
  for (let row = 0; row < GARDEN.rows; row += 1) {
    for (let col = 0; col < GARDEN.cols; col += 1) {
      plots.push({
        row, col,
        crop: -1, // index into CROPS, -1 = empty
        growth: 0, // watered days of growth so far
        wet: false,
        weed: false,
        weedDays: 0,
        pest: false,
        ripeDays: 0, // days sitting ripe unharvested
        justPlanted: 0,
        justWatered: 0,
        justHarvested: 0,
      });
    }
  }
  const state = {
    random,
    plots,
    coins: START_COINS,
    earned: 0,
    seeds: CROPS.map(() => START_SEEDS),
    tank: TANK_MAX,
    day: 1, // 1..28
    dayTime: 0, // seconds into the current day
    weather: 'sunny', // sunny | cloudy | rainy
    selected: -1, // selected seed index, -1 = watering can
    tool: 'can', // 'can' | 'seed'
    harvested: 0,
    weedsPulled: 0,
    pestsShooed: 0,
    planted: 0,
    over: false,
    started: false,
    message: '',
    messageTime: 0,
    particles: [],
    rainDrops: [],
  };
  rollWeather(state);
  return state;
}

/** Pick tomorrow's weather from the seeded stream. */
export function rollWeather(state) {
  const r = state.random();
  state.weather = r < 0.2 ? 'rainy' : r < 0.45 ? 'cloudy' : 'sunny';
  if (state.weather === 'rainy') {
    state.rainDrops = [];
    for (let i = 0; i < 40; i += 1) {
      state.rainDrops.push({ x: state.random() * 1280, y: state.random() * 720, s: 380 + state.random() * 220 });
    }
  }
}

export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function seasonName(day) {
  return SEASONS[seasonOf(day)];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** The crop the current season rewards at double price. */
export function bonusCrop(day) {
  return CROPS[SEASON_BONUS[seasonOf(day)]];
}

export function sellPrice(cropIndex, day) {
  const crop = CROPS[cropIndex];
  return cropIndex === SEASON_BONUS[seasonOf(day)] ? crop.sell * 2 : crop.sell;
}

export function isRipe(plot) {
  return plot.crop >= 0 && plot.growth >= CROPS[plot.crop].days;
}

export function plotAt(state, x, y) {
  for (const plot of state.plots) {
    const px = GARDEN.x + plot.col * (GARDEN.plotW + GARDEN.gapX);
    const py = GARDEN.y + plot.row * (GARDEN.plotH + GARDEN.gapY);
    if (x >= px && x < px + GARDEN.plotW && y >= py && y < py + GARDEN.plotH) return plot;
  }
  return null;
}

export function plotRect(plot) {
  return {
    x: GARDEN.x + plot.col * (GARDEN.plotW + GARDEN.gapX),
    y: GARDEN.y + plot.row * (GARDEN.plotH + GARDEN.gapY),
    w: GARDEN.plotW,
    h: GARDEN.plotH,
  };
}

export function setMessage(state, text) {
  state.message = text;
  state.messageTime = 3;
}

export function addParticles(state, x, y, colour, count) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      x, y,
      vx: (state.random() - 0.5) * 140,
      vy: -40 - state.random() * 90,
      life: 0.6 + state.random() * 0.4,
      age: 0,
      colour,
      size: 3 + state.random() * 4,
    });
  }
}
