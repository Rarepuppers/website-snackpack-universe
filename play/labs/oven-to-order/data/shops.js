export const bakery = {
  width: 14,
  depth: 20,
  speed: 5.8,
  carryInterval: .13,
  initialCapacity: 6,
  orderInterval: 8.5,
  salePrice: 5,
  register: { x: -4.4, z: 5.8 },
  cash: { x: -3.6, z: 3.9 },
  bin: { x: 4.8, z: 3.4 },
  door: { x: .1, z: 8.8 },
  stations: [
    { id: 'flour', model: 'crate_flour', x: -4.8, z: -5.9, reach: [0, 1.1], output: 'flour' },
    { id: 'mixer', model: 'mixer', x: -.7, z: -6.4, reach: [0, 1.1], input: 'flour', output: 'dough', cycle: .78 },
    { id: 'oven', model: 'oven', x: 4.3, z: -6.1, reach: [0, 1.1], input: 'dough', output: 'bread', cycle: .94 },
    { id: 'shelf', model: 'shelf_bread', x: 4.5, z: -.5, reach: [0, 1.1], input: 'bread', capacity: 12 },
    { id: 'shelf2', model: 'shelf_bread', x: 4.5, z: 1.3, reach: [-1.4, 0], input: 'bread', capacity: 12, pad: 1 },
    { id: 'oven2', model: 'oven', x: 4.4, z: -3.8, reach: [-1.4, 0], input: 'dough', output: 'bread', cycle: .78, pad: 2 },
    { id: 'oven3', model: 'oven', x: -4.6, z: -3.4, reach: [1.45, 0], input: 'dough', output: 'bread', cycle: .63, pad: 8 },
  ],
  pads: [
    { title: 'Bread shelf', cost: 5, x: -.3, z: 2.5 },
    { title: 'Second oven', cost: 20, x: 2.8, z: -2.6 },
    { title: 'Hire cashier', cost: 38, x: -2.4, z: 6.3 },
    { title: 'Bigger tray', cost: 55, x: -2.9, z: 1.1 },
    { title: 'Faster mixer', cost: 80, x: -.9, z: -3.7 },
    { title: 'Bakery sign', cost: 110, x: -.2, z: 5.1 },
    { title: 'Hire stocker', cost: 145, x: -2.8, z: -1.5 },
    { title: 'Third oven', cost: 175, x: -4.6, z: -.8 },
  ],
};

export function approach(station) {
  return { x: station.x + station.reach[0], z: station.z + station.reach[1] };
}
