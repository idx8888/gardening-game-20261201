// The screenshot scenes behind ?shot=start|play|late|end. Each one plays the real
// rules forward from a fresh garden for a fixed number of days, steered by a simple
// autopilot (plant the cheapest seed it can afford in every empty bed, water every
// dry bed, harvest anything ripe, pull weeds, shoo aphids), so the frame is what a
// real game looks like and the same seed always gives the same frame.
import { CROPS, TOTAL_DAYS } from './config.js';
import { bonusCrop, isRipe } from './state.js';
import { endDay, harvestPlot, plantSeed, pullWeed, shooPest, waterPlot } from './sim.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_DAYS = 2;
const PLAY_DAYS = 9;
const LATE_DAYS = 19;

/** One autopilot pass over the garden: buy, plant, water, harvest, weed, shoo. */
function autopilot(state, harvest = true) {
  // Harvest anything ripe first — it frees the bed and pays for seeds.
  if (harvest) {
    for (const plot of state.plots) {
      if (isRipe(plot)) harvestPlot(state, plot, null);
    }
  }
  // Pull weeds and shoo aphids before they cost a day of growth.
  for (const plot of state.plots) {
    if (plot.weed) pullWeed(state, plot, null);
    if (plot.pest) shooPest(state, plot, null);
  }
  // Plant: favour the season-bonus crop, then the fastest crop, in empty beds.
  const bonus = bonusCrop(state.day);
  const order = [...CROPS].sort((a, b) => {
    const aBonus = a.id === bonus.id ? 0 : 1;
    const bBonus = b.id === bonus.id ? 0 : 1;
    return aBonus - bBonus || a.days - b.days || a.cost - b.cost;
  });
  for (const plot of state.plots) {
    if (plot.crop >= 0) continue;
    for (const crop of order) {
      const index = CROPS.indexOf(crop);
      if (state.seeds[index] > 0) {
        plantSeed(state, plot, index, null);
        break;
      }
    }
  }
  // Buy more of the bonus crop's seed while coins allow, then water everything.
  const bonusIndex = CROPS.indexOf(bonus);
  while (state.coins >= bonus.cost && state.seeds[bonusIndex] < 6) {
    state.coins -= bonus.cost;
    state.seeds[bonusIndex] += 1;
  }
  for (const plot of state.plots) {
    if (plot.crop >= 0 && !plot.wet) waterPlot(state, plot, null);
  }
}

/** Play `days` days of autopilot gardening from a fresh state. */
function playDays(state, days) {
  state.started = true;
  for (let d = 0; d < days; d += 1) {
    if (state.over) break;
    autopilot(state);
    endDay(state, null);
    autopilot(state);
  }
}

/** Leave the garden looking tended for its portrait: one more day, then a pass
 * that plants and waters but does NOT harvest, so ripe crops stay on screen
 * with their gold rings, the can is full, and no toast is showing. */
function tendForPortrait(state) {
  if (!state.over) {
    autopilot(state);
    endDay(state, null);
  }
  autopilot(state, false);
  state.tank = 100;
  for (const plot of state.plots) {
    if (plot.crop >= 0) plot.wet = true;
  }
  state.message = '';
  state.messageTime = 0;
}

/**
 * Set the world to the named scene (start, play, late or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, state) {
  if (name === 'play') {
    playDays(state, PLAY_DAYS);
    tendForPortrait(state);
    return { screen: SCREEN_PLAY, best: state.earned };
  }
  if (name === 'late') {
    playDays(state, LATE_DAYS);
    tendForPortrait(state);
    return { screen: SCREEN_PLAY, best: state.earned };
  }
  if (name === 'end') {
    playDays(state, TOTAL_DAYS);
    tendForPortrait(state);
    return { screen: SCREEN_OVER, best: state.earned };
  }
  playDays(state, START_DAYS);
  tendForPortrait(state);
  return { screen: SCREEN_TITLE, best: 0 };
}
