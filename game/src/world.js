// The match: two fighters, a timer, best-of-three rounds, projectiles,
// particles, hitstop and the KO slow-mo. Deterministic given the inputs and the
// seeded RNG, so a scripted scene replays exactly.
import { GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, STEP, VIEW } from './config.js';
import { attackHitbox, applyHit, createFighter, hurtbox, resetFighter, updateFighter } from './fighter.js';
import { createRandom } from './random.js';

const INTRO_TIME = 1.6;
const ROUND_END_TIME = 2.4;
const MATCH_END_TIME = 3.2;

export function createWorld(seed, def1, def2, cpu) {
  const world = {
    seed, cpu: !!cpu,
    rng: createRandom(seed),
    fighters: [createFighter(def1, 0, 420), createFighter(def2, 1, 860)],
    timer: ROUND_TIME, round: 1,
    phase: 'intro', phaseT: 0,
    winner: null, roundWinner: null, timeUp: false,
    projectiles: [], particles: [], embers: [],
    shake: 0, hitstop: 0, slowmo: 0,
    events: [],
    banner: 'ROUND 1',
  };
  for (let i = 0; i < 26; i += 1) {
    world.embers.push({ x: world.rng() * VIEW.width, y: world.rng() * VIEW.height, s: 1 + world.rng() * 2.2, v: 12 + world.rng() * 26, drift: (world.rng() - 0.5) * 14, a: 0.25 + world.rng() * 0.5 });
  }
  return world;
}

function resetRound(world) {
  resetFighter(world.fighters[0], 420);
  resetFighter(world.fighters[1], 860);
  world.timer = ROUND_TIME;
  world.projectiles = [];
  world.phase = 'intro';
  world.phaseT = 0;
  world.roundWinner = null;
  world.timeUp = false;
  world.banner = `ROUND ${world.round}`;
  world.hitstop = 0; world.slowmo = 0; world.shake = 0;
}

function startRound(world) {
  world.phase = 'fight';
  world.phaseT = 0;
  world.banner = 'FIGHT!';
  world.events.push('bell');
  for (const f of world.fighters) { f.state = 'idle'; f.t = 0; }
}

function endRound(world, winner, timeUp) {
  world.phase = 'roundEnd';
  world.phaseT = 0;
  world.roundWinner = winner;
  world.timeUp = timeUp;
  world.slowmo = 1.1;
  world.shake = 10;
  if (winner) {
    winner.wins += 1;
    winner.state = 'win'; winner.t = 0; winner.move = null; winner.vx = 0;
    world.banner = timeUp ? 'TIME UP' : 'K.O.!';
    world.events.push('ko');
  } else {
    world.banner = 'DRAW';
  }
}

function endMatch(world) {
  world.phase = 'matchEnd';
  world.phaseT = 0;
  world.winner = world.fighters[0].wins > world.fighters[1].wins ? world.fighters[0] : world.fighters[1];
}

function spawnSparks(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const v = speed * (0.4 + world.rng() * 0.8);
    world.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.28 + world.rng() * 0.22, t: 0, color, size: 2 + world.rng() * 3 });
  }
}

