// The quay shop's tackle. Each item has three levels above the battered gear
// the day starts with; buying is instant and the upgrade is felt in the cast,
// the fight or the fish table. Coins come only from selling the catch, so the
// shop is the day's worth made visible: a good morning buys a better rod.

export const GEAR = [
  {
    id: 'rod', name: 'Rod', levels: ['Bent Sapling Rod', 'Cedar Shore Rod', 'Alder Fly Rod', 'Skyline Carbon Rod'],
    prices: [0, 45, 110, 240],
    effect: 'Longer casts and a faster, steadier reel.',
  },
  {
    id: 'line', name: 'Line', levels: ['Frayed Twine', 'Hemp Line', 'Braided Line', 'Harbour Silk Line'],
    prices: [0, 40, 100, 210],
    effect: 'Holds snap tension longer before it parts.',
  },
  {
    id: 'lure', name: 'Lure', levels: ['Tin Spoon', 'Painted Minnow Lure', 'Feather Dancer Lure', 'Lantern Glow Lure'],
    prices: [0, 50, 120, 260],
    effect: 'Rare fish find it harder to ignore.',
  },
  {
    id: 'charm', name: 'Fishfinder Charm', levels: ['None', 'Glass Bead', 'Brass Bell Charm', 'Tide Pearl Charm'],
    prices: [0, 35, 90, 190],
    effect: 'Bites read earlier: a wider window to set the hook.',
  },
];

export function gearById(id) {
  return GEAR.find((item) => item.id === id) ?? GEAR[0];
}

/** Cost of the next level of an item, or null when it is fully upgraded. */
export function nextPrice(item, ownedLevel) {
  return ownedLevel + 1 < item.prices.length ? item.prices[ownedLevel + 1] : null;
}
