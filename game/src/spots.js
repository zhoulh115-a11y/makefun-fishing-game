// The three places to fish at Heron Cove. A spot is more than a backdrop: it
// sets how far a cast can reach, which water the lure lands in, and how the
// scene is dressed (reeds, jetty piles, open channel). Keys 1/2/3 or a click
// on the spot tabs move the angler between them while the line is in.

export const SPOTS = [
  {
    id: 'shallows', name: 'The Shallows', key: '1',
    blurb: 'Reed beds and warm knee-deep water. Easy fish, honest prices.',
    maxCastM: 22, hue: 96, dress: 'reeds',
  },
  {
    id: 'jetty', name: 'The Old Jetty', key: '2',
    blurb: 'Off the end of the piles. A bit of everything, and one old king.',
    maxCastM: 34, hue: 205, dress: 'jetty',
  },
  {
    id: 'channel', name: 'The Deep Channel', key: '3',
    blurb: 'Cold green depths past the marker buoy. Rare fish, hard fights.',
    maxCastM: 46, hue: 168, dress: 'buoy',
  },
];

export function spotById(id) {
  return SPOTS.find((spot) => spot.id === id) ?? SPOTS[0];
}

/** Distance band of a cast: 0 near, 1 mid, 2 far — species care which. */
export function zoneFor(distanceM, spot) {
  const share = distanceM / spot.maxCastM;
  if (share < 0.38) return 0;
  if (share < 0.72) return 1;
  return 2;
}
