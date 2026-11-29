// Tumbleworks — the game itself: boot, loop, level flow, sounds.
// Opens with ?shot=tower|bridge|basket|free to show a staged scene (the screenshots use
// this; the frame is held still once staged), or plain to play. ?level= picks a starting
// level. The loop runs the physics on a fixed 60 Hz step and draws every animation frame.

import { GROUND_Y, LEVELS, STEP_DT, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { World } from './physics.js';
import { buildLevel } from './levels.js';
import { SoundBank } from './audio.js';
import { drawGame, fitView } from './render.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const startLevel = params.get('level') || 'tower';

const game = {
  world: new World(),
  level: null,
  levelState: { progress: 0, done: false, stars: 0 },
  tool: 'hand',
  sound: new SoundBank(),
  soundOn: true,
  time: 0,
  view: fitView(window.innerWidth, window.innerHeight),
  drag: null,
  flashes: [],
  shotMode: Boolean(shotName),
  won: false,
};

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

game.setTool = function setTool(id) {
  game.tool = id;
  setStatus(`Tool: ${id}. ${game.level.hint}`);
};

game.setLevel = function setLevel(id) {
  game.level = buildLevel(game.world, id);
  game.levelState = { progress: 0, done: false, stars: 0 };
  game.won = false;
  game.tool = 'hand';
  setStatus(`${game.level.name}. ${game.level.goal}`);
};

game.nextLevel = function nextLevel() {
  const idx = LEVELS.findIndex((l) => l.id === game.level.id);
  game.setLevel(LEVELS[(idx + 1) % LEVELS.length].id);
};

game.toggleSound = function toggleSound() {
  game.soundOn = !game.soundOn;
  game.sound.setEnabled(game.soundOn);
};

game.pressButton = function pressButton(id) {
  if (id === 'sound') game.toggleSound();
  else if (id === 'reset') game.setLevel(game.level.id);
  else if (id === 'clear') game.clearPlayerBuilt();
  else if (id === 'drive') {
    if (game.level.id === 'bridge' && game.level.cart) {
      game.level.cart.motorOn = !game.level.cart.motorOn;
      game.sound.click();
    }
  }
};

game.clearPlayerBuilt = function clearPlayerBuilt() {
  for (const body of [...game.world.bodies]) {
    if (body.playerBuilt) game.world.removeBody(body);
  }
  if (game.level.id === 'bridge') game.level.beamsUsed = 0;
};

game.bombAt = function bombAt(x, y) {
  game.world.explode(x, y, 240, 640);
  game.flashes.push({ x, y, t: game.time });
  game.sound.boom();
};

const input = new Input(canvas, game);
input.onAction = (kind) => {
  if (kind === 'click') game.sound.click();
  else if (kind === 'place') game.sound.thud(0.3);
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  game.view = fitView(window.innerWidth, window.innerHeight, dpr);
}
window.addEventListener('resize', resize);

function consumeEvents() {
  for (const ev of game.world.events) {
    if (ev.type === 'break') game.sound.crack();
    else if (ev.type === 'thud') game.sound.thud(ev.power);
    else if (ev.type === 'explode') game.sound.boom();
  }
  game.world.events.length = 0;
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  game.time += elapsed;
  if (!game.shotMode) {
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP_DT && steps < 5) {
      game.world.step(STEP_DT);
      if (game.level.update) game.levelState = game.level.update(STEP_DT);
      accumulator -= STEP_DT;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;
    consumeEvents();
    if (game.levelState.done && !game.won) {
      game.won = true;
      game.sound.win();
      setStatus(`${game.level.name} complete — ${game.levelState.stars} stars.`);
    }
    if (game.level.lost) setStatus('The cart fell in the gap. Press R to try again.');
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawGame(ctx, game, game.view);
}

// Boot: a staged shot scene, or a fresh level to play.
if (shotName) {
  const staged = stageShot(shotName);
  game.world = staged.world;
  game.level = staged.level;
  game.levelState = staged.levelState;
  setStatus(`${game.level.name} — staged scene.`);
  // Keep the staged frame still: the screenshots must show this exact moment.
  game.world.events.length = 0;
} else {
  game.setLevel(LEVELS.some((l) => l.id === startLevel) ? startLevel : 'tower');
}

resize();
requestAnimationFrame(frame);

// For the headless playability checks and debugging.
window.__tumbleworks = game;
