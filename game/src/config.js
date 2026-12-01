// Emberfall Vale — tuning constants. One clear job: every number the game
// balances on lives here, so the world, the renderer and the screenshot
// stager all agree with each other.

// Logical canvas size; the page scales it to fit the window.
export const VIEW_W = 960;
export const VIEW_H = 600;

// World size, in the same units.
export const WORLD_W = 2400;
export const WORLD_H = 1800;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 16;
export const GATHER_RANGE = 95;
export const ATTACK_RANGE = 115;
export const CLICK_SLOP = 60;

export const EAT_RAW = 25;
export const EAT_MEAL = 55;

// Crafting recipes: what each item costs.
export const COSTS = {
  campfire: { wood: 5, stone: 3, food: 0 },
  torch: { wood: 2, stone: 0, food: 0 },
  spear: { wood: 3, stone: 2, food: 0 },
  meal: { wood: 0, stone: 0, food: 2 },
};

// Five days, each with a daylight phase and a night phase (seconds).
export const DAY_LENGTH = 45;
export const NIGHT_LENGTH = 35;
export const TOTAL_DAYS = 5;

// Hunger and health, per second.
export const HUNGER_DRAIN = 0.55;
export const RAIN_HUNGER_MULT = 1.6;
export const STARVE_DRAIN = 2.0;
export const REGEN_RATE = 0.6;

// Wolves.
export const WOLF_BITE = 6;
export const WOLF_BITE_COOLDOWN = 2.0;
export const WOLF_HP = 3;
export const WOLF_SPEED = 165;

// A lit campfire keeps wolves outside this radius; lights at night.
export const CAMPFIRE_RADIUS = 185;
export const CAMPFIRE_LIGHT = 230;
export const TORCH_LIGHT = 150;
export const PLAYER_LIGHT = 110;

// Gathering.
export const NODE_REGROW = 25;
export const GATHER_YIELD_MIN = 1;
export const GATHER_YIELD_MAX = 3;

// Scoring.
export const SCORE_GATHER = 2;
export const SCORE_WOLF = 30;
export const SCORE_DAY = 50;
export const SCORE_CRAFT = { campfire: 25, torch: 15, spear: 20, meal: 10 };
