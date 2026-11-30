// Emberfall Vale — tuning constants. One place holds every number the
// designers argue about, so balance changes never touch the simulation.
export const STEP = 1 / 60;
export const WORLD = { width: 2600, height: 1900 };
export const VIEW = { width: 1280, height: 720 };

// A full day lasts 75 seconds of play: 45 s of daylight, 30 s of night.
export const DAY_LENGTH = 75;
export const DAYLIGHT_FRACTION = 0.6;
export const DAYS_TO_WIN = 5;

export const PLAYER = {
  radius: 16,
  speed: 165,
  gatherRange: 78,
  gatherSeconds: 0.8,
  attackRange: 86,
  attackSeconds: 0.45,
  attackDamage: 50,
};

export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  hungerDrainPerSecond: 0.55,
  starveDamagePerSecond: 3,
  regenNearFirePerSecond: 1.6,
  regenFedPerSecond: 0.4,
  eatFoodHunger: 26,
  eatFoodHealth: 4,
  cookedMealHunger: 42,
  cookedMealHealth: 10,
};

export const WOLF = {
  radius: 15,
  speed: 118,
  health: 100,
  biteDamage: 8,
  biteCooldown: 1.0,
  // Wolves will not step inside a campfire's glow; they circle its edge.
  fireKeepOut: 190,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3 },
  torch: { wood: 2 },
  spear: { wood: 3, stone: 2 },
  meal: { food: 2 },
};

export const YIELD = { wood: 2, stone: 2, food: 2, meat: 2 };
export const COUNT = { trees: 64, rocks: 34, bushes: 28, flowers: 90, grass: 260 };
export const CAMPFIRE = { lightRadius: 210, buildRadius: 120 };
export const TORCH_LIGHT_RADIUS = 150;
export const BEST_KEY = 'emberfall-vale-best';
