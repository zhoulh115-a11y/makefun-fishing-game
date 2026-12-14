// The screenshot scenes behind ?shot=cast|bite|fight|shop. Each one plays the
// real game forward from a fresh cast with a simple autopilot — charge to a
// chosen power, strike on the bite, work the fight by the tension gauge — so
// every frame is a moment a player could really reach, and a fixed seed makes
// it the same frame every time.

import { STEP } from './config.js';
import {
  PHASE_BITE, PHASE_CAUGHT, PHASE_CHARGING, PHASE_FIGHT, PHASE_FLYING,
  PHASE_READY, PHASE_SHOP, PHASE_TITLE, PHASE_WAITING,
} from './state.js';
import { KEY_DIGIT_1, KEY_SHOP } from './input.js';
import { speciesById } from './species.js';

/** A driver that turns a per-step wish (held or not, keys) into edge-accurate controls. */
function createDriver() {
  let held = false;
  return {
    ctl: { held: false, pressed: false, released: false, keys: new Set(), clicks: [] },
    step(game, wish) {
      this.ctl.pressed = wish.held === true && !held;
      this.ctl.released = wish.held === false && held;
      if (wish.held !== undefined) held = wish.held;
      this.ctl.held = held;
      this.ctl.keys = wish.keys ?? new Set();
      this.ctl.clicks = wish.clicks ?? [];
      game.update(STEP, this.ctl);
    },
  };
}

const IDLE = { held: false };

/** The autopilot's one cast: from title or ready, hold to `power`, release, wait out the flight. */
function castOnce(game, driver, power) {
  let guard = 0;
  // A press leaves the title; a second press begins the charge. Alternate until charging.
  while (game.state.phase !== PHASE_CHARGING && guard < 12) {
    driver.step(game, { held: true });
    if (game.state.phase !== PHASE_CHARGING) driver.step(game, IDLE);
    guard += 1;
  }
  guard = 0;
  while (game.state.phase === PHASE_CHARGING && guard < 400) {
    driver.step(game, { held: game.state.power < power });
    guard += 1;
  }
  guard = 0;
  while (game.state.phase === PHASE_FLYING && guard < 400) {
    driver.step(game, IDLE);
    guard += 1;
  }
}

/** Play one fish all the way in with the tension-gauge policy; false if it got away. */
function landOneFish(game, driver, power) {
  castOnce(game, driver, power);
  let guard = 0;
  while (guard < 60 * 180) {
    const state = game.state;
    guard += 1;
    if (state.phase === PHASE_WAITING) {
      if (state.visitor === null && state.waitT > 10) return false; // dead water: give up on this cast
      driver.step(game, IDLE);
    } else if (state.phase === PHASE_BITE) {
      driver.step(game, { held: true });
    } else if (state.phase === PHASE_FIGHT) {
      driver.step(game, { held: state.tension < 66 });
    } else if (state.phase === PHASE_CAUGHT) {
      // A press skips the banner; alternate so the press edge really lands.
      for (let skip = 0; skip < 8 && state.phase === PHASE_CAUGHT; skip += 1) {
        driver.step(game, { held: skip % 2 === 1 });
      }
      return true;
    } else if (state.phase === PHASE_READY) {
      return false; // the fish got away mid-fight
    } else {
      driver.step(game, IDLE);
    }
  }
  return false;
}

/**
 * Stage the named scene on `game` and leave it frozen in the moment the
 * screenshot wants. Returns nothing; main.js paints the state as it stands.
 */
export function stageShot(name, game) {
  const driver = createDriver();
  const state = game.state;
  if (name === 'cast') {
    state.minutes = 430; // early morning light
    driver.step(game, { held: true }); // leave the title
    driver.step(game, IDLE);
    driver.step(game, { held: true }); // begin charging
    let guard = 0;
    while (state.phase === PHASE_CHARGING && state.power < 0.58 && guard < 300) {
      driver.step(game, { held: true });
      guard += 1;
    }
    return;
  }
  if (name === 'bite') {
    state.minutes = 615; // mid-morning, the perch are feeding
    castOnce(game, driver, 0.55);
    let guard = 0;
    while (state.phase !== PHASE_BITE && guard < 60 * 90) {
      if (state.phase === PHASE_WAITING && state.visitor === null && state.waitT > 10) castOnce(game, driver, 0.4);
      else driver.step(game, IDLE);
      guard += 1;
    }
    return;
  }
  if (name === 'fight') {
    state.minutes = 560;
    // Two fish in the log first, so the cover shows a day already worth something.
    let landed = 0;
    let tries = 0;
    while (landed < 2 && tries < 7) {
      if (landOneFish(game, driver, 0.5 + tries * 0.07)) landed += 1;
      tries += 1;
    }
    // Hook a third fish and fight it part-way in, tired but still pulling.
    // A tiddler will not do for the cover: let small fish shake free and cast again.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      castOnce(game, driver, 0.62);
      let guard = 0;
      let staged = false;
      while (guard < 60 * 120) {
        guard += 1;
        if (state.phase === PHASE_WAITING) {
          if (state.visitor === null && state.waitT > 10) break;
          driver.step(game, IDLE);
        } else if (state.phase === PHASE_BITE) {
          driver.step(game, { held: true });
        } else if (state.phase === PHASE_FIGHT) {
          const species = speciesById(state.fight.speciesId);
          if (species.lengthM < 0.3) {
            // Too small for the cover: leave the line slack until it shakes free.
            while (state.phase === PHASE_FIGHT) driver.step(game, IDLE);
            break;
          }
          const startDist = state.castDistM;
          driver.step(game, { held: state.tension < 66 });
          if (state.fight && state.fight.distM < startDist * 0.62 && state.fight.stamina < 0.82) staged = true;
          if (staged) break;
        } else break;
      }
      if (staged) break;
    }
    return;
  }
  // shop: a morning's catch behind us, the quay shop open at dusk.
  state.minutes = 560;
  let landed = 0;
  let tries = 0;
  while (landed < 2 && tries < 7) {
    if (landOneFish(game, driver, 0.5 + tries * 0.07)) landed += 1;
    tries += 1;
  }
  state.minutes = 1052; // 17:32, the light going amber
  if (state.phase === PHASE_READY) {
    driver.step(game, { keys: new Set([KEY_SHOP]) });
    if (state.phase === PHASE_SHOP && state.coins >= 45) {
      driver.step(game, { keys: new Set([KEY_DIGIT_1]) }); // buy the cedar rod if the day paid for it
      driver.step(game, IDLE);
    }
  }
}
