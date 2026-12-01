// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over. A click on a plot does the useful
// thing there — pull a weed, shoo an aphid, harvest a ripe crop, plant the selected
// seed, or water the bed.
//
// ?seed=N fixes the garden's random stream. ?shot=start|play|late|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createState, isRipe, plotAt } from './state.js';
import { buySeed, endDay, harvestPlot, plantSeed, pullWeed, refillTank, shooPest, step, waterPlot } from './sim.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, canCardRect, createRenderer,
  endDayRect, hit, seedCardRect, soundRect, wellRect,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createState(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, scene.best, { x: 640, y: 300, down: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let soundOn = true;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createState(createRandom(Math.floor(Math.random() * 4294967296)));
    Object.assign(state, fresh);
    state.started = true;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, harvest ripe crops.');
  }

  function finishGame() {
    screen = SCREEN_OVER;
    if (state.earned > best) {
      best = state.earned;
      saveBest(best);
    }
    announce(`Harvest year complete. Score ${state.earned} coins. Best ${best}.`);
  }

  function handleClick(click) {
    if (!click) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      return;
    }
    // Top bar buttons.
    if (hit(endDayRect(), click.x, click.y)) {
      const events = endDay(state, soundOn ? audio : null);
      if (events & 2) finishGame();
      return;
    }
    if (hit(soundRect(), click.x, click.y)) {
      soundOn = audio.toggle();
      return;
    }
    // Seed shop: a click buys one seed and picks it.
    for (let i = 0; i < 5; i += 1) {
      if (hit(seedCardRect(i), click.x, click.y)) {
        if (buySeed(state, i, soundOn ? audio : null)) {
          state.tool = 'seed';
          state.selected = i;
        }
        return;
      }
    }
    if (hit(canCardRect(), click.x, click.y)) {
      state.tool = 'can';
      state.selected = -1;
      return;
    }
    if (hit(wellRect(), click.x, click.y)) {
      refillTank(state, soundOn ? audio : null);
      return;
    }
    // A plot: weed, aphid, harvest, plant or water — whichever it needs.
    const plot = plotAt(state, click.x, click.y);
    if (!plot) return;
    const snd = soundOn ? audio : null;
    if (plot.weed) { pullWeed(state, plot, snd); return; }
    if (plot.pest) { shooPest(state, plot, snd); return; }
    if (plot.crop >= 0 && isRipe(plot)) { harvestPlot(state, plot, snd); return; }
    if (state.tool === 'seed' && state.selected >= 0) {
      plantSeed(state, plot, state.selected, snd);
      return;
    }
    waterPlot(state, plot, snd);
  }

  function handleKeys() {
    const seedKey = input.takeSeedKey();
    if (seedKey >= 0 && screen === SCREEN_PLAY) {
      state.tool = 'seed';
      state.selected = seedKey;
    }
    if (input.takeCanKey() && screen === SCREEN_PLAY) {
      state.tool = 'can';
      state.selected = -1;
    }
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) {
        const events = endDay(state, soundOn ? audio : null);
        if (events & 2) finishGame();
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleKeys();
    handleClick(input.takeClick());
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const events = step(state, STEP, soundOn ? audio : null);
        accumulator -= STEP;
        if (events & 2) { finishGame(); break; }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, best, input.mouse());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunny Plot. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
