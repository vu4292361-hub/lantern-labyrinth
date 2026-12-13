// LANTERN LABYRINTH — tuning constants: levels, scoring, palette, layout.
// One job: numbers and names every other module reads. No logic lives here.

export const TITLE = 'LANTERN LABYRINTH';
export const TAGLINE = 'Chart the dark. Steal the keys. Outrun the wardens.';

// Canvas is a fixed 1280x720 stage; CSS scales it to the window.
export const VIEW = { width: 1280, height: 720 };
export const MAZE_BOX = { x: 24, y: 92, w: 884, h: 604 };   // main maze viewport
export const SIDE_BOX = { x: 928, y: 92, w: 328, h: 604 };  // map + legend panel
export const MAP_BOX = { x: 948, y: 166, w: 288, h: 284 };  // minimap inside panel

// Three depths. Each is bigger, needs more keys, and fields more wardens,
// so a route that worked above stops working below.
export const LEVELS = [
  { name: 'The Sunken Entry', cols: 17, rows: 13, keys: 1, gems: 8,  traps: 3,  wardens: 1, braid: 0.10, par: 75 },
  { name: 'The Flooded Galleries', cols: 23, rows: 17, keys: 2, gems: 12, traps: 6,  wardens: 2, braid: 0.14, par: 130 },
  { name: 'The Warden Deep', cols: 29, rows: 21, keys: 3, gems: 16, traps: 10, wardens: 3, braid: 0.18, par: 200 },
];

// Scoring: gems pay, time and steps tax, hazards fine you in seconds.
export const SCORE = {
  gem: 150,
  key: 250,
  levelClear: 1000,
  parBonusPerSecond: 10,
  perMove: 2,
  perSecond: 5,
};
export const PENALTY = { trapSeconds: 3, wardenSeconds: 5, bumpSeconds: 0 };
export const STEP_MS = 130;        // one cell of travel, snappy but readable
export const WARDEN_MS = 420;      // wardens step slower than you can
export const LANTERN_RADIUS = 1.9; // cells your lantern reveals around you

export const PALETTE = {
  ink: '#0b1026',
  panel: '#141b3d',
  panelEdge: '#2e3a75',
  floor: '#232c57',
  floorAlt: '#273163',
  exploredFloor: '#2c376e',
  wall: '#4a5aa8',
  wallTop: '#6d80cc',
  fog: '#070a1c',
  fogEdge: '#101736',
  player: '#ffd94d',
  playerEdge: '#8a5a00',
  exit: '#3dff8e',
  exitLocked: '#ff5d73',
  key: '#ffb52e',
  gem: '#4de3ff',
  trap: '#ff7a45',
  warden: '#ff4dd2',
  text: '#eef1ff',
  muted: '#9aa7dd',
  good: '#3dff8e',
  bad: '#ff5d73',
};
