// Every tuning number, colour and name in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on screen size.
// The game is "Sunset Strikers": Ember Rovers (home, orange) against Harbour Blues (away,
// blue), a 5-a-side match on a neighbourhood pitch at golden hour.

export const FIELD = { width: 1280, height: 720 };

// The pitch sits inside the stands; the crowd fills the margin around it.
export const PITCH = { x: 90, y: 84, width: 1100, height: 552 };
export const GOAL = { width: 150, depth: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes of game clock, then the full-time whistle blows. */
export const MATCH_SECONDS = 120;

/** How long the goal banner and the crowd's cheer last before the next kick-off. */
export const CELEBRATION_SECONDS = 3;

export const PLAYER = {
  radius: 15,
  accel: 1500,
  maxSpeed: 235,
  sprintSpeed: 315,
  friction: 0.86,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 13,
  kickCooldown: 0.35,
};

export const BALL = {
  radius: 10,
  friction: 0.98,
  stopSpeed: 12,
  dribbleGap: 22,
  shootPower: 780,
  shootPowerMax: 1050,
  passPower: 520,
  looseKick: 320,
};

/** How close the ball must be to count as "at a player's feet". */
export const CONTROL_RADIUS = 30;

export const TEAMS = [
  { name: 'Ember Rovers', short: 'EMB', color: '#ff7a1a', dark: '#c24e00', kit: '#ff8c2e', trim: '#fff3e0', keeper: '#ffd23f' },
  { name: 'Harbour Blues', short: 'HAR', color: '#2f6df6', dark: '#1748b5', kit: '#3b7bff', trim: '#e8f0ff', keeper: '#37d67a' },
];

/** Formation spots (fractions of the pitch), from each team's own goal outwards. */
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.3, y: 0.26 },
  { role: 'DF', x: 0.3, y: 0.74 },
  { role: 'FW', x: 0.62, y: 0.3 },
  { role: 'FW', x: 0.62, y: 0.7 },
];

export const PALETTE = {
  backdrop: '#1c130b',
  stand: '#241a10',
  standEdge: '#3a2a18',
  grassA: '#3f9e4d',
  grassB: '#379147',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.85)',
  post: '#f5f5f5',
  ball: '#f8f8f8',
  ballMark: '#22242a',
  shadow: 'rgba(0,0,0,0.28)',
  text: '#fff8ec',
  muted: '#d8c9a8',
  panel: 'rgba(24,16,8,0.92)',
  panelEdge: '#ffb347',
  gold: '#ffc93c',
  hud: 'rgba(20,14,6,0.88)',
  stamina: '#7ee081',
  staminaEmpty: 'rgba(255,255,255,0.25)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest win) is kept between visits, this browser only. */
export const BEST_KEY = 'sunset-strikers.best';
