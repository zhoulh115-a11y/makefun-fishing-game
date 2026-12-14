// Everything the player sees, painted on one canvas each frame: sky that
// follows the day clock, the cove above and below its surface, the angler and
// a line whose sag and colour carry the fight's tension, fish painted per
// species, and the panels — header, catch log, shop — kept at the edges so
// the interface stays out of the water.

import { DAY_END, FIELD, FLOOR_Y, RARITY_COLOURS, SURFACE_Y, TENSION } from './config.js';
import { GEAR, nextPrice } from './gear.js';
import { speciesById } from './species.js';
import { SPOTS, spotById } from './spots.js';
import {
  PHASE_BITE, PHASE_CAUGHT, PHASE_CHARGING, PHASE_DAYEND, PHASE_FIGHT, PHASE_FLYING,
  PHASE_READY, PHASE_SHOP, PHASE_TITLE, PHASE_WAITING, SHOP_CARDS,
} from './state.js';

export const ANGLER_X = 128;

/** Pixels per metre for the current spot, so its farthest water fits the field. */
export function pxPerM(state) {
  return 1010 / (spotById(state.spotId).maxCastM + 12);
}
export function distToX(state, distM) {
  return 190 + distM * pxPerM(state);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}
function mixColour(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}
function css(colour, alpha = 1) {
  return `rgba(${colour[0] | 0},${colour[1] | 0},${colour[2] | 0},${alpha})`;
}

/** Sky and water palettes keyed by day minute: dawn, morning, noon, evening, dusk. */
const SKY_KEYS = [
  { at: 360, sky: [250, 183, 120], horizon: [252, 222, 178], water: [64, 122, 128], deep: [16, 52, 66] },
  { at: 480, sky: [150, 205, 235], horizon: [214, 238, 245], water: [62, 140, 152], deep: [14, 58, 74] },
  { at: 780, sky: [126, 192, 232], horizon: [205, 234, 244], water: [56, 138, 150], deep: [12, 56, 72] },
  { at: 990, sky: [140, 180, 214], horizon: [240, 208, 160], water: [58, 122, 134], deep: [14, 52, 66] },
  { at: 1110, sky: [84, 74, 120], horizon: [238, 138, 92], water: [42, 92, 110], deep: [10, 38, 54] },
];

export function paletteAt(minutes) {
  let index = 0;
  while (index < SKY_KEYS.length - 2 && minutes > SKY_KEYS[index + 1].at) index += 1;
  const a = SKY_KEYS[index];
  const b = SKY_KEYS[index + 1];
  const t = Math.max(0, Math.min(1, (minutes - a.at) / (b.at - a.at)));
  return {
    sky: mixColour(a.sky, b.sky, t),
    horizon: mixColour(a.horizon, b.horizon, t),
    water: mixColour(a.water, b.water, t),
    deep: mixColour(a.deep, b.deep, t),
  };
}

