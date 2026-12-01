// The rules: planting, watering, harvesting, weeds, pests, and the day/season cycle.
// Every action returns true when it did something, so the caller knows which sound
// and message to play. The autopilot in shots.js drives these same functions.
import {
  CROPS, DAY_SECONDS, DAYS_PER_SEASON, PEST_CHANCE_PER_DAY, SEASONS,
  TANK_MAX, TOTAL_DAYS, WATER_PER_PLOT, WEED_CHANCE_PER_DAY,
} from './config.js';
import { bonusCrop, isRipe, rollWeather, seasonOf, sellPrice, setMessage } from './state.js';

export const EVENT_DAY = 1;
export const EVENT_OVER = 2;
export const EVENT_SEASON = 4;

export function buySeed(state, index, audio) {
  const crop = CROPS[index];
  if (state.coins < crop.cost) {
    setMessage(state, `Not enough coins for ${crop.name} seeds (${crop.cost}c).`);
    if (audio) audio.error();
    return false;
  }
  state.coins -= crop.cost;
  state.seeds[index] += 1;
  if (audio) audio.buy();
  return true;
}

export function plantSeed(state, plot, index, audio) {
  if (plot.crop >= 0) return false;
  if (state.seeds[index] <= 0) {
    setMessage(state, `No ${CROPS[index].name} seeds left — buy more in the seed shop.`);
    if (audio) audio.error();
    return false;
  }
  state.seeds[index] -= 1;
  plot.crop = index;
  plot.growth = 0;
  plot.ripeDays = 0;
  plot.justPlanted = 0.5;
  state.planted += 1;
  if (audio) audio.plant();
  return true;
}

export function waterPlot(state, plot, audio) {
  if (state.tank < WATER_PER_PLOT) {
    setMessage(state, 'The can is empty — click the well to refill it.');
    if (audio) audio.error();
    return false;
  }
  if (plot.wet) return false;
  state.tank -= WATER_PER_PLOT;
  plot.wet = true;
  plot.justWatered = 0.6;
  if (audio) audio.water();
  return true;
}

export function harvestPlot(state, plot, audio) {
  if (!isRipe(plot)) return false;
  const price = sellPrice(plot.crop, state.day);
  const crop = CROPS[plot.crop];
  state.coins += price;
  state.earned += price;
  state.harvested += 1;
  plot.crop = -1;
  plot.growth = 0;
  plot.ripeDays = 0;
  plot.pest = false;
  plot.justHarvested = 0.6;
  if (audio) audio.harvest();
  return price;
}

export function pullWeed(state, plot, audio) {
  if (!plot.weed) return false;
  plot.weed = false;
  plot.weedDays = 0;
  state.weedsPulled += 1;
  if (audio) audio.weed();
  return true;
}

export function shooPest(state, plot, audio) {
  if (!plot.pest) return false;
  plot.pest = false;
  state.pestsShooed += 1;
  if (audio) audio.pest();
  return true;
}

export function refillTank(state, audio) {
  if (state.tank >= TANK_MAX) return false;
  state.tank = TANK_MAX;
  if (audio) audio.water();
  setMessage(state, 'Can refilled at the well.');
  return true;
}

/** One fixed step of the live game: the day clock, particles, rain and messages. */
export function step(state, dt, audio) {
  let events = 0;
  if (state.over || !state.started) return events;
  state.dayTime += dt;
  if (state.messageTime > 0) state.messageTime -= dt;
  for (const plot of state.plots) {
    if (plot.justPlanted > 0) plot.justPlanted -= dt;
    if (plot.justWatered > 0) plot.justWatered -= dt;
    if (plot.justHarvested > 0) plot.justHarvested -= dt;
  }
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 220 * dt;
    if (p.age >= p.life) state.particles.splice(i, 1);
  }
  if (state.weather === 'rainy') {
    for (const drop of state.rainDrops) {
      drop.y += drop.s * dt;
      if (drop.y > 720) { drop.y = -10; drop.x = state.random() * 1280; }
    }
  }
  if (state.dayTime >= DAY_SECONDS) events |= endDay(state, audio);
  return events;
}

/** Close the day: crops grow on watered plots, weeds and pests arrive, the calendar moves. */
export function endDay(state, audio) {
  let events = EVENT_DAY;
  const seasonBefore = seasonOf(state.day);
  for (const plot of state.plots) {
    if (plot.crop >= 0) {
      if (plot.weed) {
        // A weed steals the day's water: nothing grows.
        plot.weedDays += 1;
      } else if (plot.wet) {
        plot.growth += 1;
      }
      if (isRipe(plot)) {
        plot.ripeDays += 1;
        if (plot.pest) {
          // Aphids eat a stage of growth overnight if left alone.
          plot.growth = Math.max(0, plot.growth - 1);
          plot.ripeDays = 0;
        }
      }
    }
    plot.wet = state.weather === 'rainy' ? true : false;
    if (plot.weedDays >= 2 && plot.crop >= 0) {
      // Two days choked by weeds and the crop withers away.
      plot.crop = -1;
      plot.growth = 0;
      plot.weed = false;
      plot.weedDays = 0;
      plot.ripeDays = 0;
    }
  }
  // New weeds and pests, from the seeded stream so a staged scene repeats exactly.
  for (const plot of state.plots) {
    if (!plot.weed && state.random() < WEED_CHANCE_PER_DAY) {
      plot.weed = true;
      plot.weedDays = 0;
    }
    if (plot.crop >= 0 && isRipe(plot) && !plot.pest && state.random() < PEST_CHANCE_PER_DAY) {
      plot.pest = true;
    }
  }
  state.day += 1;
  state.dayTime = 0;
  if (state.day > TOTAL_DAYS) {
    state.day = TOTAL_DAYS;
    state.over = true;
    return events | EVENT_OVER;
  }
  rollWeather(state);
  if (state.weather === 'rainy') {
    for (const plot of state.plots) plot.wet = true;
    setMessage(state, 'Rain overnight — every bed is watered!');
    if (audio) audio.rain();
  }
  if (seasonOf(state.day) !== seasonBefore) {
    events |= EVENT_SEASON;
    const bonus = bonusCrop(state.day);
    setMessage(state, `${SEASONS[seasonOf(state.day)]} has begun — ${bonus.name} sells double now!`);
    if (audio) audio.season();
  } else if (audio) {
    audio.dayEnd();
  }
  return events;
}

/** A day's worth of steps at once, used by the staged screenshot scenes. */
export function runDays(state, days, pilot) {
  for (let d = 0; d < days; d += 1) {
    if (state.over) break;
    if (pilot) pilot(state);
    // Water everything the pilot left dry, then close the day.
    for (const plot of state.plots) {
      if (!plot.wet && state.tank >= WATER_PER_PLOT) waterPlot(state, plot, null);
    }
    if (pilot) pilot(state);
    endDay(state, null);
  }
}

export { DAYS_PER_SEASON };
