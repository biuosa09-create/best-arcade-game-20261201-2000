// Emberkeep — every tuning number and colour in one place. The arena is a fixed 1280x720
// logical field; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const LANTERN = { x: 640, y: 360, radius: 46 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The ember ring: shatters inside it pay double, because the shades are thickest there. */
export const EMBER_RING = 190;

export const PLAYER = {
  radius: 14,
  accel: 2600,
  maxSpeed: 340,
  friction: 5.2,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 0.9,
  invulnerable: 2.0,
  magnetRadius: 130,
};

export const LIVES = 3;
export const LIGHT_MAX = 100;
/** Light the lantern loses per second, plus a little more each wave. */
export const LIGHT_DRAIN = 0.9;
export const LIGHT_DRAIN_PER_WAVE = 0.12;
/** Light a shade steals when it reaches the lantern. */
export const LIGHT_STOLEN = 12;
/** Light restored when the lantern hits zero and costs a life. */
export const LIGHT_REFILL = 55;

export const SHADE = {
  drifter: { radius: 20, speed: 72, score: 50, hp: 1 },
  darter: { radius: 16, speed: 52, score: 75, hp: 1, lungeSpeed: 330, lungeWait: 1.1 },
  splitter: { radius: 24, speed: 52, score: 60, hp: 1 },
  mini: { radius: 11, speed: 118, score: 40, hp: 1 },
};

/** Shades a wave must spawn, before the wave-clear bonus pays out. */
export const WAVE = {
  baseQuota: 10,
  perWave: 5,
  spawnInterval: 0.8,
  intervalScale: 0.9,
  minInterval: 0.3,
  speedPerWave: 6,
  maxSpeed: 210,
  clearBonus: 200,
  clearBonusPerWave: 50,
};

export const MOTE = {
  radius: 7,
  score: 25,
  depositScore: 100,
  lightPerDeposit: 6,
  drift: 26,
  life: 14,
};

/** A shatter chain of 5 raises the multiplier by one, up to x5. */
export const CHAIN_STEP = 5;
export const CHAIN_MAX = 5;
/** Seconds without a shatter before the chain cools off. */
export const CHAIN_WINDOW = 4;

export const POOL_SHADES = 96;
export const POOL_MOTES = 48;
export const POOL_PARTICLES = 240;

export const PALETTE = {
  backdrop: '#07060f',
  arenaEdge: '#14122b',
  lanternCore: '#ffd76a',
  lanternGlow: '#ff9d2e',
  emberRing: 'rgba(255, 157, 46, 0.28)',
  player: '#ffe9a3',
  playerTrail: '#ffb347',
  shadeBody: '#241d3d',
  shadeEdge: '#8f7bff',
  shadeEye: '#ff5d7a',
  darterEdge: '#ff5d7a',
  splitterEdge: '#b678ff',
  miniEdge: '#7ad7ff',
  mote: '#7dffb0',
  moteGlow: '#2eff8f',
  panel: 'rgba(16, 14, 34, 0.92)',
  panelEdge: '#ff9d2e',
  text: '#f4ead2',
  muted: '#9a8fc0',
  danger: '#ff5d7a',
  lightBar: '#ffd76a',
  lightBarEmpty: '#3a2f1a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberkeep.best';
