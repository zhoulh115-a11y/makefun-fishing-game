// The whole game as one state machine, stepped in fixed slices by main.js and
// driven with a plain control object ({held, pressed, released, keys, clicks})
// so the screenshot scenes and headless tests can play it without a keyboard.
//
// Phases: title -> ready -> charging -> flying -> waiting -> bite -> fight ->
// caught -> ready ... with shop and dayend branching off ready. The day clock
// runs while the line is out; what a spot holds depends on the spot, the hour
// and how far the cast lands (see species.js and spots.js).

import { CAST_MINUTES, DAY_END, DAY_START, TENSION } from './config.js';
import { candidatesFor, fishValue, rollSpecies, rollWeight, speciesById } from './species.js';
import { spotById, zoneFor } from './spots.js';
import { GEAR, nextPrice } from './gear.js';
import { KEY_CONFIRM, KEY_DIGIT_1, KEY_DIGIT_2, KEY_DIGIT_3, KEY_DIGIT_4, KEY_SHOP } from './input.js';

export const PHASE_TITLE = 'title';
export const PHASE_READY = 'ready';
export const PHASE_CHARGING = 'charging';
export const PHASE_FLYING = 'flying';
export const PHASE_WAITING = 'waiting';
export const PHASE_BITE = 'bite';
export const PHASE_FIGHT = 'fight';
export const PHASE_CAUGHT = 'caught';
export const PHASE_SHOP = 'shop';
export const PHASE_DAYEND = 'dayend';

const DIGITS = [KEY_DIGIT_1, KEY_DIGIT_2, KEY_DIGIT_3, KEY_DIGIT_4];
/** Shop card rectangles, shared with render.js so clicks land where cards are drawn. */
export const SHOP_CARDS = GEAR.map((item, index) => ({ id: item.id, x: 240 + index * 208, y: 300, w: 188, h: 240 }));

