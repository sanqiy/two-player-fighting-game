// All drawing: the dusk rooftop stage, the four fighters drawn as original
// vector figures with a pose per state, the HUD, and the title/select screens.
// No images, no fonts from the network — only canvas shapes and system fonts.
import { FIGHTERS, GROUND_Y, VIEW } from './config.js';
import { FIGHTER_H } from './fighter.js';

const BUILDINGS_FAR = [
  [0, 300, 120, 260], [110, 240, 90, 320], [210, 330, 140, 230], [360, 260, 80, 300],
  [450, 310, 130, 250], [590, 230, 100, 330], [700, 320, 120, 240], [830, 250, 90, 310],
  [930, 320, 140, 240], [1080, 270, 100, 290], [1190, 330, 90, 230],
];
const BUILDINGS_NEAR = [
  [0, 380, 160, 220], [170, 420, 110, 180], [300, 390, 150, 210], [470, 430, 100, 170],
  [590, 380, 170, 220], [780, 420, 120, 180], [920, 390, 150, 210], [1090, 430, 190, 170],
];
const WINDOWS = [];
for (let i = 0; i < 90; i += 1) {
  WINDOWS.push({ x: (i * 137) % 1260 + 8, y: 300 + ((i * 89) % 220), lit: (i * 7) % 3 !== 0 });
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawBackground(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#241239');
  sky.addColorStop(0.55, '#6e2b52');
  sky.addColorStop(0.85, '#e8734a');
  sky.addColorStop(1, '#f2a65e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 2);

  // Low sun, half-sunk behind the skyline.
  const sun = ctx.createRadialGradient(960, 470, 8, 960, 470, 130);
  sun.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 150, 80, 0.55)');
  sun.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(800, 320, 320, 280);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(960, 470, 42, 0, Math.PI * 2);
  ctx.fill();

  // Skyline, far then near, with lit windows.
  ctx.fillStyle = '#3a2148';
  for (const [x, y, w, h] of BUILDINGS_FAR) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#2a1636';
  for (const [x, y, w, h] of BUILDINGS_NEAR) ctx.fillRect(x, y, w, h);
  for (const win of WINDOWS) {
    ctx.fillStyle = win.lit ? 'rgba(255, 205, 110, 0.75)' : 'rgba(20, 10, 30, 0.6)';
    ctx.fillRect(win.x, win.y, 7, 10);
  }

  // Rooftop floor and its front edge.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW.height);
  floor.addColorStop(0, '#4b3550');
  floor.addColorStop(1, '#241a2e');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = '#5d4364';
  ctx.fillRect(0, GROUND_Y, VIEW.width, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = 40; x < VIEW.width; x += 160) ctx.fillRect(x, GROUND_Y + 4, 2, VIEW.height - GROUND_Y - 4);

  // String lights sagging between two poles at the back of the roof.
  ctx.strokeStyle = 'rgba(20, 10, 25, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(90, 430);
  ctx.quadraticCurveTo(640, 500, 1190, 430);
  ctx.stroke();
  for (let i = 0; i <= 14; i += 1) {
    const t = i / 14;
    const x = 90 + (1190 - 90) * t;
    const y = 430 + Math.sin(t * Math.PI) * 62;
    const glow = 0.55 + 0.4 * Math.sin(time * 2 + i * 1.3);
    ctx.fillStyle = `rgba(255, 205, 110, ${glow})`;
    ctx.beginPath();
    ctx.arc(x, y + 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEmbers(ctx, embers) {
  for (const e of embers) {
    ctx.fillStyle = `rgba(255, 170, 90, ${e.a})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShadow(ctx, f) {
  const h = Math.max(0, GROUND_Y - f.y);
  const w = 46 * (1 - h / 500);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 10, Math.max(14, w), 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Pose: where the joints are, from the fighter's state. Returns a small pose object. */
function poseFor(f, time) {
  const p = { lean: 0, crouch: 0, armF: 0, armB: 0, legF: 0, legB: 0, bob: 0, spin: 0 };
  const idleBob = Math.sin(time * 3 + f.side * 2) * 3;
  switch (f.state) {
    case 'idle': p.bob = idleBob; p.armF = 0.5; p.armB = -0.4; p.legF = 0.14; p.legB = -0.14; break;
    case 'walk': {
      const s = Math.sin(f.walkPhase);
      p.legF = s * 0.55; p.legB = -s * 0.55; p.armF = -s * 0.4; p.armB = s * 0.4; p.bob = Math.abs(Math.cos(f.walkPhase)) * 2;
      break;
    }
    case 'jump': p.legF = 0.9; p.legB = 0.5; p.armF = -2.2; p.armB = -2.6; break;
    case 'block': p.crouch = 16; p.armF = -1.2; p.armB = -1.2; p.lean = -0.12; break;
    case 'hit': p.lean = -0.35; p.armF = -0.8; p.armB = 0.6; p.legF = 0.2; break;
    case 'attack': {
      const m = f.move;
      if (!m) break;
      const active = f.moveT >= m.startup && f.moveT < m.startup + m.active;
      const windup = f.moveT < m.startup ? f.moveT / m.startup : 1;
      if (m.kind === 'dash') {
        p.lean = 0.5; p.armF = active ? 1.6 : 0.4 + windup * 0.4; p.legF = 0.8; p.legB = -0.7;
      } else if (m.kind === 'spin') {
        p.spin = (f.moveT / (m.startup + m.active)) * Math.PI * 2.4;
        p.armF = 1.4; p.armB = -1.4; p.legF = 0.6; p.legB = -0.6;
      } else if (m.kind === 'wave') {
        p.lean = active ? 0.3 : -0.2 * windup; p.armF = active ? 1.2 : 0.4; p.armB = active ? 1.2 : -0.4; p.crouch = active ? 10 : 4;
      } else if (m.kind === 'fireball') {
        p.lean = active ? 0.25 : -0.15 * windup; p.armF = active ? 1.5 : 0.6; p.armB = active ? 1.5 : -0.6;
      } else if (m.name.includes('Kick') || m.name.includes('Slam') || m.name.includes('Swing')) {
        p.armF = -0.5; p.armB = 0.8; p.lean = 0.15;
        p.legF = active ? 1.5 : 0.3 + windup * 0.3; p.legB = -0.2;
      } else {
        p.armF = active ? 1.55 : 0.5 + windup * 0.5; p.armB = -0.5; p.lean = 0.12;
      }
      break;
    }
    case 'win': p.bob = -Math.abs(Math.sin(time * 5)) * 10; p.armF = -2.8; p.armB = 0.4; break;
    default: break;
  }
  return p;
}

function drawFighter(ctx, f, time, scale = 1) {
  const c = f.def.colors;
  const p = poseFor(f, time);
  const feetY = f.y + p.bob - p.crouch;
  const flash = f.flash > 0;

  ctx.save();
  ctx.translate(f.x, feetY);
  if (f.state === 'ko') {
    // Lying flat on the roof, face up.
    ctx.scale(scale, scale);
    ctx.translate(0, -18);
    ctx.rotate(f.face * 0.12);
    limb(ctx, -70, 0, 40, 0, 34, c.main);
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(58, -6, 15, 0, Math.PI * 2);
    ctx.fill();
    limb(ctx, -60, 0, -95, -14, 14, c.dark);
    limb(ctx, -60, 0, -92, 12, 14, c.dark);
    ctx.restore();
    return;
  }
  if (p.spin) {
    ctx.rotate(p.spin * 0.12 * f.face);
    ctx.globalAlpha = 0.85;
  }
  ctx.scale(f.face * scale, scale);

  // Legs: hip at -78, feet at 0.
  const hipY = -78 + p.crouch * 0.5;
  const legSwing = 26;
  limb(ctx, 0, hipY, Math.sin(p.legF) * legSwing, -2 - Math.max(0, Math.cos(p.legF)) * 0, 15, c.dark);
  limb(ctx, Math.sin(p.legF) * legSwing, -2, Math.sin(p.legF) * legSwing + 14, -2, 13, c.dark);
  limb(ctx, 0, hipY, Math.sin(p.legB) * legSwing, -2, 15, c.dark);
  limb(ctx, Math.sin(p.legB) * legSwing, -2, Math.sin(p.legB) * legSwing - 14, -2, 13, c.dark);

  // Torso: hip to shoulder, leaning with the pose.
  const shoulderY = -128 + p.crouch * 0.6;
  const shoulderX = p.lean * 26;
  limb(ctx, 0, hipY, shoulderX, shoulderY, 30, c.main);
  // Belt / sash.
  ctx.fillStyle = c.accent;
  ctx.fillRect(-14, hipY - 8, 28, 8);

  // Back arm, then head, then front arm (front arm reads over the body).
  const elbowF = { x: shoulderX + Math.sin(p.armF) * 30, y: shoulderY + 26 + Math.cos(p.armF) * 12 };
  const handF = { x: shoulderX + Math.sin(p.armF) * 52, y: shoulderY + 26 + Math.cos(p.armF) * 26 };
  const elbowB = { x: shoulderX + Math.sin(p.armB) * 28, y: shoulderY + 26 + Math.cos(p.armB) * 12 };
  const handB = { x: shoulderX + Math.sin(p.armB) * 48, y: shoulderY + 26 + Math.cos(p.armB) * 26 };
  limb(ctx, shoulderX - 4, shoulderY + 4, elbowB.x - 6, elbowB.y, 12, c.dark);
  limb(ctx, elbowB.x - 6, elbowB.y, handB.x - 6, handB.y, 11, c.dark);

  // Head with fighter-specific silhouette.
  const headX = shoulderX + p.lean * 10;
  const headY = shoulderY - 22;
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(headX, headY, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.main;
  if (f.def.id === 'kestrel') {
    // Swept crest.
    ctx.beginPath();
    ctx.moveTo(headX - 12, headY - 8);
    ctx.lineTo(headX + 26, headY - 26);
    ctx.lineTo(headX + 8, headY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.fillRect(headX - 14, headY - 12, 28, 5);
  } else if (f.def.id === 'gromm') {
    // Pauldrons and a flat iron helm.
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(shoulderX - 14, shoulderY + 2, 13, 0, Math.PI * 2);
    ctx.arc(shoulderX + 16, shoulderY + 2, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.dark;
    ctx.fillRect(headX - 15, headY - 16, 30, 9);
    ctx.fillStyle = c.skin;
    ctx.fillRect(headX + 2, headY + 6, 20, 10);
  } else if (f.def.id === 'vex') {
    // Flowing sash and a hair tail.
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(shoulderX - 10, shoulderY + 10);
    ctx.quadraticCurveTo(shoulderX - 44, shoulderY + 26 + Math.sin(time * 4) * 6, shoulderX - 58, shoulderY + 44);
    ctx.stroke();
    ctx.fillStyle = c.main;
    ctx.beginPath();
    ctx.moveTo(headX - 10, headY - 10);
    ctx.lineTo(headX - 30, headY - 34);
    ctx.lineTo(headX - 6, headY - 18);
    ctx.closePath();
    ctx.fill();
  } else {
    // Lumen's hood and robe.
    ctx.beginPath();
    ctx.arc(headX, headY - 2, 19, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(headX + 6, headY, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  limb(ctx, shoulderX + 4, shoulderY + 4, elbowF.x + 6, elbowF.y, 13, c.main);
  limb(ctx, elbowF.x + 6, elbowF.y, handF.x + 6, handF.y, 12, c.skin);
  // Fist glow on an active strike.
  if (f.state === 'attack' && f.move && f.moveT >= f.move.startup && f.moveT < f.move.startup + f.move.active) {
    ctx.fillStyle = c.glow;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(handF.x + 6, handF.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (flash) {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(headX, headY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Block shimmer in front of a guarding fighter.
  if (f.state === 'block') {
    ctx.strokeStyle = 'rgba(159, 216, 255, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(f.x + f.face * 42, f.y - 95, 34, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
  }
}

function drawProjectiles(ctx, projectiles) {
  for (const p of projectiles) {
    if (p.kind === 'fireball') {
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30);
      g.addColorStop(0, '#fff3c4');
      g.addColorStop(0.45, '#ffb347');
      g.addColorStop(1, 'rgba(232, 90, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#c9d4de';
      ctx.beginPath();
      ctx.moveTo(p.x - p.w / 2, p.y + p.h / 2);
      ctx.lineTo(p.x - p.w / 2 + 14, p.y - p.h / 2 - 8);
      ctx.lineTo(p.x + p.w / 2, p.y - p.h / 2 - 8);
      ctx.lineTo(p.x + p.w / 2, p.y + p.h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8fb8d8';
      ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2 - 14, p.w, 8);
    }
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, frac, color, flip, low) {
  ctx.fillStyle = 'rgba(10, 6, 16, 0.85)';
  ctx.fillRect(x - 3, y - 3, w + 6, 26);
  ctx.fillStyle = '#3a2b3f';
  ctx.fillRect(x, y, w, 20);
  const fw = Math.max(0, w * frac);
  ctx.fillStyle = low ? (Math.floor(performance.now() / 200) % 2 === 0 ? '#ff4d3d' : color) : color;
  if (flip) ctx.fillRect(x + w - fw, y, fw, 20);
  else ctx.fillRect(x, y, fw, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, w, 4);
}

function meterBar(ctx, x, y, w, frac, color, flip) {
  ctx.fillStyle = 'rgba(10, 6, 16, 0.85)';
  ctx.fillRect(x - 2, y - 2, w + 4, 10);
  ctx.fillStyle = '#241a2e';
  ctx.fillRect(x, y, w, 6);
  const fw = Math.max(0, w * frac);
  ctx.fillStyle = frac >= 0.5 ? color : '#8a7a90';
  if (flip) ctx.fillRect(x + w - fw, y, fw, 6);
  else ctx.fillRect(x, y, fw, 6);
}

function drawHUD(ctx, world) {
  const [f1, f2] = world.fighters;
  ctx.textBaseline = 'alphabetic';
  // Names.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(`P1 · ${f1.name}`, 40, 34);
  ctx.textAlign = 'right';
  ctx.fillText(`${f2.name} · P2`, VIEW.width - 40, 34);
  // Health bars.
  healthBar(ctx, 40, 44, 480, f1.hp / f1.maxHp, f1.def.colors.main, false, f1.hp <= 30);
  healthBar(ctx, VIEW.width - 520, 44, 480, f2.hp / f2.maxHp, f2.def.colors.main, true, f2.hp <= 30);
  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < f1.wins ? '#ffc53d' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(56 + i * 24, 84, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < f2.wins ? '#ffc53d' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(VIEW.width - 56 - i * 24, 84, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = 'rgba(10, 6, 16, 0.85)';
  ctx.beginPath();
  ctx.arc(VIEW.width / 2, 58, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffc53d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(world.timer)), VIEW.width / 2, 69);
  // Meter bars.
  meterBar(ctx, 40, 96, 300, f1.meter / 100, '#ffc53d', false);
  meterBar(ctx, VIEW.width - 340, 96, 300, f2.meter / 100, '#ffc53d', true);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'left';
  ctx.fillText('SPECIAL', 40, 118);
  ctx.textAlign = 'right';
  ctx.fillText('SPECIAL', VIEW.width - 40, 118);
  // Controls hint.
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.textAlign = 'left';
  ctx.fillText('P1  A/D move · W jump · S block · F light · G heavy · H special', 40, VIEW.height - 16);
  ctx.textAlign = 'right';
  ctx.fillText('P2  ←/→ move · ↑ jump · ↓ block · , light · . heavy · / special', VIEW.width - 40, VIEW.height - 16);
}

function banner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText(text, VIEW.width / 2, VIEW.height / 2 - 10);
  if (sub) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, VIEW.width / 2, VIEW.height / 2 + 40);
  }
  ctx.restore();
}

function drawTitle(ctx, time) {
  drawBackground(ctx, time);
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = 'rgba(255, 120, 40, 0.8)';
  ctx.shadowBlur = 34;
  const grad = ctx.createLinearGradient(0, 130, 0, 240);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.5, '#ffb347');
  grad.addColorStop(1, '#e84a2a');
  ctx.fillStyle = grad;
  ctx.font = '900 110px system-ui, sans-serif';
  ctx.fillText('EMBER CLASH', VIEW.width / 2, 220);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('A two-player fighting game — one keyboard, four fighters, best of three.', VIEW.width / 2, 272);
  // The four fighters, idling on the roof.
  for (let i = 0; i < FIGHTERS.length; i += 1) {
    const fake = { def: FIGHTERS[i], side: i, x: 320 + i * 215, y: GROUND_Y, face: i % 2 === 0 ? 1 : -1, state: 'idle', t: 0, move: null, moveT: 0, flash: 0, walkPhase: 0 };
    drawShadow(ctx, fake);
    drawFighter(ctx, fake, time, 1.15);
  }
  const blink = 0.55 + 0.45 * Math.sin(time * 3.2);
  ctx.fillStyle = `rgba(255, 255, 255, ${blink})`;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('ENTER — two players     ·     C — fight the CPU', VIEW.width / 2, 340);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('P1: A/D move · W jump · S block · F/G strikes · H special', VIEW.width / 2, 652);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · ,/. strikes · / special', VIEW.width / 2, 678);
  ctx.fillText('Original game made for make.fun — no borrowed characters, art or music.', VIEW.width / 2, 706);
}

function drawSelect(ctx, sel, time) {
  drawBackground(ctx, time);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('CHOOSE YOUR FIGHTER', VIEW.width / 2, 96);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(sel.cpu ? 'P1 picks with A/D + F — the CPU takes the other side' : 'P1 picks with A/D + F — P2 picks with ←/→ + ,', VIEW.width / 2, 128);
  const cardW = 270;
  const gap = 24;
  const total = cardW * 4 + gap * 3;
  const x0 = (VIEW.width - total) / 2;
  for (let i = 0; i < FIGHTERS.length; i += 1) {
    const def = FIGHTERS[i];
    const x = x0 + i * (cardW + gap);
    const y = 150;
    const h = 440;
    ctx.fillStyle = 'rgba(12, 8, 20, 0.82)';
    ctx.fillRect(x, y, cardW, h);
    ctx.strokeStyle = def.colors.main;
    ctx.lineWidth = sel.p1 === i ? 5 : 2;
    ctx.strokeRect(x, y, cardW, h);
    if (sel.p1 === i) {
      ctx.fillStyle = '#ff5a3c';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('▶ P1', x + 14, y + 32);
    }
    if (!sel.cpu && sel.p2 === i) {
      ctx.fillStyle = '#4da6ff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('P2 ◀', x + cardW - 14, y + 32);
    }
    const fake = { def, side: 0, x: x + cardW / 2, y: y + 250, face: 1, state: 'idle', t: 0, move: null, moveT: 0, flash: 0, walkPhase: 0 };
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y + 40, cardW, 220);
    ctx.clip();
    drawFighter(ctx, fake, time, 1.3);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(def.name, x + cardW / 2, y + 300);
    ctx.fillStyle = def.colors.accent;
    ctx.font = 'italic 16px system-ui, sans-serif';
    ctx.fillText(def.title, x + cardW / 2, y + 328);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '14px system-ui, sans-serif';
    const words = def.blurb.split(' ');
    let line = '';
    let ly = y + 356;
    for (const word of words) {
      if ((line + ' ' + word).trim().length > 30) {
        ctx.fillText(line.trim(), x + cardW / 2, ly);
        ly += 19;
        line = word;
      } else line += ' ' + word;
    }
    if (line.trim()) ctx.fillText(line.trim(), x + cardW / 2, ly);
    // Stat bars: speed / power / reach, on a 0–1 scale.
    const stats = [
      ['SPD', def.speed / 340],
      ['PWR', (def.jab.damage + def.heavy.damage) / 24],
      ['HP', def.hp / 115],
    ];
    let sy = y + 392;
    for (const [label, v] of stats) {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(label, x + 18, sy + 9);
      ctx.fillStyle = '#3a2b3f';
      ctx.fillRect(x + 52, sy, cardW - 70, 8);
      ctx.fillStyle = def.colors.main;
      ctx.fillRect(x + 52, sy, (cardW - 70) * Math.min(1, v), 8);
      sy += 16;
    }
  }
  if (sel.p1Picked && !sel.cpu && !sel.p2Picked) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('P1 locked in — P2, pick your fighter', VIEW.width / 2, 648);
  } else if (sel.p1Picked && (sel.cpu || sel.p2Picked)) {
    ctx.fillStyle = '#ffc53d';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('FIGHT!', VIEW.width / 2, 648);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.scale(dpr, dpr);

  return {
    draw(state) {
      const { screen, world, sel, time } = state;
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      if (screen === 'title') {
        drawTitle(ctx, time);
        return;
      }
      if (screen === 'select') {
        drawSelect(ctx, sel, time);
        return;
      }
      // Fight screens.
      ctx.save();
      if (world.shake > 0.4) {
        ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
      }
      drawBackground(ctx, time);
      drawEmbers(ctx, world.embers);
      for (const f of world.fighters) drawShadow(ctx, f);
      const order = [...world.fighters].sort((a, b) => a.y - b.y || a.side - b.side);
      for (const f of order) drawFighter(ctx, f, time, 1.15);
      drawProjectiles(ctx, world.projectiles);
      drawParticles(ctx, world.particles);
      ctx.restore();
      drawHUD(ctx, world);
      if (world.phase === 'intro') {
        banner(ctx, world.banner, 'First to win 2 rounds', '#ffffff');
      } else if (world.phase === 'fight' && world.phaseT < 0.8) {
        banner(ctx, 'FIGHT!', '', '#ffc53d');
      } else if (world.phase === 'roundEnd') {
        banner(ctx, world.banner, world.timeUp ? 'Time up' : `${world.roundWinner ? world.roundWinner.name : 'Nobody'} takes the round`, '#ff5a3c');
      } else if (world.phase === 'matchEnd') {
        banner(ctx, `${world.winner.name} WINS`, 'ENTER — rematch    ·    ESC — title', '#ffc53d');
      }
      if (screen === 'paused') {
        ctx.fillStyle = 'rgba(10, 6, 16, 0.72)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 64px system-ui, sans-serif';
        ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.fillText('ESC — resume', VIEW.width / 2, VIEW.height / 2 + 46);
      }
    },
  };
}

export { FIGHTER_H };
