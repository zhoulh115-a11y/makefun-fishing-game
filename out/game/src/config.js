// Shared numbers for Heron Cove: the field, the day clock and the fight tuning.
// Everything else reads these, so the feel of the game can be tuned in one place.

export const FIELD = { width: 1280, height: 800 };

/** The waterline's y in field pixels; above it is sky and dock, below it is the cove. */
export const SURFACE_Y = 300;
/** The cove floor's y; the lure rests a little above it when it sinks out. */
export const FLOOR_Y = 742;

/** Fixed step the world advances in, seconds. */
export const STEP = 1 / 60;

/** The fishing day runs 06:00 to 18:30, in minutes from midnight. */
export const DAY_START = 6 * 60;
export const DAY_END = 18 * 60 + 30;
/** Minutes of day clock one full cast cycle (cast, wait, fight) tends to cost. */
export const CAST_MINUTES = 26;

/** Local-storage key for the angler's lifetime best day. */
export const BEST_KEY = 'heron-cove-best-day-v1';

/** Fight tuning: tension is 0..100, the green band is where a fish tires. */
export const TENSION = {
  reelRise: 34, // tension gained per second while reeling against a calm fish
  decay: 30, // tension lost per second while the reel is still
  greenLow: 25,
  greenHigh: 82,
  snapLine: 97, // at or above this the strain clock runs
  snapSeconds: 0.8, // how long the line can sit at snap tension before it parts
  slackSeconds: 3.2, // how long a hooked fish may sit almost untroubled before it shakes free
  reelSpeed: 3.1, // metres per second the fish is drawn in while tension is in the green
  runSpeed: 2.4, // metres per second a fresh fish gains when it runs
};

/** Rarity tiers, weakest first; the index doubles as a rough value and glory weight. */
export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLOURS = ['#cfd8dc', '#7fd08a', '#6db3e8', '#c39bf0', '#f5c542'];