export function createGame(rng, audio) {
  const state = {
    phase: PHASE_TITLE,
    day: 1,
    minutes: DAY_START,
    coins: 30,
    caughtCount: 0,
    dayValue: 0,
    dayCaught: 0,
    log: [],
    bestCatch: null,
    spotId: 'shallows',
    gear: { rod: 0, line: 0, lure: 0, charm: 0 },
    message: 'Click or press Space to cast your first line.',
    banner: null,
    // Cast and lure.
    power: 0,
    powerDir: 1,
    castDistM: 0,
    flyT: 0,
    lureDistM: 0,
    lureDepthM: 0,
    waitT: 0,
    biteAt: Infinity,
    nibbles: 0,
    visitor: null,
    // Bite and fight.
    biteT: 0,
    biteWindow: 1,
    fight: null,
    tension: 0,
    strain: 0,
    slack: 0,
    caughtT: 0,
    reelClickT: 0,
    // Ambient life: decorative silhouettes that drift through the cove.
    shadows: [],
    time: 0,
  };

  for (let index = 0; index < 6; index += 1) {
    state.shadows.push({
      xM: rng.range(-6, 52),
      depth: rng.range(0.25, 0.92),
      dir: rng.chance(0.5) ? 1 : -1,
      speed: rng.range(0.5, 1.5),
      size: rng.range(0.2, 0.62),
      wob: rng.range(0, Math.PI * 2),
    });
  }

  function spot() {
    return spotById(state.spotId);
  }

  function setMessage(text) {
    state.message = text;
  }

  function advanceClock(minutes) {
    state.minutes += minutes;
  }

  function endDayIfDue() {
    if (state.minutes >= DAY_END && state.phase === PHASE_READY) {
      state.phase = PHASE_DAYEND;
      setMessage('The light has gone. The day is done.');
      return true;
    }
    return false;
  }

  function startCast() {
    state.phase = PHASE_CHARGING;
    state.power = 0;
    state.powerDir = 1;
    setMessage('Release Space or the mouse to let it fly.');
  }

  function releaseCast() {
    const reach = spot().maxCastM * (1 + 0.07 * state.gear.rod);
    state.castDistM = Math.round((4 + state.power * (reach - 4)) * 10) / 10;
    state.lureDistM = 0;
    state.flyT = 0;
    state.phase = PHASE_FLYING;
    advanceClock(3);
    audio.cast();
    setMessage('');
  }

  function splashDown() {
    state.phase = PHASE_WAITING;
    state.lureDistM = state.castDistM;
    state.lureDepthM = 0.4;
    state.waitT = 0;
    state.nibbles = 0;
    audio.plop();
    const zone = zoneFor(state.castDistM, spot());
    const pool = candidatesFor(state.spotId, state.minutes, zone);
    const chosen = rollSpecies(rng, pool, state.gear.lure);
    if (chosen === null) {
      state.visitor = null;
      state.biteAt = Infinity;
      setMessage('Nothing stirs here at this hour. Reel in (Space) and try another spot, hour or distance.');
    } else {
      state.visitor = {
        speciesId: chosen.id,
        distM: state.castDistM + rng.range(4, 9),
        weightKg: rollWeight(rng, chosen),
      };
      state.biteAt = rng.range(2.2, 6.5);
      setMessage('The float settles. Watch it — a dip, then the real bite.');
    }
  }

  function startBite() {
    state.phase = PHASE_BITE;
    state.biteT = 0;
    state.biteWindow = 0.95 + 0.3 * state.gear.charm;
    audio.bite();
    setMessage('BITE! Strike — Space or click — before it lets go!');
  }

  function setHook() {
    const species = speciesById(state.visitor.speciesId);
    state.fight = {
      speciesId: species.id,
      weightKg: state.visitor.weightKg,
      distM: state.castDistM,
      stamina: 1,
      running: false,
      runT: rng.range(0.8, 1.6),
      leapT: rng.range(2, 4),
      leaping: 0,
    };
    state.tension = 34;
    state.strain = 0;
    state.slack = 0;
    state.phase = PHASE_FIGHT;
    audio.hookSet();
    setMessage(`A ${species.name} is on! Reel (hold Space) and keep the line in the green — too tight snaps, too slack shakes free.`);
  }

  function loseFish(reason) {
    state.fight = null;
    state.visitor = null;
    state.tension = 0;
    advanceClock(CAST_MINUTES * 0.4);
    if (reason === 'snap') {
      audio.snap();
      setMessage('The line parted with a crack. Ease off before the red next time. Space to cast again.');
    } else if (reason === 'slack') {
      setMessage('It shook the hook on a slack line. Keep some bend in the rod. Space to cast again.');
    } else if (reason === 'ran') {
      setMessage('It towed the line out and was gone. Tire it in the green before it can run. Space to cast again.');
    } else {
      setMessage('It let go. The cove keeps its secrets. Space to cast again.');
    }
    state.phase = PHASE_READY;
    endDayIfDue();
  }

  function landFish() {
    const fight = state.fight;
    const species = speciesById(fight.speciesId);
    const value = fishValue(species, fight.weightKg);
    state.coins += value;
    state.dayValue += value;
    state.dayCaught += 1;
    state.caughtCount += 1;
    const entry = {
      speciesId: species.id,
      name: species.name,
      rarity: species.rarity,
      weightKg: fight.weightKg,
      value,
      spotName: spot().name,
      minutes: Math.floor(state.minutes),
    };
    state.log.unshift(entry);
    if (state.log.length > 7) state.log.pop();
    if (state.bestCatch === null || entry.weightKg > state.bestCatch.weightKg) state.bestCatch = entry;
    state.banner = entry;
    state.caughtT = 0;
    state.fight = null;
    state.visitor = null;
    state.tension = 0;
    state.phase = PHASE_CAUGHT;
    advanceClock(CAST_MINUTES * 0.4);
    audio.landed(species.rarity);
    audio.coin();
    setMessage('');
  }

  function buy(itemId) {
    const item = GEAR.find((gear) => gear.id === itemId);
    if (!item) return;
    const price = nextPrice(item, state.gear[itemId]);
    if (price === null) {
      audio.denied();
      setMessage(`${item.name} is already the best on the quay.`);
      return;
    }
    if (state.coins < price) {
      audio.denied();
      setMessage(`Not enough coins for the ${item.levels[state.gear[itemId] + 1]} — it costs ${price}.`);
      return;
    }
    state.coins -= price;
    state.gear[itemId] += 1;
    audio.coin();
    setMessage(`Bought the ${item.levels[state.gear[itemId]]}. ${item.effect}`);
  }

  function openShop() {
    state.phase = PHASE_SHOP;
    setMessage('The quay shop. Click a card (or press 1-4) to buy; B or Enter closes.');
  }

  function closeShop() {
    state.phase = PHASE_READY;
    setMessage('Back to the water. Hold Space to cast.');
    endDayIfDue();
  }

  function newDay() {
    state.day += 1;
    state.minutes = DAY_START;
    state.dayValue = 0;
    state.dayCaught = 0;
    state.banner = null;
    state.phase = PHASE_READY;
    setMessage(`Day ${state.day}. The cove is new again — hold Space to cast.`);
  }

  function handleClicks(clicks) {
    for (const click of clicks) {
      if (state.phase === PHASE_SHOP) {
        for (const card of SHOP_CARDS) {
          if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) buy(card.id);
        }
      } else if (state.phase === PHASE_READY) {
        // Spot tabs along the top: three 150px cells starting at x=470.
        if (click.y >= 52 && click.y <= 84 && click.x >= 470 && click.x < 470 + 3 * 156) {
          const index = Math.floor((click.x - 470) / 156);
          state.spotId = ['shallows', 'jetty', 'channel'][index];
          setMessage(`${spot().name}. ${spot().blurb}`);
        }
        if (click.x >= 1150 && click.x <= 1256 && click.y >= 52 && click.y <= 84) openShop();
      }
    }
  }

  function updateWaiting(dt) {
    state.waitT += dt;
    advanceClock(dt * 0.5);
    if (state.visitor) {
      const gap = state.visitor.distM - state.lureDistM;
      if (gap > 0.4) state.visitor.distM -= dt * 1.7;
      // Nibbles as it closes in: small dips before the real take.
      const nibbleAt = state.biteAt * (0.45 + 0.18 * state.nibbles);
      if (state.nibbles < 2 && state.waitT >= nibbleAt) {
        state.nibbles += 1;
        audio.nibble();
      }
      if (state.waitT >= state.biteAt) startBite();
    }
  }

  function updateFight(dt, held) {
    const fight = state.fight;
    const species = speciesById(fight.speciesId);
    const topWeight = species.weightKg[1];
    const brawn = species.strength * (0.7 + 0.5 * (fight.weightKg / topWeight)) * (0.35 + 0.65 * fight.stamina);
    advanceClock(dt * 0.5);

    fight.runT -= dt;
    if (fight.runT <= 0) {
      fight.running = !fight.running;
      fight.runT = fight.running ? rng.range(0.7, 1.5) : rng.range(1.1, 2.4);
    }
    fight.leapT -= dt;
    if (fight.leapT <= 0) {
      fight.leaping = fight.distM < 9 && fight.stamina < 0.55 ? 0.55 : 0;
      fight.leapT = rng.range(1.8, 3.6);
    }
    if (fight.leaping > 0) fight.leaping -= dt;

    if (held) {
      state.reelClickT -= dt;
      if (state.reelClickT <= 0) {
        audio.reelClick();
        state.reelClickT = 0.09;
      }
      state.tension += (TENSION.reelRise + (fight.running ? brawn * 44 : brawn * 9)) * dt;
      if (state.tension >= TENSION.greenLow && state.tension <= TENSION.greenHigh) {
        fight.distM -= TENSION.reelSpeed * (1 + 0.13 * state.gear.rod) * dt;
        fight.stamina = Math.max(0, fight.stamina - dt * 0.13);
      } else if (state.tension < TENSION.greenLow) {
        fight.distM -= TENSION.reelSpeed * 0.3 * dt;
      } else {
        fight.distM -= TENSION.reelSpeed * 0.45 * dt;
        fight.stamina = Math.max(0, fight.stamina - dt * 0.07);
      }
    } else {
      state.tension -= TENSION.decay * dt;
      if (fight.running) {
        fight.distM += TENSION.runSpeed * brawn * dt;
        state.tension += brawn * 16 * dt;
      }
    }
    state.tension = Math.max(0, Math.min(100, state.tension));

    if (state.tension >= TENSION.snapLine) {
      state.strain += dt;
      if (state.strain > 0.35) audio.strain();
      if (state.strain >= TENSION.snapSeconds * (1 + 0.5 * state.gear.line)) {
        loseFish('snap');
        return;
      }
    } else {
      state.strain = Math.max(0, state.strain - dt * 3);
    }
    if (state.tension < 8) {
      state.slack += dt;
      if (state.slack >= TENSION.slackSeconds) {
        loseFish('slack');
        return;
      }
    } else {
      state.slack = 0;
    }
    if (fight.distM <= 1.6) {
      landFish();
      return;
    }
    if (fight.distM >= spot().maxCastM + 14) loseFish('ran');
  }

  function update(dt, ctl) {
    state.time += dt;
    for (const shadow of state.shadows) {
      shadow.xM += shadow.dir * shadow.speed * dt;
      shadow.wob += dt * 2;
      if (shadow.xM > 56) shadow.dir = -1;
      if (shadow.xM < -8) shadow.dir = 1;
    }
    handleClicks(ctl.clicks ?? []);

    switch (state.phase) {
      case PHASE_TITLE:
        if (ctl.pressed || ctl.keys.has(KEY_CONFIRM)) {
          state.phase = PHASE_READY;
          setMessage('Hold Space (or the mouse) to charge your cast — let go to throw.');
        }
        break;
      case PHASE_READY:
        if (ctl.keys.has(KEY_SHOP)) openShop();
        else if (ctl.keys.has(KEY_DIGIT_1)) { state.spotId = 'shallows'; setMessage(`${spot().name}. ${spot().blurb}`); }
        else if (ctl.keys.has(KEY_DIGIT_2)) { state.spotId = 'jetty'; setMessage(`${spot().name}. ${spot().blurb}`); }
        else if (ctl.keys.has(KEY_DIGIT_3)) { state.spotId = 'channel'; setMessage(`${spot().name}. ${spot().blurb}`); }
        if (ctl.pressed && state.phase === PHASE_READY) startCast();
        break;
      case PHASE_CHARGING:
        state.power += state.powerDir * dt * 1.15;
        if (state.power >= 1) {
          state.power = 1;
          state.powerDir = -1;
        } else if (state.power <= 0) {
          state.power = 0;
          state.powerDir = 1;
        }
        if (ctl.released) releaseCast();
        break;
      case PHASE_FLYING:
        state.flyT += dt / 0.55;
        state.lureDistM = state.castDistM * Math.min(1, state.flyT);
        if (state.flyT >= 1) splashDown();
        break;
      case PHASE_WAITING:
        if (ctl.pressed) {
          // Reel in and cast again elsewhere.
          state.visitor = null;
          state.phase = PHASE_READY;
          setMessage('Reeled in. Hold Space to cast again.');
        } else updateWaiting(dt);
        break;
      case PHASE_BITE:
        state.biteT += dt;
        if (ctl.pressed) setHook();
        else if (state.biteT >= state.biteWindow) {
          state.visitor = null;
          state.phase = PHASE_WAITING;
          state.waitT = 0;
          state.biteAt = rng.range(2.5, 6);
          state.nibbles = 0;
          setMessage('Too slow — it spat the lure. Stay ready; it may come back.');
          // Re-roll a visitor so the wait can produce another bite.
          const zone = zoneFor(state.castDistM, spot());
          const chosen = rollSpecies(rng, candidatesFor(state.spotId, state.minutes, zone), state.gear.lure);
          if (chosen) {
            state.visitor = { speciesId: chosen.id, distM: state.lureDistM + rng.range(4, 9), weightKg: rollWeight(rng, chosen) };
          } else state.biteAt = Infinity;
        }
        break;
      case PHASE_FIGHT:
        updateFight(dt, ctl.held);
        break;
      case PHASE_CAUGHT:
        state.caughtT += dt;
        if (state.caughtT >= 2.6 || ctl.pressed) {
          state.banner = null;
          state.phase = PHASE_READY;
          setMessage('Hold Space to cast again — or B for the quay shop.');
          endDayIfDue();
        }
        break;
      case PHASE_SHOP:
        if (ctl.keys.has(KEY_SHOP) || ctl.keys.has(KEY_CONFIRM)) closeShop();
        else if (ctl.keys.has(KEY_DIGIT_1)) buy('rod');
        else if (ctl.keys.has(KEY_DIGIT_2)) buy('line');
        else if (ctl.keys.has(KEY_DIGIT_3)) buy('lure');
        else if (ctl.keys.has(KEY_DIGIT_4)) buy('charm');
        break;
      case PHASE_DAYEND:
        if (ctl.pressed || ctl.keys.has(KEY_CONFIRM)) newDay();
        break;
      default:
        break;
    }
  }

  return { state, update };
}
