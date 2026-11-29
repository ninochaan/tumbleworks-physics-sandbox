// Tumbleworks — configuration and shared constants.
// One place for the numbers every other module reads: the world size, the physics feel,
// the toolbar, the levels and the look. Nothing here touches the DOM.

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 660;

// Verlet step: fixed 60 Hz, two substeps, six constraint passes each.
export const STEP_DT = 1 / 60;
export const SUBSTEPS = 2;
export const SOLVE_PASSES = 6;
export const GRAVITY = 1500;
export const AIR_DRAG = 0.998;

// How far a constraint may stretch past its rest length before it snaps.
// Wood gives way early (that is the fun of it); steel holds almost anything.
export const BREAK_STRAIN = {
  wood: 0.1,
  woodDiagonal: 0.14,
  steel: 0.45,
  steelDiagonal: 0.5,
  crate: 0.35,
  rope: 0.32,
  axle: 10, // never breaks
  mouse: 10, // never breaks
};

export const BEAM_THICKNESS = 16;
export const MAX_BEAM_LENGTH = 320;
export const MIN_BEAM_LENGTH = 40;
export const CRATE_SIZE = 46;
export const BALL_RADIUS = 20;
export const WHEEL_RADIUS = 16;

// Toolbar tools, in the order the toolbar draws them. Keys are the keyboard shortcut.
export const TOOLS = [
  { id: 'hand', label: 'Grab', key: '1' },
  { id: 'wood', label: 'Wood beam', key: '2' },
  { id: 'steel', label: 'Steel beam', key: '3' },
  { id: 'crate', label: 'Crate', key: '4' },
  { id: 'ball', label: 'Ball', key: '5' },
  { id: 'wheel', label: 'Wheel', key: '6' },
  { id: 'rope', label: 'Rope', key: '7' },
  { id: 'bomb', label: 'Bomb', key: '8' },
  { id: 'pin', label: 'Pin', key: '9' },
  { id: 'erase', label: 'Erase', key: '0' },
];

// The four levels, in tab order. Each id is also a ?shot= name.
export const LEVELS = [
  { id: 'tower', name: 'Tower Topple', short: 'Tower' },
  { id: 'bridge', name: 'Bridge Run', short: 'Bridge' },
  { id: 'basket', name: 'Basket Shot', short: 'Basket' },
  { id: 'free', name: 'Free Build', short: 'Free' },
];

// Palette: a dusk workshop — warm wood and steel against a deep blue evening.
export const COLORS = {
  skyTop: '#1c2b45',
  skyMid: '#3a4f6d',
  skyLow: '#c98a52',
  hillFar: '#2c3d57',
  hillNear: '#24344c',
  ground: '#6b4a2b',
  groundTop: '#8a6a42',
  grass: '#5d7a3a',
  wood: '#b07a3e',
  woodDark: '#7d5527',
  woodLight: '#d29a5b',
  steel: '#8b98ab',
  steelDark: '#5d6a7d',
  steelLight: '#c3cedd',
  crate: '#c98f4e',
  crateDark: '#8a5f30',
  ball: '#e05252',
  ballDark: '#a83232',
  wheel: '#2e3138',
  wheelHub: '#d8c49a',
  rope: '#d8c49a',
  bomb: '#22242a',
  text: '#f2ead8',
  textDim: '#b9b09a',
  panel: 'rgba(16, 22, 34, 0.88)',
  panelBorder: 'rgba(242, 234, 216, 0.25)',
  accent: '#f2b04e',
  star: '#ffd34d',
  starEmpty: 'rgba(242, 234, 216, 0.25)',
  flag: '#e05252',
  goal: '#7fd08a',
};

/** Deterministic RNG (mulberry32) so staged screenshots look the same every run. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
