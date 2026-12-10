// Bakery Hills Harvest Fair, district 1 (greybox). x runs left to right and z
// runs towards the camera. prop = [type, x, z, degrees, scale].
// dims = width, depth, height, used for footprints and the cover estimate.
export const PROP_DIMS = {
  cottage: [3.7, 2.4, 3], tent: [4.3, 3, 2.35], stall: [2.2, 1.3, 1.7], tree: [1.35, 1.3, 1.95], bandstand: [3.2, 2.6, .34],
  hay: [.95, .6, .55], fence: [2, .12, .5], barrel: [.5, .5, .6], crate: [.55, .55, .5], lamp: [.2, .2, 1.7],
  bush: [.9, .6, .55], pumpkin: [.5, .5, .38], table: [1.5, .65, .48], well: [1.1, 1.1, 1.25],
  sheep: [.75, .5, .6], tractor: [1.7, 1.1, 1.25], pie: [.62, .62, .6],
};
export const BAKERY_HILLS = {
  id: 'bakery-hills', name: 'Bakery Hills Harvest Fair', seed: 4021, free: true,
  bounds: { x0: -14, x1: 14, z0: -9, z1: 9 },
  paths: [[0, -4.9, 28, 1.6], [0, 1.2, 28, 1.7], [-3.2, 0, 1.6, 18], [3.6, 0, 1.6, 18]],
  props: [
    ['cottage', -11.2, -7.4, 0, 1], ['cottage', -6.6, -7.6, 0, 1], ['cottage', 11, -7.4, 0, 1], ['tent', 6.4, -7.2, 0, 1],
    ['bandstand', .2, -1.6, 0, 1], ['well', -8, -1.1, 0, 1],
    ['stall', -11.2, -3.2, 0, 1], ['stall', -5.6, -3.2, 0, 1], ['stall', 5.9, -3.2, 0, 1], ['stall', 8.8, -3.2, 0, 1], ['stall', 11.7, -3.2, 0, 1],
    ['stall', -10.6, 3.2, 0, 1], ['stall', -7.4, 3.2, 0, 1], ['stall', 6.2, 3.1, 0, 1],
    ['tree', -13.3, -5, 0, 1], ['tree', -13.1, .1, 0, 1.1], ['tree', -13.2, 5.4, 0, 1], ['tree', 13.2, -.2, 0, 1.1], ['tree', 13.2, 3.4, 0, 1],
    ['tree', -1, -7.9, 0, 1], ['tree', 1.8, -8, 0, 1.1], ['tree', -9.8, 7.4, 0, 1], ['tree', -6.4, 6.4, 0, 1.1], ['tree', -12, 8, 0, 1], ['tree', -7.9, 8.2, 0, .9], ['tree', 4.8, 8.1, 0, 1],
    ['hay', -1.2, 4.4, 0, 1], ['hay', -.2, 4.7, 20, 1], ['hay', .8, 4.3, 0, 1], ['hay', 1.8, 6.6, 90, 1], ['hay', -1.5, 7, 0, 1],
    ['fence', 7.2, 5.3, 0, 1], ['fence', 9.2, 5.3, 0, 1], ['fence', 11.2, 5.3, 0, 1], ['fence', 6.2, 6.3, 90, 1], ['fence', 12.2, 6.3, 90, 1], ['fence', 6.2, 7.6, 90, 1], ['fence', 12.2, 7.6, 90, 1],
    ['fence', -12.4, -1.4, 0, 1], ['fence', -10.4, -1.4, 0, 1],
    ['barrel', -4.6, 2.9, 0, 1], ['barrel', 8, 3.2, 0, 1], ['barrel', -13, -2.6, 0, 1], ['crate', 4.6, 3.4, 0, 1], ['crate', 5, 2.6, 25, 1], ['crate', -8.9, 3.5, 0, 1],
    ['lamp', -4.4, -4, 0, 1], ['lamp', 4.8, -4, 0, 1], ['lamp', -4.3, 2.1, 0, 1], ['lamp', 4.7, 2.1, 0, 1],
    ['bush', -2.2, -8.2, 0, 1], ['bush', 9, -8, 0, 1], ['bush', 13.2, -5.5, 0, 1], ['bush', -13, 3, 0, 1], ['bush', 2.5, 8.3, 0, 1],
    ['pumpkin', 11, 1.1, 0, 1], ['pumpkin', 11.6, 2.4, 0, 1.2], ['pumpkin', 10.2, 3, 0, 1], ['pumpkin', 9.6, 2.2, 0, .9],
    ['table', -5.6, -1.2, 0, 1], ['table', 6.9, -.9, 0, 1], ['table', 10.2, -.9, 0, 1],
  ],
  gags: [
    { id: 'sheep', prop: ['sheep', 9.2, 6.7, 20, 1], line: 'Baaa!' },
    { id: 'tractor', prop: ['tractor', -10.4, 5.6, 25, 1], line: 'Pop! Pop! BANG!' },
    { id: 'pie', prop: ['pie', -2, -3.4, 0, 1], line: 'Fsssss… still hot!' },
  ],
  stage: { y: .34, spots: [[-.7, -2.2], [.2, -2.4], [1.1, -2.2], [-.3, -1.4], [.8, -1.4]] },
};
// Target counts and difficulty bands per hunt (score is 0 easy to 1 hard).
export const HUNTS = {
  1: { cast: 4, story: 2, animal: 1, object: 1, band: [0, .34], minVisible: .78 },
  2: { cast: 4, story: 4, animal: 2, object: 2, band: [.2, .52], minVisible: .62 },
  3: { cast: 4, story: 4, animal: 2, object: 2, band: [.2, .52], minVisible: .62 },
  4: { cast: 6, story: 5, animal: 2, object: 2, band: [.36, .8], minVisible: .58 },
};
HUNTS.daily = HUNTS[2]; HUNTS.shuffle = HUNTS[2];