function spawnProjectile(world, owner, move) {
  const y = GROUND_Y + move.top + move.h / 2;
  if (move.kind === 'wave') {
    world.projectiles.push({ kind: 'wave', owner, move, x: owner.x + owner.face * 60, y: GROUND_Y - 26, vx: owner.face * move.waveSpeed, w: 70, h: 52, life: 1.6 });
  } else {
    world.projectiles.push({ kind: 'fireball', owner, move, x: owner.x + owner.face * 52, y, vx: owner.face * move.ballSpeed, w: 46, h: 46, life: 2.2 });
  }
  world.events.push('fire');
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Resolve one attack hitbox against its target. */
function resolveHit(world, attacker, target, box) {
  const move = box.move;
  if (move.kind === 'spin') {
    // Multi-hit: one hit every hitEvery seconds of the active window.
    const sinceStart = attacker.moveT - move.startup;
    const hitIndex = Math.floor(sinceStart / move.hitEvery);
    if (hitIndex <= attacker.moveHitAt) return;
    attacker.moveHitAt = hitIndex;
    if (attacker.moveHits >= move.hits) return;
  } else if (attacker.moveHits > 0) {
    return;
  }
  const hb = hurtbox(target);
  if (!overlaps(box, hb)) return;
  attacker.moveHits += 1;
  const result = applyHit(target, move, attacker.x, world.events);
  attacker.meter = Math.min(100, attacker.meter + move.meter);
  target.meter = Math.min(100, target.meter + 4);
  const cx = (box.x + box.w / 2 + hb.x + hb.w / 2) / 2;
  const cy = Math.min(box.y + box.h / 2, hb.y + hb.h / 2);
  if (result === 'block') {
    spawnSparks(world, cx, cy, '#9fd8ff', 7, 260);
    world.shake = Math.max(world.shake, 2);
  } else {
    spawnSparks(world, cx, cy, '#ffd76a', 12, 420);
    world.hitstop = move.damage >= 10 ? 0.075 : 0.05;
    world.shake = Math.max(world.shake, move.damage >= 10 ? 6 : 3);
    if (result === 'ko') world.slowmo = 1.1;
  }
}

/** Simple CPU opponent: walk in, strike in range, guard sometimes, hop rarely. */
export function aiInput(world, me, foe, dt) {
  const rng = world.rng;
  const inp = { left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false, confirm: false };
  if (me.state === 'hit' || me.state === 'attack' || me.state === 'ko' || me.state === 'win') return inp;
  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const foeAttacking = foe.state === 'attack' && foe.moveT < (foe.move?.startup ?? 0) + 0.05;
  if (foeAttacking && dist < 200 && rng() < 0.45) {
    inp.block = true;
    return inp;
  }
  if (dist > 150) {
    inp[toward] = true;
    if (rng() < 0.004) inp.jump = true;
  } else {
    const roll = rng();
    if (roll < 0.42) inp.light = true;
    else if (roll < 0.62) inp.heavy = true;
    else if (roll < 0.72 && me.meter >= 50) inp.special = true;
    else if (roll < 0.8) inp.block = true;
    else if (roll < 0.88) inp[toward === 'right' ? 'left' : 'right'] = true;
  }
  return inp;
}

/** Advance the match one fixed step. `inputs` = { p1, p2 } input objects. */
export function stepWorld(world, inputs, dt) {
  world.events.length = 0;
  const [f1, f2] = world.fighters;

  // Ambient embers drift up forever.
  for (const e of world.embers) {
    e.y -= e.v * dt;
    e.x += e.drift * dt;
    if (e.y < -6) { e.y = VIEW.height + 4; e.x = world.rng() * VIEW.width; }
  }
  for (const p of world.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 900 * dt;
  }
  world.particles = world.particles.filter((p) => p.t < p.life);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);

  if (world.phase === 'intro') {
    world.phaseT += dt;
    if (world.phaseT >= INTRO_TIME) startRound(world);
    return;
  }
  if (world.phase === 'roundEnd') {
    world.phaseT += dt;
    if (world.slowmo > 0) world.slowmo -= dt;
    if (world.phaseT >= ROUND_END_TIME) {
      if (world.roundWinner && world.roundWinner.wins >= ROUNDS_TO_WIN) endMatch(world);
      else {
        world.round += 1;
        resetRound(world);
      }
    }
    return;
  }
  if (world.phase === 'matchEnd') {
    world.phaseT += dt;
    return;
  }

  // Fight phase.
  world.phaseT += dt;
  if (world.hitstop > 0) {
    world.hitstop -= dt;
    return; // frozen frames: the punch lands, the world holds its breath.
  }
  const scale = world.slowmo > 0 ? 0.35 : 1;
  if (world.slowmo > 0) world.slowmo -= dt;
  const sdt = dt * scale;

  world.timer -= sdt;
  if (world.timer <= 0) {
    world.timer = 0;
    const winner = f1.hp === f2.hp ? null : f1.hp > f2.hp ? f1 : f2;
    endRound(world, winner, true);
    return;
  }

  // Face each other, always.
  const dir = f2.x >= f1.x ? 1 : -1;
  if (f1.onGround && f1.state !== 'attack' && f1.state !== 'hit') f1.face = dir;
  if (f2.onGround && f2.state !== 'attack' && f2.state !== 'hit') f2.face = -dir;

  const ev1 = [];
  const ev2 = [];
  updateFighter(f1, inputs.p1, sdt, ev1);
  updateFighter(f2, inputs.p2, sdt, ev2);
  world.events.push(...ev1, ...ev2);

  // Spawn special projectiles the moment the move's active window opens.
  for (const f of [f1, f2]) {
    if (f.move && (f.move.kind === 'wave' || f.move.kind === 'fireball')
      && f.state === 'attack' && f.moveT >= f.move.startup && !f.moveSpawned) {
      f.moveSpawned = true;
      spawnProjectile(world, f, f.move);
    }
  }

  // Fighters cannot pass through each other.
  const minGap = 66;
  const gap = f2.x - f1.x;
  if (Math.abs(gap) < minGap && f1.state !== 'ko' && f2.state !== 'ko') {
    const push = (minGap - Math.abs(gap)) / 2;
    const s = gap >= 0 ? 1 : -1;
    f1.x -= push * s;
    f2.x += push * s;
    f1.x = Math.max(56, Math.min(VIEW.width - 56, f1.x));
    f2.x = Math.max(56, Math.min(VIEW.width - 56, f2.x));
  }

  // Attack hitboxes.
  for (const [attacker, target] of [[f1, f2], [f2, f1]]) {
    const box = attackHitbox(attacker);
    if (box) resolveHit(world, attacker, target, box);
  }

  // Projectiles travel, hit, and die off-stage.
  for (const p of world.projectiles) {
    p.x += p.vx * sdt;
    p.life -= sdt;
    const target = p.owner === f1 ? f2 : f1;
    const hb = hurtbox(target);
    const box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
    if (target.state !== 'ko' && overlaps(box, hb)) {
      const result = applyHit(target, p.move, p.owner.x, world.events);
      spawnSparks(world, p.x, p.y, p.kind === 'fireball' ? '#ffb347' : '#9fd8ff', 10, 380);
      world.hitstop = 0.06;
      world.shake = Math.max(world.shake, 4);
      p.life = 0;
      if (result === 'ko') world.slowmo = 1.1;
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.life > 0 && p.x > -80 && p.x < VIEW.width + 80);

  // KO check (a hit may have landed this step).
  if (f1.hp <= 0 || f2.hp <= 0) {
    const winner = f1.hp <= 0 && f2.hp <= 0 ? null : f1.hp > 0 ? f1 : f2;
    if (world.phase === 'fight') endRound(world, winner, false);
  }
}

export { STEP };
