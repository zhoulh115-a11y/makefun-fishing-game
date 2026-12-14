// Boot and the one loop: controls are gathered every frame, the game advances
// in fixed 1/60 s steps, and the renderer paints the state. Screens (title,
// shop, day's end) are phases inside the game itself, not separate pages.
//
// ?seed=N fixes the day's luck. ?shot=cast|bite|fight|shop (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './rng.js';
import { createAudio } from './audio.js';
import { createGame } from './state.js';
import { createInput } from './input.js';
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
const game = createGame(createRandom(seed), audio);
const renderer = createRenderer(canvas);
window.__game = game;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best day then lasts this visit only.
  }
}

function runShot(name) {
  stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game.state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastAnnounced = '';

  function announce() {
    const text = game.state.phase === 'dayend'
      ? `Day ${game.state.day} done. The day was worth ${game.state.dayValue} coins.`
      : game.state.message;
    if (text && text !== lastAnnounced) {
      status.textContent = text;
      lastAnnounced = text;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const ctl = {
      held: input.held(),
      pressed: input.takePressed(),
      released: input.takeReleased(),
      keys: input.takeKeys(),
      clicks: input.takeClicks(),
    };
    audio.unlock();
    // Controls are per-frame, the world per-step: edges gathered this frame
    // are spent on the first step, then cleared so a step never sees them twice.
    let spent = false;
    while (accumulator >= STEP) {
      game.update(STEP, spent ? { held: ctl.held, pressed: false, released: false, keys: new Set(), clicks: [] } : ctl);
      spent = true;
      accumulator -= STEP;
    }
    if (game.state.dayValue > best) {
      best = game.state.dayValue;
      saveBest(best);
    }
    announce();
    renderer.draw(game.state);
  }

  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    accumulator = 0;
  });

  status.textContent = 'Heron Cove. Click or press Space to begin.';
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
