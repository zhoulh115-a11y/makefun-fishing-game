// The fish of Heron Cove: ten original species, each with its own water, hour,
// depth, temper and price. `pattern` and the two colours are how render.js paints
// the fish, so a species reads as itself the moment it breaks the surface.
//
// spots: which of spots.js's spots hold it. hours: [from, to) in day minutes it
// feeds. zones: cast distance bands it haunts — 0 near, 1 mid, 2 far.
// strength: how hard it runs in the fight. weightKg: the plausible range a
// specimen is rolled from, skewed small; pricePerKg is what the quay pays.

export const SPECIES = [
  {
    id: 'puddle-minnow', name: 'Puddle Minnow', rarity: 0,
    body: '#b8c4a8', belly: '#e8ecd9', pattern: 'plain',
    lengthM: 0.14, weightKg: [0.05, 0.3], pricePerKg: 6, strength: 0.25,
    spots: ['shallows'], hours: [360, 1110], zones: [0, 1],
    note: 'Bold as brass. Bites anything, worth almost nothing.',
  },
  {
    id: 'sunscale-perch', name: 'Sunscale Perch', rarity: 0,
    body: '#e0a83c', belly: '#f7e3ae', pattern: 'stripes',
    lengthM: 0.26, weightKg: [0.2, 1.1], pricePerKg: 11, strength: 0.4,
    spots: ['shallows', 'jetty'], hours: [420, 1020], zones: [0, 1],
    note: 'Flashes gold over the reed beds on bright mornings.',
  },
  {
    id: 'bramble-trout', name: 'Bramble Trout', rarity: 1,
    body: '#7d8f5a', belly: '#d9dfc2', pattern: 'spots',
    lengthM: 0.38, weightKg: [0.4, 2.2], pricePerKg: 17, strength: 0.6,
    spots: ['shallows', 'jetty'], hours: [360, 660], zones: [1, 2],
    note: 'A dawn fish. Holds under the bramble shade and darts.',
  },
  {
    id: 'harbour-mudcat', name: 'Harbour Mudcat', rarity: 1,
    body: '#6b5a49', belly: '#a68f6f', pattern: 'whiskers',
    lengthM: 0.5, weightKg: [0.8, 3.6], pricePerKg: 13, strength: 0.7,
    spots: ['jetty', 'channel'], hours: [900, 1110], zones: [1, 2],
    note: 'Comes up from the mud at dusk, slow and stubborn.',
  },
  {
    id: 'silver-darter', name: 'Silver Darter', rarity: 1,
    body: '#c9d6dd', belly: '#f2f6f7', pattern: 'plain',
    lengthM: 0.3, weightKg: [0.3, 1.4], pricePerKg: 19, strength: 0.85,
    spots: ['jetty', 'channel'], hours: [600, 960], zones: [2],
    note: 'All speed. Hits far casts and runs before you blink.',
  },
  {
    id: 'kelp-bass', name: 'Kelp Bass', rarity: 2,
    body: '#3f6b4f', belly: '#9db894', pattern: 'banded',
    lengthM: 0.46, weightKg: [0.7, 3.1], pricePerKg: 24, strength: 0.8,
    spots: ['channel'], hours: [480, 1080], zones: [1, 2],
    note: 'Ambushes from the kelp in the deep channel.',
  },
  {
    id: 'ember-koi', name: 'Ember Koi', rarity: 2,
    body: '#d96f32', belly: '#f6c177', pattern: 'spots',
    lengthM: 0.44, weightKg: [0.6, 2.8], pricePerKg: 31, strength: 0.65,
    spots: ['shallows'], hours: [1020, 1110], zones: [0, 1],
    note: 'Drifts up at last light like a coal coming to the surface.',
  },
  {
    id: 'moon-eel', name: 'Moon Eel', rarity: 3,
    body: '#4a4a72', belly: '#8d8db4', pattern: 'eel',
    lengthM: 0.85, weightKg: [0.9, 3.9], pricePerKg: 38, strength: 0.9,
    spots: ['channel'], hours: [360, 480], zones: [2],
    note: 'Only in the blue hour before the sun is properly up.',
  },
  {
    id: 'storm-ray', name: 'Storm Ray', rarity: 3,
    body: '#5d6d7e', belly: '#c3ced6', pattern: 'ray',
    lengthM: 0.9, weightKg: [1.8, 6.5], pricePerKg: 34, strength: 1,
    spots: ['channel'], hours: [720, 1110], zones: [2],
    note: 'A flat shadow that tows the line like a kite in a gale.',
  },
  {
    id: 'gilded-old-king', name: 'The Gilded Old King', rarity: 4,
    body: '#c9971f', belly: '#f3d97b', pattern: 'crowned',
    lengthM: 0.72, weightKg: [2.5, 7.5], pricePerKg: 60, strength: 1.15,
    spots: ['jetty'], hours: [390, 450], zones: [2],
    note: 'One old monster under the jetty, seen only at first light.',
  },
];

export function speciesById(id) {
  return SPECIES.find((fish) => fish.id === id) ?? SPECIES[0];
}

/** Which species could take a lure here, now, at this distance band. */
export function candidatesFor(spotId, minutes, zone) {
  return SPECIES.filter(
    (fish) => fish.spots.includes(spotId) && minutes >= fish.hours[0] && minutes < fish.hours[1] && fish.zones.includes(zone),
  );
}

/**
 * Roll which species takes the lure from the candidates: common fish dominate,
 * and every lure level the angler owns tilts the table toward the rare ones.
 */
export function rollSpecies(rng, candidates, lureLevel) {
  if (candidates.length === 0) return null;
  let total = 0;
  const weights = candidates.map((fish) => {
    const base = [100, 55, 26, 11, 4][fish.rarity];
    const tilted = base * (fish.rarity > 0 ? 1 + 0.45 * lureLevel * fish.rarity : 1);
    total += tilted;
    return tilted;
  });
  let roll = rng.next() * total;
  for (let index = 0; index < candidates.length; index += 1) {
    roll -= weights[index];
    if (roll <= 0) return candidates[index];
  }
  return candidates[candidates.length - 1];
}

/** Roll a specimen's weight: most are modest, a few are the story you tell. */
export function rollWeight(rng, species) {
  const [low, high] = species.weightKg;
  const skew = Math.pow(rng.next(), 1.7);
  return Math.round((low + (high - low) * skew) * 100) / 100;
}

/** What the quay pays for a fish of this species and weight, in coins. */
export function fishValue(species, weightKg) {
  return Math.max(1, Math.round(weightKg * species.pricePerKg));
}