function formatClock(minutes) {
  const m = Math.max(0, Math.min(DAY_END, Math.floor(minutes)));
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawSky(ctx, state, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, SURFACE_Y);
  grad.addColorStop(0, css(pal.sky));
  grad.addColorStop(1, css(pal.horizon));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, SURFACE_Y);
  // The sun rides an arc across the day.
  const dayT = (state.minutes - 360) / (1110 - 360);
  const sunX = lerp(150, 1130, Math.max(0, Math.min(1, dayT)));
  const sunY = SURFACE_Y - 36 - Math.sin(Math.PI * Math.max(0, Math.min(1, dayT))) * 168;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 60);
  sunGrad.addColorStop(0, 'rgba(255,244,200,0.95)');
  sunGrad.addColorStop(0.35, 'rgba(255,226,150,0.55)');
  sunGrad.addColorStop(1, 'rgba(255,226,150,0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(sunX - 60, sunY - 60, 120, 120);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 17, 0, Math.PI * 2);
  ctx.fill();
  // Far headlands.
  ctx.fillStyle = css(mixColour(pal.deep, pal.sky, 0.45), 0.8);
  ctx.beginPath();
  ctx.moveTo(0, SURFACE_Y);
  ctx.quadraticCurveTo(180, 168, 430, SURFACE_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(mixColour(pal.deep, pal.sky, 0.3), 0.85);
  ctx.beginPath();
  ctx.moveTo(880, SURFACE_Y);
  ctx.quadraticCurveTo(1090, 196, 1280, SURFACE_Y);
  ctx.closePath();
  ctx.fill();
  // A few gulls.
  ctx.strokeStyle = 'rgba(40,50,60,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const gx = 340 + i * 210 + Math.sin(state.time * 0.6 + i * 2.1) * 22;
    const gy = 108 + i * 26 + Math.cos(state.time * 0.9 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(gx - 9, gy);
    ctx.quadraticCurveTo(gx - 3, gy - 6, gx, gy);
    ctx.quadraticCurveTo(gx + 3, gy - 6, gx + 9, gy);
    ctx.stroke();
  }
}

function drawWater(ctx, state, pal) {
  const grad = ctx.createLinearGradient(0, SURFACE_Y, 0, FIELD.height);
  grad.addColorStop(0, css(pal.water));
  grad.addColorStop(1, css(pal.deep));
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURFACE_Y, FIELD.width, FIELD.height - SURFACE_Y);
  // Sun glitter on the surface.
  ctx.strokeStyle = 'rgba(255,240,190,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i += 1) {
    const gx = 240 + ((i * 173 + Math.sin(state.time * 1.3 + i) * 14) % 980);
    const gy = SURFACE_Y + 5 + (i % 4) * 4;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 16 + (i % 3) * 7, gy);
    ctx.stroke();
  }
  // Drifting wave strokes below the surface.
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  for (let row = 0; row < 5; row += 1) {
    ctx.beginPath();
    for (let x = 0; x <= FIELD.width; x += 32) {
      const y = SURFACE_Y + 52 + row * 84 + Math.sin(x * 0.02 + state.time * (0.7 + row * 0.13) + row * 2) * 5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Light shafts.
  const shaftGrad = ctx.createLinearGradient(0, SURFACE_Y, 0, FLOOR_Y);
  shaftGrad.addColorStop(0, 'rgba(255,250,210,0.10)');
  shaftGrad.addColorStop(1, 'rgba(255,250,210,0)');
  ctx.fillStyle = shaftGrad;
  for (const sx of [420, 760, 1050]) {
    ctx.beginPath();
    ctx.moveTo(sx, SURFACE_Y);
    ctx.lineTo(sx + 54, SURFACE_Y);
    ctx.lineTo(sx + 150, FLOOR_Y);
    ctx.lineTo(sx + 40, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
  }
  // The cove floor.
  ctx.fillStyle = css(mixColour(pal.deep, [30, 26, 18], 0.45));
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y + 26);
  ctx.quadraticCurveTo(320, FLOOR_Y - 14, 660, FLOOR_Y + 12);
  ctx.quadraticCurveTo(980, FLOOR_Y + 30, 1280, FLOOR_Y - 4);
  ctx.lineTo(1280, FIELD.height);
  ctx.lineTo(0, FIELD.height);
  ctx.closePath();
  ctx.fill();
}

function drawSpotDressing(ctx, state, pal) {
  const dress = spotById(state.spotId).dress;
  ctx.lineWidth = 5;
  if (dress === 'reeds') {
    ctx.strokeStyle = 'rgba(46,84,44,0.85)';
    for (let i = 0; i < 16; i += 1) {
      const x = 250 + i * 62 + Math.sin(i * 7.3) * 12;
      const h = 60 + ((i * 37) % 50);
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y + 18);
      ctx.quadraticCurveTo(x + Math.sin(state.time + i) * 6, FLOOR_Y - h * 0.5, x + Math.sin(state.time * 0.8 + i * 2) * 10, FLOOR_Y - h);
      ctx.stroke();
    }
  } else if (dress === 'jetty') {
    ctx.fillStyle = 'rgba(74,56,38,0.9)';
    for (const x of [520, 596, 672]) ctx.fillRect(x, SURFACE_Y + 6, 16, FLOOR_Y - SURFACE_Y + 6);
    ctx.fillStyle = 'rgba(96,74,50,0.9)';
    ctx.fillRect(500, SURFACE_Y + 2, 210, 10);
    ctx.strokeStyle = 'rgba(52,86,52,0.8)';
    for (let i = 0; i < 8; i += 1) {
      const x = 520 + i * 26;
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y + 16);
      ctx.quadraticCurveTo(x + 8, FLOOR_Y - 60, x + 2, FLOOR_Y - 96 - (i % 3) * 22);
      ctx.stroke();
    }
  } else {
    // The channel's marker buoy, bobbing far out.
    const bx = distToX(state, 40);
    const by = SURFACE_Y - 6 + Math.sin(state.time * 1.7) * 3;
    ctx.fillStyle = '#c8452c';
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + 12);
    ctx.lineTo(bx + 13, by + 12);
    ctx.lineTo(bx + 6, by - 8);
    ctx.lineTo(bx - 6, by - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(bx - 2, by - 22, 4, 14);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(bx, by - 26, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,90,60,0.75)';
    for (let i = 0; i < 10; i += 1) {
      const x = 620 + i * 58;
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y + 18);
      ctx.quadraticCurveTo(x - 10, FLOOR_Y - 90, x + Math.sin(state.time + i * 1.7) * 12, FLOOR_Y - 150 - (i % 4) * 26);
      ctx.stroke();
    }
  }
}

