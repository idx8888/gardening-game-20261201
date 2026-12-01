// Sunny Plot — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const DAY_SECONDS = 24;
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length; // 28 days, one year

// The garden: 6 columns x 3 rows of plots.
export const GARDEN = { x: 176, y: 96, cols: 6, rows: 3, plotW: 140, plotH: 172, gapX: 16, gapY: 18 };

// Crops. days: in-game days of watered growth to ripen. Each season features one crop
// that sells for double — the choice between planting now and waiting for the season
// that rewards it is the game's central decision.
export const CROPS = [
  { id: 'lettuce', name: 'Lettuce', key: '1', cost: 2, sell: 5, days: 1, colour: '#7ed957', leaf: '#4da53a', fruit: '#a8e063' },
  { id: 'carrot', name: 'Carrot', key: '2', cost: 3, sell: 8, days: 2, colour: '#ff8c42', leaf: '#3f9e4d', fruit: '#ff8c42' },
  { id: 'sunflower', name: 'Sunflower', key: '3', cost: 4, sell: 10, days: 2, colour: '#ffd23f', leaf: '#3f9e4d', fruit: '#8a5a2b' },
  { id: 'tomato', name: 'Tomato', key: '4', cost: 5, sell: 14, days: 3, colour: '#e63946', leaf: '#2f7d32', fruit: '#e63946' },
  { id: 'pumpkin', name: 'Pumpkin', key: '5', cost: 8, sell: 26, days: 5, colour: '#f4842b', leaf: '#2f7d32', fruit: '#f4842b' },
];
// Season bonus crop index into CROPS: Winter lettuce is cold-hardy, spring carrots,
// summer tomatoes, autumn pumpkins.
export const SEASON_BONUS = [1, 3, 4, 0];

export const START_COINS = 40;
export const START_SEEDS = 3;
export const TANK_MAX = 100;
export const WATER_PER_PLOT = 12;
export const WEED_CHANCE_PER_DAY = 0.22;
export const PEST_CHANCE_PER_DAY = 0.16;
export const RAIN_CHANCE_PER_DAY = 0.2;

export const PALETTE = {
  sky: '#bfe8ff',
  grass: '#8fce6e',
  grassDark: '#79bd5c',
  panel: '#fff8e7',
  panelEdge: '#d9c48f',
  soilDry: '#b98a56',
  soilWet: '#7a5230',
  soilEdge: '#6b4a2f',
  text: '#3a2a18',
  muted: '#7a6a52',
  gold: '#f2c94c',
  water: '#4fc3f7',
  red: '#e5534b',
  green: '#3f9e4d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'sunny-plot.best';
