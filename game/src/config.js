// Emberwood tuning: every number the world, the renderer and the screenshots share.
// One place to tune the pace of a day, the cost of building and the bite of a wolf.
export const STEP = 1 / 60;

export const WORLD = { width: 2560, height: 1600 };
export const VIEW = { width: 1280, height: 720 };

export const PLAYER = {
  radius: 14,
  speed: 175,
  maxHealth: 100,
  maxHunger: 100,
  swingRange: 86,
  swingCooldown: 0.38,
  hungerDrain: 0.55,
  starveDamage: 2.2,
  regenRate: 0.9,
  regenHungerAbove: 50,
};

export const DAY = {
  /** Seconds of daylight in one day. */
  dayLength: 90,
  /** Seconds of night in one day. */
  nightLength: 60,
  /** Day fraction at which dusk begins (0..1 of the day). */
  duskAt: 0.6,
};

// What a node yields, and how many swings it takes.
export const NODE = {
  treeHits: 3,
  treeYield: 3,
  rockHits: 3,
  rockYield: 2,
  bushYield: 3,
  bushRegrow: 30,
  respawn: 45,
};

export const COST = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, stone: 0 },
};

export const FIRE = { lightRadius: 230, wolfKeepOut: 215 };
export const SHELTER = { healRadius: 130, healRate: 1.6 };
export const BERRY_FOOD = 28;

export const WOLF = {
  speed: 132,
  biteDamage: 10,
  biteCooldown: 1.1,
  attackRange: 30,
  /** Wolves spawned at night: 2 on night one, one more each night, capped. */
  baseCount: 2,
  perNight: 1,
  maxCount: 6,
};

export const BEST_KEY = 'emberwood-best';
