// Bakery Hills Harvest Fair. x runs left to right and z
// runs towards the camera. prop = [type, x, z, degrees, scale].
// dims = width, depth, height, used for footprints and the cover estimate.
export const PROP_DIMS = {
  cottage: [3.7, 2.5, 3], tent: [4.3, 3, 2.35], stall: [2.2, 1.3, 1.7], tree: [1.35, 1.35, 1.95], bandstand: [3.2, 2.6, .34],
  hay: [.95, .6, .55], fence: [2, .12, .5], barrel: [.5, .5, .6], crate: [.55, .55, .5], lamp: [.2, .2, 1.7],
  bush: [.9, .6, .55], pumpkin: [.5, .5, .38], table: [1.5, .65, .48], well: [1.12, 1.16, 1.64],
  sheep: [.92, .54, .65], tractor: [2.1, 1.15, 1.25], pie: [.62, .62, .6],
  bench: [.89,.34,.54], flowerbox: [.66,.4,.4], scarecrow: [.73,.35,1.04],
  banner: [1.35, .34, 1.28], apples: [.56, .54, .59], duckpond: [1.1, .91, .4], pinwheel: [.64, .45, 1.1], bell: [.62, .52, 1.15],
};
export const DISTRICTS = [
  { name: 'Village green', count: 300, budget: 160000, bounds: { x0: -9, x1: 8, z0: -6.5, z1: 6 }, start: [0, 0] },
  { name: 'The orchard', count: 400, budget: 190000, bounds: { x0: -14, x1: 8, z0: -9, z1: 6 }, start: [-7, -3] },
  { name: 'Barn and pens', count: 500, budget: 220000, bounds: { x0: -14, x1: 13.5, z0: -9, z1: 8 }, start: [7, 4] },
  { name: 'Judging tent', count: 600, budget: 250000, bounds: { x0: -14, x1: 14, z0: -9, z1: 9 }, start: [3, -4] },
];
export const BAKERY_HILLS = {
  id: 'bakery-hills', name: 'Bakery Hills Harvest Fair', seed: 4021, free: true,
  bounds: DISTRICTS[3].bounds,
  districts: DISTRICTS,
  // Ground-colour details add visual landmarks without occluding targets.
  paving: [
    ...Array.from({length:32},(_,i)=>[-13.1+i*.84,-4.9,.75]),
    ...Array.from({length:32},(_,i)=>[-13.1+i*.84,1.2,.75]),
    ...Array.from({length:20},(_,i)=>[-3.2,-8.3+i*.87,.79]),
    ...Array.from({length:20},(_,i)=>[3.6,-8.3+i*.87,.79]),
  ],
  meadow: Array.from({length:34},(_,i)=>[
    -12.7+(i*3.17)%25.4, -8+(i*4.39)%16, .5+(i%4)*.16,
  ]),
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
    ['bench', -1.2, -3.5, 0, 1], ['bench', 3.5, -.9, 90, 1], ['bench', -5.2, 3.7, 0, 1],
    ['bench', -10.6, -2.3, 0, 1], ['bench', 10.5, -4.4, 0, 1],
    ['flowerbox', -6.4, -5.9, 0, 1], ['flowerbox', -4.8, -5.9, 0, 1], ['flowerbox', -1.9, -2.7, 0, 1],
    ['flowerbox', 1.9, -2.7, 0, 1], ['flowerbox', 7.6, -6.25, 0, 1], ['flowerbox', 9.3, -6.25, 0, 1],
    ['scarecrow', -9.2, 6.5, 15, 1], ['scarecrow', 12.7, 1.5, -15, 1],
    ['tree', -11.5, -5.9, 0, .87], ['tree', -12.7, -6.9, 0, .94], ['tree', -9.4, -6.2, 0, .95],
    ['hay', 8, 6, 15, .85], ['hay', 10.1, 7.1, 0, 1], ['hay', 11, 7.1, 0, .75],
    ['pumpkin', 11.4, 3.55, 0, .85], ['pumpkin', 12.05, 3.7, 0, .9], ['pumpkin', 11.8, 4.25, 0, 1.08],
  ],
  gags: [
    { id: 'banner', prop: ['banner', 1.6, -4.8, 0, 1], line: 'Up goes the bunting!' },
    { id: 'apples', prop: ['apples', -10, -5.5, 0, 1], line: 'An apple for the road!' },
    { id: 'duckpond', prop: ['duckpond', -6.8, 1.3, 0, 1], line: 'Quack, quack, splash!' },
    { id: 'pinwheel', prop: ['pinwheel', 12, 5, 0, 1], line: 'Round and round!' },
    { id: 'bell', prop: ['bell', 5.2, -6.6, 0, 1], line: 'Ding! The pies are ready.' },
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
  4: { cast: 6, story: 5, animal: 2, object: 2, band: [.36, .8], minVisible: .55 },
};
HUNTS.daily = HUNTS[2]; HUNTS.shuffle = HUNTS[2];
HUNTS.tour = {cast:6,story:15,animal:6,object:3,band:[.22,.77],minVisible:.68};
