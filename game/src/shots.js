// The screenshot scenes behind ?shot=fight|select|special|ko. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, steered
// by scripted drivers, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { aiInput, createWorld, stepWorld } from './world.js';

const EMPTY = () => ({ left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false, confirm: false });

/** Walk toward the foe until close, then strike; used by the staged scenes. */
function driver(world, me, foe, wantSpecial) {
  const inp = EMPTY();
  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  if (me.state === 'attack' || me.state === 'hit' || me.state === 'ko') return inp;
  if (dist > 150) {
    inp[toward] = true;
    return inp;
  }
  if (wantSpecial && me.meter >= 50) { inp.special = true; return inp; }
  inp.light = true;
  return inp;
}

function runSteps(world, seconds, driverFn, stopFn) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const inputs = driverFn(world, i);
    stepWorld(world, inputs, STEP);
    if (stopFn && stopFn(world)) break;
  }
}

/**
 * Stage the named scene. Returns { screen, world, sel } for the renderer.
 * `defs` is the fighter roster (config.FIGHTERS).
 */
export function stageShot(name, defs) {
  if (name === 'select') {
    return { screen: 'select', world: null, sel: { p1: 0, p2: 2, cpu: false, p1Picked: true, p2Picked: false } };
  }
  if (name === 'special') {
    const world = createWorld(11, defs[3], defs[2], false); // Lumen vs Vex
    world.fighters[0].meter = 100;
    world.fighters[1].meter = 100;
    let fired = false;
    for (let i = 0; i < Math.floor(14 / STEP) && !fired; i += 1) {
      const [f1, f2] = world.fighters;
      const inputs = {
        p1: world.phase === 'fight' ? driver(world, f1, f2, true) : EMPTY(),
        p2: world.phase === 'fight' ? driver(world, f2, f1, true) : EMPTY(),
      };
      stepWorld(world, inputs, STEP);
      const ball = world.projectiles.some((p) => p.kind === 'fireball');
      const spinning = f2.state === 'attack' && f2.move?.kind === 'spin';
      if (ball && spinning) fired = true;
    }
    return { screen: 'fight', world, sel: null };
  }
  if (name === 'ko') {
    const world = createWorld(3, defs[0], defs[3], false); // Kestrel vs Lumen
    world.fighters[1].hp = 12; // one good combo ends the round
    runSteps(world, 22, (w) => {
      const [f1, f2] = w.fighters;
      if (w.phase === 'roundEnd') return { p1: EMPTY(), p2: EMPTY() };
      return {
        p1: w.phase === 'fight' ? aiInput(w, f1, f2) : EMPTY(),
        p2: w.phase === 'fight' ? aiInput(w, f2, f1) : EMPTY(),
      };
    }, (w) => w.phase === 'roundEnd');
    return { screen: 'fight', world, sel: null };
  }
  // Default: 'fight' — Kestrel vs Gromm, both CPU-driven, mid-exchange.
  const world = createWorld(7, defs[0], defs[1], true);
  runSteps(world, 8.2, (w) => {
    const [f1, f2] = w.fighters;
    if (w.phase !== 'fight') return { p1: EMPTY(), p2: EMPTY() };
    return { p1: aiInput(w, f1, f2), p2: aiInput(w, f2, f1) };
  }, (w) => w.phase === 'roundEnd');
  return { screen: 'fight', world, sel: null };
}