/** One fish, painted from its species: body, tail, fin, pattern and eye. */
export function drawFish(ctx, species, x, y, lengthPx, dir, wiggle, alpha = 1) {
  const h = lengthPx * 0.36;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const wag = Math.sin(wiggle) * h * 0.16;
  if (species.pattern === 'eel') {
    ctx.strokeStyle = species.body;
    ctx.lineWidth = h * 0.52;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 10; i += 1) {
      const px = -lengthPx / 2 + (i / 10) * lengthPx;
      const py = Math.sin(wiggle + i * 0.9) * h * 0.3;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#10141a';
    ctx.beginPath();
    ctx.arc(lengthPx / 2 - 4, -2, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (species.pattern === 'ray') {
    ctx.fillStyle = species.body;
    ctx.beginPath();
    ctx.moveTo(lengthPx * 0.5, 0);
    ctx.quadraticCurveTo(0, -lengthPx * 0.52 + wag, -lengthPx * 0.42, wag * 0.4);
    ctx.quadraticCurveTo(0, lengthPx * 0.4, lengthPx * 0.5, 0);
    ctx.fill();
    ctx.strokeStyle = species.body;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-lengthPx * 0.42, 0);
    ctx.quadraticCurveTo(-lengthPx * 0.75, wag, -lengthPx * 0.95, wag * 1.6);
    ctx.stroke();
    ctx.fillStyle = species.belly;
    ctx.beginPath();
    ctx.arc(lengthPx * 0.18, -h * 0.1, 2.2, 0, Math.PI * 2);
    ctx.arc(lengthPx * 0.3, -h * 0.06, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  // Tail.
  ctx.fillStyle = species.body;
  ctx.beginPath();
  ctx.moveTo(-lengthPx * 0.34, 0);
  ctx.lineTo(-lengthPx * 0.56, -h * 0.52 + wag);
  ctx.lineTo(-lengthPx * 0.52, wag * 0.4);
  ctx.lineTo(-lengthPx * 0.56, h * 0.52 + wag);
  ctx.closePath();
  ctx.fill();
  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  bodyGrad.addColorStop(0, species.body);
  bodyGrad.addColorStop(0.62, species.body);
  bodyGrad.addColorStop(1, species.belly);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, lengthPx * 0.42, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Patterns, clipped to the body.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, lengthPx * 0.42, h * 0.5, 0, 0, Math.PI * 2);
  ctx.clip();
  if (species.pattern === 'stripes' || species.pattern === 'banded') {
    ctx.fillStyle = 'rgba(60,40,16,0.4)';
    const bands = species.pattern === 'banded' ? 3 : 5;
    for (let i = 0; i < bands; i += 1) {
      const bx = -lengthPx * 0.26 + i * (lengthPx * 0.15);
      ctx.fillRect(bx, -h / 2, lengthPx * 0.06, h);
    }
  } else if (species.pattern === 'spots' || species.pattern === 'crowned') {
    ctx.fillStyle = 'rgba(46,32,20,0.45)';
    for (let i = 0; i < 7; i += 1) {
      const sx = -lengthPx * 0.3 + ((i * 53) % 90) / 100 * lengthPx * 0.6;
      const sy = -h * 0.26 + ((i * 29) % 50) / 100 * h * 0.5;
      ctx.beginPath();
      ctx.arc(sx, sy, h * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  if (species.pattern === 'whiskers') {
    ctx.strokeStyle = species.belly;
    ctx.lineWidth = 1.8;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(lengthPx * 0.36, side * h * 0.14);
      ctx.quadraticCurveTo(lengthPx * 0.52, side * h * 0.4, lengthPx * 0.58, side * h * 0.2);
      ctx.stroke();
    }
  }
  if (species.pattern === 'crowned') {
    ctx.fillStyle = '#f5c542';
    for (let i = 0; i < 3; i += 1) {
      const cx = lengthPx * (0.2 + i * 0.07);
      ctx.beginPath();
      ctx.moveTo(cx - 4, -h * 0.4);
      ctx.lineTo(cx, -h * 0.66);
      ctx.lineTo(cx + 4, -h * 0.4);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Dorsal fin and eye.
  ctx.fillStyle = species.body;
  ctx.beginPath();
  ctx.moveTo(-lengthPx * 0.08, -h * 0.42);
  ctx.quadraticCurveTo(lengthPx * 0.06, -h * 0.78, lengthPx * 0.16, -h * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#10141a';
  ctx.beginPath();
  ctx.arc(lengthPx * 0.3, -h * 0.08, Math.max(2, h * 0.07), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShadows(ctx, state) {
  for (const shadow of state.shadows) {
    const x = distToX(state, shadow.xM);
    const y = SURFACE_Y + 60 + shadow.depth * (FLOOR_Y - SURFACE_Y - 110);
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#06121c';
    ctx.beginPath();
    ctx.ellipse(x, y + Math.sin(shadow.wob) * 4, shadow.size * 62, shadow.size * 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - shadow.dir * shadow.size * 58, y);
    ctx.lineTo(x - shadow.dir * shadow.size * 92, y - shadow.size * 16);
    ctx.lineTo(x - shadow.dir * shadow.size * 92, y + shadow.size * 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function rodTipFor(state) {
  const base = { x: ANGLER_X + 96, y: SURFACE_Y - 118 };
  if (state.phase === PHASE_CHARGING) return { x: base.x - 34, y: base.y - 26 };
  if (state.phase === PHASE_FIGHT) {
    const bend = state.tension / 100;
    return { x: base.x + 26 * bend + 8, y: base.y + 44 * bend };
  }
  return base;
}

function drawAngler(ctx, state) {
  // The dock.
  ctx.fillStyle = '#7a5c3d';
  ctx.fillRect(0, SURFACE_Y - 4, 238, 12);
  ctx.fillStyle = '#64492e';
  for (const x of [26, 108, 196]) ctx.fillRect(x, SURFACE_Y + 8, 12, 66);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 8; x < 230; x += 28) ctx.fillRect(x, SURFACE_Y - 4, 3, 12);
  const tip = rodTipFor(state);
  const hand = { x: ANGLER_X + 22, y: SURFACE_Y - 62 };
  // Legs, body, head, hat.
  ctx.strokeStyle = '#3d4a56';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ANGLER_X - 4, SURFACE_Y - 44);
  ctx.lineTo(ANGLER_X - 10, SURFACE_Y - 6);
  ctx.moveTo(ANGLER_X + 8, SURFACE_Y - 44);
  ctx.lineTo(ANGLER_X + 18, SURFACE_Y - 6);
  ctx.stroke();
  ctx.strokeStyle = '#b5522f';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(ANGLER_X, SURFACE_Y - 46);
  ctx.lineTo(ANGLER_X + 4, SURFACE_Y - 92);
  ctx.stroke();
  ctx.strokeStyle = '#d9a066';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(ANGLER_X + 4, SURFACE_Y - 86);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();
  ctx.fillStyle = '#e8b07d';
  ctx.beginPath();
  ctx.arc(ANGLER_X + 5, SURFACE_Y - 104, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#476b3f';
  ctx.beginPath();
  ctx.ellipse(ANGLER_X + 5, SURFACE_Y - 112, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(ANGLER_X - 4, SURFACE_Y - 122, 18, 9);
  // The rod: two segments so the tip can bend under tension.
  const mid = { x: (hand.x + tip.x) / 2, y: (hand.y + tip.y) / 2 - 8 };
  ctx.strokeStyle = '#5d4028';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hand.x - 14, hand.y + 10);
  ctx.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y);
  ctx.stroke();
  return tip;
}

function drawLineAndFish(ctx, state, tip) {
  const lineColour = state.phase === PHASE_FIGHT
    ? `rgba(${200 + Math.floor(state.tension * 0.55)},${Math.floor(235 - state.tension * 1.9)},${Math.floor(220 - state.tension * 1.8)},0.95)`
    : 'rgba(240,246,248,0.85)';
  ctx.strokeStyle = lineColour;
  ctx.lineWidth = state.phase === PHASE_FIGHT ? 2.2 : 1.6;

  if (state.phase === PHASE_READY || state.phase === PHASE_CHARGING || state.phase === PHASE_TITLE) {
    // The float hangs just off the dock.
    const bx = ANGLER_X + 88;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 12, (tip.y + SURFACE_Y) / 2, bx, SURFACE_Y - 2);
    ctx.stroke();
    drawBobber(ctx, bx, SURFACE_Y, 0, state.time);
    return;
  }
  if (state.phase === PHASE_FLYING) {
    const t = Math.min(1, state.flyT);
    const sx = tip.x;
    const ex = distToX(state, state.castDistM);
    const lx = lerp(sx, ex, t);
    const ly = lerp(tip.y, SURFACE_Y, t) - Math.sin(t * Math.PI) * 120;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + lx) / 2, Math.min(tip.y, ly) - 30, lx, ly);
    ctx.stroke();
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath();
    ctx.arc(lx, ly, 3.4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (state.phase === PHASE_WAITING || state.phase === PHASE_BITE) {
    const bx = distToX(state, state.lureDistM);
    const dip = state.phase === PHASE_BITE ? 7 + Math.sin(state.time * 30) * 2.4 : state.nibbles > 0 && state.waitT > 0 ? Math.max(0, Math.sin(state.time * 9)) * (state.nibbles * 1.6) : 0;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + bx) / 2, tip.y + 66, bx, SURFACE_Y - 4 + dip);
    ctx.stroke();
    // The line continues under the surface to the lure.
    ctx.strokeStyle = 'rgba(240,246,248,0.4)';
    ctx.beginPath();
    ctx.moveTo(bx, SURFACE_Y + dip);
    ctx.lineTo(bx + 6, SURFACE_Y + 74);
    ctx.stroke();
    drawBobber(ctx, bx, SURFACE_Y, dip, state.time);
    // Ripples around the float.
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 2; i += 1) {
      const r = 10 + ((state.time * 14 + i * 12) % 24);
      ctx.beginPath();
      ctx.ellipse(bx, SURFACE_Y + 2, r, r * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (state.visitor) {
      const species = speciesById(state.visitor.speciesId);
      const vx = distToX(state, state.visitor.distM);
      const vy = SURFACE_Y + 76 + Math.sin(state.time * 2.2) * 5;
      drawFish(ctx, species, vx, vy, Math.max(30, species.lengthM * 150), state.visitor.distM > state.lureDistM ? -1 : 1, state.time * 7, 0.92);
    }
    if (state.phase === PHASE_BITE) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const bounce = Math.abs(Math.sin(state.time * 10)) * 8;
      ctx.fillText('!', bx, SURFACE_Y - 66 - bounce);
      ctx.textAlign = 'left';
    }
    return;
  }
  if (state.phase === PHASE_FIGHT && state.fight) {
    const fight = state.fight;
    const species = speciesById(fight.speciesId);
    const fx = distToX(state, fight.distM);
    const reach = spotById(state.spotId).maxCastM + 12;
    let fy = SURFACE_Y + 66 + (fight.distM / reach) * 150;
    let angle = 0;
    if (fight.leaping > 0) {
      const leapT = 1 - fight.leaping / 0.55;
      fy = SURFACE_Y - 14 - Math.sin(leapT * Math.PI) * 58;
      angle = (leapT - 0.5) * 0.9;
    }
    const sag = lerp(64, 4, state.tension / 100);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + fx) / 2, Math.max(tip.y, fy) + (fy < SURFACE_Y ? -10 : sag), fx, fy);
    ctx.stroke();
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(angle);
    ctx.translate(-fx, -fy);
    drawFish(ctx, species, fx, fy, Math.max(40, species.lengthM * 170), -1, state.time * (fight.running ? 16 : 9), 1);
    ctx.restore();
    if (fight.leaping > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.arc(fx - 20 + i * 8, SURFACE_Y + 3 + (i % 2) * 4, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }
  if (state.phase === PHASE_CAUGHT && state.banner) {
    const species = speciesById(state.banner.speciesId);
    const fx = ANGLER_X + 120;
    const fy = SURFACE_Y - 58 + Math.sin(state.time * 3) * 4;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(fx, fy - 10);
    ctx.stroke();
    drawFish(ctx, species, fx, fy, Math.max(52, species.lengthM * 190), 1, state.time * 5, 1);
  }
}

function drawBobber(ctx, x, y, dip, time) {
  const bobY = y - 3 + dip + Math.sin(time * 2.4 + x) * 1.6;
  ctx.fillStyle = '#d33f2e';
  ctx.beginPath();
  ctx.arc(x, bobY, 6, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f4f1e8';
  ctx.beginPath();
  ctx.arc(x, bobY, 6, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, bobY - 6);
  ctx.lineTo(x, bobY - 12);
  ctx.stroke();
}

function drawHeader(ctx, state) {
  roundRect(ctx, 8, 8, 1264, 84, 12);
  ctx.fillStyle = 'rgba(8,22,30,0.78)';
  ctx.fill();
  ctx.fillStyle = '#f2e7c9';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('HERON COVE', 24, 38);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#dcebf2';
  const stats = `Day ${state.day} · ${formatClock(state.minutes)} · Coins ${state.coins} · Caught ${state.caughtCount} · Today's catch $${state.dayValue}`;
  ctx.fillText(stats, 196, 38);
  // Spot tabs.
  SPOTS.forEach((spot, index) => {
    const x = 470 + index * 156;
    const active = state.spotId === spot.id;
    roundRect(ctx, x, 52, 148, 32, 8);
    ctx.fillStyle = active ? 'rgba(245,197,66,0.92)' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.fillStyle = active ? '#20303a' : '#dcebf2';
    ctx.font = '700 13.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${index + 1} · ${spot.name.replace('The ', '')}`, x + 74, 73);
    ctx.textAlign = 'left';
  });
  roundRect(ctx, 1150, 52, 106, 32, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.fillStyle = '#dcebf2';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOP (B)', 1203, 73);
  ctx.textAlign = 'left';
}

function drawLog(ctx, state) {
  roundRect(ctx, 978, 104, 294, 264, 12);
  ctx.fillStyle = 'rgba(8,22,30,0.72)';
  ctx.fill();
  ctx.fillStyle = '#f2e7c9';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(`CATCH LOG · ${state.dayCaught} today · $${state.dayValue}`, 994, 130);
  ctx.font = '600 14px system-ui, sans-serif';
  if (state.log.length === 0) {
    ctx.fillStyle = '#b9cdd6';
    ctx.fillText('No fish yet. The day is young.', 994, 158);
  }
  state.log.slice(0, 6).forEach((entry, index) => {
    const y = 158 + index * 34;
    ctx.fillStyle = RARITY_COLOURS[entry.rarity];
    ctx.beginPath();
    ctx.arc(1002, y - 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eef6f9';
    ctx.font = '700 14.5px system-ui, sans-serif';
    ctx.fillText(entry.name, 1014, y);
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillStyle = '#b9cdd6';
    ctx.fillText(`${entry.weightKg.toFixed(2)} kg`, 1014, y + 16);
    ctx.fillStyle = '#f5c542';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`+$${entry.value}`, 1258, y);
    ctx.textAlign = 'left';
  });
  if (state.bestCatch) {
    ctx.fillStyle = '#b9cdd6';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`Best: ${state.bestCatch.name} ${state.bestCatch.weightKg.toFixed(2)} kg`, 994, 356);
  }
}

function drawMessage(ctx, state) {
  if (!state.message) return;
  ctx.font = '700 17px system-ui, sans-serif';
  const width = Math.min(900, ctx.measureText(state.message).width + 44);
  roundRect(ctx, (FIELD.width - width) / 2, 724, width, 44, 12);
  ctx.fillStyle = 'rgba(8,22,30,0.82)';
  ctx.fill();
  ctx.fillStyle = '#f6efdb';
  ctx.textAlign = 'center';
  ctx.fillText(state.message, FIELD.width / 2, 752);
  ctx.textAlign = 'left';
}

function drawPowerBar(ctx, state) {
  const x = 440;
  const y = 668;
  const w = 400;
  roundRect(ctx, x - 8, y - 30, w + 16, 62, 10);
  ctx.fillStyle = 'rgba(8,22,30,0.78)';
  ctx.fill();
  ctx.fillStyle = '#dcebf2';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAST POWER — release to throw', FIELD.width / 2, y - 10);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fd08a');
  grad.addColorStop(0.7, '#f5c542');
  grad.addColorStop(1, '#e05252');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y + 2, w, 16, 8);
  ctx.fill();
  ctx.fillStyle = grad;
  roundRect(ctx, x, y + 2, Math.max(10, w * state.power), 16, 8);
  ctx.fill();
  ctx.textAlign = 'left';
}

function drawTensionBar(ctx, state) {
  const x = 340;
  const y = 664;
  const w = 600;
  roundRect(ctx, x - 14, y - 38, w + 28, 92, 12);
  ctx.fillStyle = 'rgba(8,22,30,0.82)';
  ctx.fill();
  const species = speciesById(state.fight.speciesId);
  ctx.fillStyle = '#f2e7c9';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ON THE LINE: ${species.name} · ${state.fight.weightKg.toFixed(2)} kg · ${state.fight.distM.toFixed(0)} m out · stamina ${Math.round(state.fight.stamina * 100)}%`, FIELD.width / 2, y - 14);
  // The bar with its green band.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y + 4, w, 20, 10);
  ctx.fill();
  const greenX = x + (w * TENSION.greenLow) / 100;
  const greenW = (w * (TENSION.greenHigh - TENSION.greenLow)) / 100;
  ctx.fillStyle = 'rgba(127,208,138,0.55)';
  roundRect(ctx, greenX, y + 4, greenW, 20, 6);
  ctx.fill();
  const tension = state.tension;
  ctx.fillStyle = tension >= TENSION.snapLine ? '#e05252' : tension > TENSION.greenHigh ? '#f0a13c' : '#7fd08a';
  roundRect(ctx, x, y + 4, Math.max(8, (w * tension) / 100), 20, 10);
  ctx.fill();
  ctx.fillStyle = '#dcebf2';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(state.fight.running ? 'IT RUNS! Ease off or the line sings…' : 'Reel in the green. Slack shakes it free, red snaps it.', FIELD.width / 2, y + 44);
  ctx.textAlign = 'left';
}

function drawCaughtBanner(ctx, state) {
  const entry = state.banner;
  const species = speciesById(entry.speciesId);
  roundRect(ctx, 390, 470, 500, 150, 16);
  ctx.fillStyle = 'rgba(8,22,30,0.88)';
  ctx.fill();
  ctx.strokeStyle = RARITY_COLOURS[entry.rarity];
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = RARITY_COLOURS[entry.rarity];
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`CAUGHT! · ${['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'][entry.rarity]}`, FIELD.width / 2, 502);
  ctx.fillStyle = '#f6efdb';
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText(entry.name, FIELD.width / 2, 538);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`${entry.weightKg.toFixed(2)} kg · sold for $${entry.value} · catch #${state.caughtCount}`, FIELD.width / 2, 570);
  ctx.fillStyle = '#b9cdd6';
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillText(species.note, FIELD.width / 2, 596);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state, pal) {
  ctx.fillStyle = 'rgba(6,18,26,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7ecd0';
  ctx.font = '900 74px system-ui, sans-serif';
  ctx.fillText('HERON COVE', FIELD.width / 2, 190);
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = css(pal.horizon);
  ctx.fillText('a day of fishing, from first light to last', FIELD.width / 2, 228);
  roundRect(ctx, 340, 420, 600, 218, 16);
  ctx.fillStyle = 'rgba(8,22,30,0.85)';
  ctx.fill();
  ctx.fillStyle = '#eef6f9';
  ctx.font = '600 17.5px system-ui, sans-serif';
  const lines = [
    'HOLD Space to charge a cast, release to throw it.',
    'Watch the float: a dip, a dip — then BITE! Strike fast.',
    'REEL with Space held, tension in the GREEN band.',
    'Red snaps the line. Slack shakes the hook free.',
    'Spots (1-3) and hours change what bites. Sell the catch,',
    'buy better tackle at the quay shop (B). Day ends 18:30.',
  ];
  lines.forEach((line, index) => ctx.fillText(line, FIELD.width / 2, 462 + index * 29));
  ctx.fillStyle = '#f5c542';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('Click or press Space to begin', FIELD.width / 2, 690);
  ctx.textAlign = 'left';
}

function drawShop(ctx, state) {
  ctx.fillStyle = 'rgba(6,16,22,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  roundRect(ctx, 196, 168, 888, 430, 18);
  ctx.fillStyle = 'rgba(10,26,34,0.97)';
  ctx.fill();
  ctx.fillStyle = '#f2e7c9';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE QUAY SHOP', FIELD.width / 2, 216);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillStyle = '#f5c542';
  ctx.fillText(`Coins: ${state.coins} · Today's catch so far: $${state.dayValue} from ${state.dayCaught} fish`, FIELD.width / 2, 248);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#b9cdd6';
  ctx.fillText('Sell nothing here — every catch is sold the moment it lands. Spend the day\'s worth on tackle.', FIELD.width / 2, 274);
  SHOP_CARDS.forEach((card, index) => {
    const item = GEAR[index];
    const owned = state.gear[card.id];
    const price = nextPrice(item, owned);
    roundRect(ctx, card.x, card.y, card.w, card.h, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = price !== null && state.coins >= price ? '#f5c542' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f2e7c9';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(item.name.toUpperCase(), card.x + card.w / 2, card.y + 34);
    ctx.font = '700 14.5px system-ui, sans-serif';
    ctx.fillStyle = '#eef6f9';
    const ownedName = item.levels[owned];
    ctx.fillText(ownedName, card.x + card.w / 2, card.y + 66);
    ctx.fillStyle = '#7fd08a';
    for (let pip = 0; pip < 3; pip += 1) {
      ctx.beginPath();
      ctx.arc(card.x + card.w / 2 - 18 + pip * 18, card.y + 90, 6, 0, Math.PI * 2);
      if (pip < owned) ctx.fill();
      else ctx.stroke();
    }
    ctx.fillStyle = '#b9cdd6';
    ctx.font = '600 13px system-ui, sans-serif';
    const words = item.effect.split(' ');
    let line = '';
    let ly = card.y + 122;
    for (const word of words) {
      if ((line + ' ' + word).trim().length > 24) {
        ctx.fillText(line.trim(), card.x + card.w / 2, ly);
        ly += 17;
        line = word;
      } else line += ' ' + word;
    }
    ctx.fillText(line.trim(), card.x + card.w / 2, ly);
    ctx.font = '800 14.5px system-ui, sans-serif';
    if (price === null) {
      ctx.fillStyle = '#7fd08a';
      ctx.fillText('FULLY UPGRADED', card.x + card.w / 2, card.y + 206);
    } else {
      ctx.fillStyle = state.coins >= price ? '#f5c542' : '#e05252';
      ctx.fillText(`Next: ${item.levels[owned + 1]}`, card.x + card.w / 2, card.y + 192);
      ctx.fillText(`$${price} · press ${index + 1}`, card.x + card.w / 2, card.y + 216);
    }
  });
  ctx.fillStyle = '#dcebf2';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('B or Enter to get back to the water', FIELD.width / 2, 572);
  ctx.textAlign = 'left';
}

function drawDayEnd(ctx, state) {
  ctx.fillStyle = 'rgba(6,16,22,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  roundRect(ctx, 340, 220, 600, 320, 18);
  ctx.fillStyle = 'rgba(10,26,34,0.96)';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2e7c9';
  ctx.font = '800 36px system-ui, sans-serif';
  ctx.fillText(`DAY ${state.day} — DONE`, FIELD.width / 2, 282);
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillStyle = '#eef6f9';
  ctx.fillText(`Caught ${state.dayCaught} fish · the day was worth $${state.dayValue}`, FIELD.width / 2, 336);
  if (state.bestCatch) {
    ctx.fillStyle = '#f5c542';
    ctx.fillText(`Best catch: ${state.bestCatch.name}, ${state.bestCatch.weightKg.toFixed(2)} kg ($${state.bestCatch.value})`, FIELD.width / 2, 376);
  }
  ctx.fillStyle = '#b9cdd6';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(`Coins in hand: ${state.coins} · Lifetime catch: ${state.caughtCount}`, FIELD.width / 2, 416);
  ctx.fillText('The quay shop (B) turns a good day into better tackle.', FIELD.width / 2, 446);
  ctx.fillStyle = '#f5c542';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(`Click or press Space for Day ${state.day + 1}`, FIELD.width / 2, 500);
  ctx.textAlign = 'left';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(state) {
      const pal = paletteAt(state.minutes);
      drawSky(ctx, state, pal);
      drawWater(ctx, state, pal);
      drawSpotDressing(ctx, state, pal);
      drawShadows(ctx, state);
      const tip = drawAngler(ctx, state);
      drawLineAndFish(ctx, state, tip);
      drawHeader(ctx, state);
      drawLog(ctx, state);
      if (state.phase === PHASE_CHARGING) drawPowerBar(ctx, state);
      if (state.phase === PHASE_FIGHT && state.fight) drawTensionBar(ctx, state);
      if (state.phase === PHASE_CAUGHT && state.banner) drawCaughtBanner(ctx, state);
      drawMessage(ctx, state);
      if (state.phase === PHASE_TITLE) drawTitle(ctx, state, pal);
      if (state.phase === PHASE_SHOP) drawShop(ctx, state);
      if (state.phase === PHASE_DAYEND) drawDayEnd(ctx, state);
    },
  };
}
