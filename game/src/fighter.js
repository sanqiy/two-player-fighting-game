// One fighter: physics, state machine and move timing. The world owns
// collisions and rounds; this file owns how a fighter moves and what a move is.
import { GRAVITY, GROUND_Y, VIEW } from './config.js';

export const FIGHTER_W = 64;
export const FIGHTER_H = 150;
export const CROUCH_H = 112;

export function createFighter(def, side, x) {
  return {
    def, name: def.name, side,
    x, y: GROUND_Y, vx: 0, vy: 0,
    face: side === 0 ? 1 : -1,
    hp: def.hp, maxHp: def.hp, meter: 0,
    wins: 0,
    state: 'intro', t: 0,
    move: null, moveT: 0, moveHits: 0, moveHitAt: -1, moveSpawned: false,
    blocking: false, onGround: true,
    stun: 0, flash: 0, walkPhase: 0,
  };
}

export function resetFighter(f, x) {
  f.x = x; f.y = GROUND_Y; f.vx = 0; f.vy = 0;
  f.hp = f.maxHp; f.meter = 0;
  f.state = 'intro'; f.t = 0;
  f.move = null; f.moveT = 0; f.moveHits = 0; f.moveHitAt = -1; f.moveSpawned = false;
  f.blocking = false; f.onGround = true; f.stun = 0; f.flash = 0;
}

export function hurtbox(f) {
  const h = f.state === 'block' || f.state === 'ko' ? CROUCH_H : FIGHTER_H;
  const y = f.state === 'ko' ? GROUND_Y - 46 : GROUND_Y - h;
  return { x: f.x - FIGHTER_W / 2, y, w: FIGHTER_W, h: f.state === 'ko' ? 46 : h };
}

/** The attack hitbox while the current move is in its active window, else null. */
export function attackHitbox(f) {
  if (!f.move || f.state !== 'attack') return null;
  const m = f.move;
  const inActive = f.moveT >= m.startup && f.moveT < m.startup + m.active;
  if (!inActive) return null;
  const front = f.x + f.face * m.dx;
  const x0 = f.face === 1 ? front : front - m.w;
  return { x: x0, y: GROUND_Y + m.top, w: m.w, h: m.h, move: m, owner: f };
}

function startMove(f, m) {
  f.move = m; f.moveT = 0; f.moveHits = 0; f.moveHitAt = -1; f.moveSpawned = false;
  f.state = 'attack'; f.t = 0; f.vx = 0;
}

/** Advance one fighter one step. `inp` is this fighter's input; `events` collects sound cues. */
export function updateFighter(f, inp, dt, events) {
  f.t += dt;
  if (f.flash > 0) f.flash -= dt;

  if (f.state === 'ko') {
    // Fallen fighters slide a little, then stay down.
    f.vx *= 0.86;
    f.x += f.vx * dt;
    return;
  }
  if (f.state === 'win' || f.state === 'intro') {
    f.vx = 0;
    return;
  }

  if (f.state === 'hit') {
    f.stun -= dt;
    f.x += f.vx * dt;
    f.vx *= 0.82;
    if (f.stun <= 0) { f.state = 'idle'; f.t = 0; f.vx = 0; }
  } else if (f.state === 'attack' && f.move) {
    const m = f.move;
    f.moveT += dt;
    if (m.kind === 'dash' && f.moveT >= m.startup && f.moveT < m.startup + m.active) {
      f.vx = f.face * m.dashSpeed;
    } else if (m.kind === 'dash') {
      f.vx *= 0.7; // the dash slides out as the slash recovers
    } else {
      f.vx = 0;
    }
    f.x += f.vx * dt;
    if (f.moveT >= m.startup + m.active + m.recovery) {
      f.move = null; f.state = 'idle'; f.t = 0; f.vx = 0;
    }
  } else {
    // Idle / walk / block / jump: read the controls.
    const wantLeft = inp.left && !inp.right;
    const wantRight = inp.right && !inp.left;
    const dir = wantLeft ? -1 : wantRight ? 1 : 0;
    if (f.onGround) {
      if (inp.block) {
        f.state = 'block'; f.blocking = true; f.vx = 0;
      } else {
        f.blocking = false;
        if (dir !== 0) {
          f.state = 'walk';
          f.vx = dir * f.def.speed;
          f.walkPhase += dt * 11;
        } else {
          f.state = 'idle'; f.vx = 0;
        }
        if (inp.jump) {
          f.vy = -f.def.jumpV; f.onGround = false; f.state = 'jump';
          events.push('jump');
        }
      }
      if (f.state === 'idle' || f.state === 'walk') {
        if (inp.special && f.meter >= f.def.special.cost) {
          f.meter -= f.def.special.cost;
          startMove(f, f.def.special);
          events.push('special');
        } else if (inp.heavy) {
          startMove(f, f.def.heavy);
        } else if (inp.light) {
          startMove(f, f.def.jab);
        }
      }
    } else {
      // Airborne: steer a little, no new attacks from the air (keeps the read simple).
      f.state = 'jump';
      f.vx = dir * f.def.speed * 0.7;
    }
    f.x += f.vx * dt;
  }

  // Gravity and the floor.
  if (!f.onGround || f.state === 'jump' || f.vy !== 0) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y; f.vy = 0; f.onGround = true;
      if (f.state === 'jump') { f.state = 'idle'; f.t = 0; }
    } else {
      f.onGround = false;
    }
  }

  // Stay on the stage.
  f.x = Math.max(56, Math.min(VIEW.width - 56, f.x));
}

/** Apply a hit to this fighter. Returns 'hit' | 'block' | 'ko'. */
export function applyHit(f, move, fromX, events) {
  // A block only works against an attack coming from the front.
  const blocking = f.state === 'block' && f.onGround
    && ((fromX > f.x && f.face === 1) || (fromX < f.x && f.face === -1));
  if (blocking) {
    const chip = Math.max(1, Math.floor(move.damage / 5));
    f.hp = Math.max(1, f.hp - chip);
    f.state = 'block';
    f.stun = move.blockstun;
    f.vx = (f.x < fromX ? -1 : 1) * move.knock * 0.35;
    f.flash = 0.08;
    events.push('block');
    return 'block';
  }
  f.hp = Math.max(0, f.hp - move.damage);
  f.flash = 0.12;
  f.vx = (f.x < fromX ? -1 : 1) * move.knock;
  if (f.hp <= 0) {
    f.state = 'ko'; f.t = 0; f.move = null;
    f.vy = -260; f.onGround = false;
    events.push('ko');
    return 'ko';
  }
  f.state = 'hit'; f.t = 0; f.stun = move.hitstun; f.move = null;
  events.push('hit');
  return 'hit';
}
