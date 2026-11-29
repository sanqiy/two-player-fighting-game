// Ember Clash — constants, fighter roster and controls. Every number here is a
// design decision, not a copy: four original fighters with different speed, reach
// and specials, on one shared keyboard.
export const STEP = 1 / 60;
export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 600;
export const GRAVITY = 2600;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const SPECIAL_COST = 50;
export const BEST_KEY = 'ember-clash-wins';

/** Frames at 60 fps, so a move reads like a fighting-game frame table. */
const F = (frames) => frames / 60;

// A move: startup (no hitbox yet), active (hitbox out), recovery (vulnerable).
// Hitbox: dx is the front offset from the fighter's centre, w its width, top its
// top edge measured up from the feet, h its height. knock is px/s of pushback.
function move(name, startup, active, recovery, damage, dx, w, top, h, knock, hitstun, blockstun, meter) {
  return { name, startup: F(startup), active: F(active), recovery: F(recovery), damage, dx, w, top, h, knock, hitstun: F(hitstun), blockstun: F(blockstun), meter };
}

export const FIGHTERS = [
  {
    id: 'kestrel', name: 'KESTREL', title: 'The Swift Talon',
    colors: { main: '#d8362a', dark: '#7d1a12', accent: '#ffc53d', skin: '#e8b98a', glow: '#ff7a5c' },
    hp: 100, speed: 340, jumpV: 980,
    jab: move('Talon Jab', 4, 3, 8, 5, 18, 82, -138, 62, 130, 10, 6, 7),
    heavy: move('Raptor Kick', 10, 4, 16, 10, 18, 108, -112, 58, 330, 16, 10, 10),
    special: { kind: 'dash', name: 'Sky Ripper', cost: SPECIAL_COST, startup: F(8), active: F(7), recovery: F(18), damage: 14, dx: 8, w: 96, top: -152, h: 92, knock: 430, hitstun: F(20), blockstun: F(12), meter: 10, dashSpeed: 920 },
    blurb: 'Fastest feet in the arena. Her dash slash crosses the stage.',
  },
  {
    id: 'gromm', name: 'GROMM', title: 'The Mountain',
    colors: { main: '#4a6b8a', dark: '#2c4257', accent: '#c9d4de', skin: '#d9a06b', glow: '#8fb8d8' },
    hp: 115, speed: 245, jumpV: 880,
    jab: move('Stone Fist', 6, 3, 10, 7, 18, 72, -140, 66, 150, 11, 7, 7),
    heavy: move('Avalanche Slam', 14, 4, 22, 14, 18, 98, -150, 90, 380, 18, 11, 11),
    special: { kind: 'wave', name: 'Quake Wave', cost: SPECIAL_COST, startup: F(16), active: F(2), recovery: F(24), damage: 16, dx: 30, w: 70, top: -52, h: 52, knock: 380, hitstun: F(18), blockstun: F(12), meter: 10, waveSpeed: 520 },
    blurb: 'Slow and heavy. His slam sends a shockwave along the floor.',
  },
  {
    id: 'vex', name: 'VEX', title: 'The Whisper',
    colors: { main: '#7b4fd0', dark: '#472a7d', accent: '#39d0c4', skin: '#f0c8a0', glow: '#b79cff' },
    hp: 100, speed: 325, jumpV: 1000,
    jab: move('Needle Palm', 4, 3, 7, 5, 18, 78, -136, 60, 120, 10, 6, 7),
    heavy: move('Crescent Kick', 9, 4, 14, 9, 18, 118, -118, 56, 300, 15, 9, 9),
    special: { kind: 'spin', name: 'Cyclone Dance', cost: SPECIAL_COST, startup: F(8), active: F(14), recovery: F(18), damage: 5, dx: -82, w: 164, top: -152, h: 142, knock: 200, hitstun: F(12), blockstun: F(8), meter: 6, hits: 3, hitEvery: F(4) },
    blurb: 'A blur of violet. Her spinning kick hits three times.',
  },
  {
    id: 'lumen', name: 'LUMEN', title: 'The Lantern',
    colors: { main: '#e8a13a', dark: '#8a5a12', accent: '#fff3c4', skin: '#eec39a', glow: '#ffd76a' },
    hp: 95, speed: 305, jumpV: 940,
    jab: move('Ember Flick', 5, 3, 9, 5, 18, 76, -138, 60, 120, 10, 6, 7),
    heavy: move('Lantern Swing', 11, 4, 16, 9, 18, 104, -146, 72, 300, 15, 10, 9),
    special: { kind: 'fireball', name: 'Foxfire', cost: SPECIAL_COST, startup: F(12), active: F(2), recovery: F(20), damage: 12, dx: 30, w: 46, top: -150, h: 46, knock: 260, hitstun: F(16), blockstun: F(10), meter: 10, ballSpeed: 430 },
    blurb: 'Keeps her distance. Her foxfire flies the whole stage.',
  },
];

export function fighterById(id) {
  return FIGHTERS.find((f) => f.id === id) ?? FIGHTERS[0];
}

// One keyboard, two players. P1 on the left hand, P2 on the arrows.
export const CONTROLS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH', confirm: 'KeyF' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'Comma', heavy: 'Period', special: 'Slash', confirm: 'Comma' },
};
export const GLOBAL_KEYS = ['Enter', 'Space', 'Escape', 'KeyM', 'KeyP'];
