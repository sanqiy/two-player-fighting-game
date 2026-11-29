// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// title, character select, fight, paused and match end.
//
// ?seed=N fixes the match randomness. ?shot=fight|select|special|ko (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__ready for a screenshot.
import { FIGHTERS, STEP } from './config.js';
import { createAudio } from './audio.js';
import { aiInput, createWorld, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, FIGHTERS);
  window.__game = { screen: scene.screen, world: scene.world, sel: scene.sel };
  let painted = 0;
  function paint() {
    renderer.draw({ screen: scene.screen, world: scene.world, sel: scene.sel, time: 1.2 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__ready = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let sel = { p1: 0, p2: 1, cpu: false, p1Picked: false, p2Picked: false };
  let world = null;
  let time = 0;
  let accumulator = 0;
  let last = performance.now();
  // Edge detection for the select cursors (left/right are held keys).
  let prev = { p1L: false, p1R: false, p2L: false, p2R: false };

  window.__game = {
    get screen() { return screen; },
    get world() { return world; },
    get sel() { return sel; },
  };

  function startMatch() {
    const def1 = FIGHTERS[sel.p1];
    const def2 = sel.cpu ? FIGHTERS[Math.floor(Math.random() * FIGHTERS.length)] : FIGHTERS[sel.p2];
    world = createWorld(seed, def1, def2, sel.cpu);
    screen = 'fight';
    announce(`${def1.name} versus ${def2.name}. Round 1.`);
  }

  function toTitle() {
    screen = 'title';
    world = null;
    sel = { p1: 0, p2: 1, cpu: false, p1Picked: false, p2Picked: false };
    announce('Ember Clash. Press Enter for two players, or C to fight the CPU.');
  }

  function playEvents(events) {
    for (const e of events) {
      if (e === 'hit') audio.play('punch');
      else if (e === 'block') audio.play('block');
      else if (e === 'ko') audio.play('ko');
      else if (e === 'bell') audio.play('bell');
      else if (e === 'jump') audio.play('jump');
      else if (e === 'special') audio.play('special');
      else if (e === 'fire') audio.play('fire');
    }
  }

  function handleTitle(actions, p1, p2) {
    if (actions & ACTION_CONFIRM) {
      audio.ensure();
      audio.play('confirm');
      sel.cpu = false;
      screen = 'select';
      announce('Choose your fighter. Player 1 picks with A and D, confirms with F.');
    } else if (pressedKey('KeyC')) {
      audio.ensure();
      audio.play('confirm');
      sel.cpu = true;
      screen = 'select';
      announce('Choose your fighter. The CPU takes the other side.');
    }
  }

  function pressedKey(code) {
    return pressedKeys.has(code);
  }
  const pressedKeys = new Set();
  window.addEventListener('keydown', (e) => { if (!e.repeat) pressedKeys.add(e.code); });

  function handleSelect(actions, p1, p2) {
    const edge = (held, was) => held && !was;
    if (edge(p1.left, prev.p1L)) { sel.p1 = (sel.p1 + FIGHTERS.length - 1) % FIGHTERS.length; audio.play('select'); }
    if (edge(p1.right, prev.p1R)) { sel.p1 = (sel.p1 + 1) % FIGHTERS.length; audio.play('select'); }
    if (!sel.cpu) {
      if (edge(p2.left, prev.p2L)) { sel.p2 = (sel.p2 + FIGHTERS.length - 1) % FIGHTERS.length; audio.play('select'); }
      if (edge(p2.right, prev.p2R)) { sel.p2 = (sel.p2 + 1) % FIGHTERS.length; audio.play('select'); }
    }
    prev = { p1L: p1.left, p1R: p1.right, p2L: p2.left, p2R: p2.right };
    if (!sel.p1Picked && (p1.confirm || (actions & ACTION_CONFIRM))) {
      sel.p1Picked = true;
      audio.play('confirm');
      announce(sel.cpu ? 'Player 1 locked in. The CPU picks next.' : 'Player 1 locked in. Player 2, pick your fighter.');
    } else if (sel.p1Picked && !sel.cpu && !sel.p2Picked && p2.confirm) {
      sel.p2Picked = true;
      audio.play('confirm');
    } else if (sel.p1Picked && (sel.cpu || sel.p2Picked)) {
      startMatch();
    }
    if (actions & ACTION_PAUSE) toTitle();
  }

  function handleFight(actions, p1, p2) {
    if (actions & ACTION_PAUSE && world.phase === 'fight') {
      screen = 'paused';
      announce('Paused.');
      return;
    }
    if (world.phase === 'matchEnd') {
      if (actions & ACTION_CONFIRM) {
        sel.p1Picked = false;
        sel.p2Picked = false;
        startMatch();
      } else if (actions & ACTION_PAUSE) {
        toTitle();
      }
      return;
    }
    // During the fight the world steps below; the loop drives it.
  }

  function step() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    const p1 = input.p1();
    const p2 = input.p2();
    if (screen === 'title') handleTitle(actions, p1, p2);
    else if (screen === 'select') handleSelect(actions, p1, p2);
    else if (screen === 'fight') handleFight(actions, p1, p2);
    else if (screen === 'paused') {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = 'fight';
        announce('Playing.');
      }
    }
    if (screen === 'fight' && world) {
      const in2 = world.cpu ? aiInput(world, world.fighters[1], world.fighters[0]) : p2;
      const before = world.phase;
      stepWorld(world, { p1, p2: in2 }, STEP);
      playEvents(world.events);
      if (world.phase === 'roundEnd' && before === 'fight') {
        announce(world.timeUp ? 'Time up.' : `${world.roundWinner ? world.roundWinner.name + ' takes the round.' : 'Draw.'}`);
      } else if (world.phase === 'matchEnd' && before !== 'matchEnd') {
        announce(`${world.winner.name} wins the match. Enter for a rematch.`);
      }
    }
    input.endFrame();
    pressedKeys.clear();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    accumulator += dt;
    while (accumulator >= STEP && (screen === 'title' || screen === 'select' || screen === 'fight' || screen === 'paused')) {
      step();
      accumulator -= STEP;
    }
    if (screen === 'paused') accumulator = 0;
    renderer.draw({ screen, world, sel, time });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'fight' && world && world.phase === 'fight') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Ember Clash. Press Enter for two players, or C to fight the CPU.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
