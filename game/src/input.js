// Keyboard and pointer input. The mouse steers the watering can; a click acts on
// whatever is under it (a plot, a seed card, the well, a button). Keys 1-5 pick a seed,
// W picks the can, Space ends the day, P pauses. One-shot presses are queued as bit
// flags and taken once by the loop, so a press between frames is never lost.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SEED_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 };

export function createInput(canvas) {
  let actions = 0;
  let mouseX = 640;
  let mouseY = 360;
  let mouseDown = false;
  let clicked = null; // {x, y} of the last pointerdown, consumed by the loop
  let seedKey = -1;
  let canKey = false;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyW') {
      canKey = true;
    } else if (event.code in SEED_KEYS) {
      seedKey = SEED_KEYS[event.code];
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('blur', () => { mouseDown = false; });

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouseX = p.x;
    mouseY = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouseX = p.x;
    mouseY = p.y;
    mouseDown = true;
    clicked = p;
  });
  canvas.addEventListener('pointerup', () => { mouseDown = false; });

  return {
    mouse() { return { x: mouseX, y: mouseY, down: mouseDown }; },
    /** The last click since the previous call, or null. */
    takeClick() {
      const c = clicked;
      clicked = null;
      return c;
    },
    takeSeedKey() {
      const k = seedKey;
      seedKey = -1;
      return k;
    },
    takeCanKey() {
      const c = canKey;
      canKey = false;
      return c;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
  };
}
