import { diner, dinerGoods, dinerRecipes } from './diner.js';
import { depot, depotGoods, depotRecipes } from './depot.js';

export const goods = {
  ...dinerGoods,
  ...depotGoods,
  flour: 'flour', dough: 'dough', bread: 'bread', toast:'toast', butter: 'butter',
  pastry: 'unbaked croissants', croissant: 'croissants', eggs: 'cake kits',
  batter: 'batter', cake_plain: 'plain cakes', cake: 'cakes',
};

export const recipes = {
  ...dinerRecipes,
  ...depotRecipes,
  mixer: [{ needs: ['flour'], output: 'dough', seconds: .78 }],
  oven: [
    { needs: ['dough'], output: 'bread', seconds: .94 },
    { needs: ['pastry'], output: 'croissant', seconds: 1.22 },
    { needs: ['batter'], output: 'cake_plain', seconds: 1.65 },
  ],
  pastry: [{ needs: ['butter', 'dough'], output: 'pastry', seconds: 1.1 }],
  cakeMix: [{ needs: ['eggs'], output: 'batter', seconds: 1.0 }],
  decorate: [{ needs: ['cake_plain'], output: 'cake', seconds: 1.24 }],
};

export const bakery = {
  id:'bakery',title:'Mabel’s Bakery',region:'Bakery Hills',owner:'Mabel Crumb',portrait:'mabel',
  start:{x:-4.7,z:-3.7},cashierPad:3,upgradePad:4,rushPad:12,lanePad:14,displayPad:18,
  cafePad:16,bonusTarget:310,
  guide:{
    bread:'Mix flour into dough. Bake it in an oven and stock a bread shelf.',
    croissant:'Take dough and butter to the pastry bench. Bake the pastries and fill the pastry shelf.',
    cake:'Take cake kits to the cake mixer. Bake the batter, decorate the plain cakes and fill the cake case.',
  },
  helpers:[
    {id:'stocker',role:'stock',pad:7,x:-4,z:-4},
    {id:'baker',role:'bake',pad:13,x:-2,z:-3},
    {id:'stocker2',role:'stock',pad:17,x:-4,z:-3},
  ],
  width: 14,
  depth: 20,
  speed: 5.8,
  movement: { acceleration: .63, braking: .82, deadZone: .075 },
  carryInterval: .13,
  initialCapacity: 6,
  orderInterval: 6.9,
  prices: { bread: 5, croissant: 16, cake: 37 },
  register: { x: -4.5, z: 6.4 },
  cash: { x: -3.6, z: 4.7 },
  cash2: { x: 2.85, z: 5.5 },
  register2: { x: 4.6, z: 6.7 },
  bin: { x: 6, z: 3.6 },
  door: { x: .1, z: 8.8 },
  decor: [
    { id: 'backroom_wall', x: -5.85, z: -1.35, until: 9 },
    { id: 'packing_corner', x: -5.25, z: .15, pad: 9 },
    { id: 'tuktuk_drop', x: -5.0, z: -11.3 },
    { id: 'cafe_table', x: 6.9, z: 7.9, pad: 16 },
    { id: 'window_display', x: -.66, z: 8.85, pad: 18 },
    { id: 'sign_mabels', x: .2, z: -9.57, pad: 19 },
  ],
  stations: [
    { id:'flour', model:'crate_flour', x:-5.0, z:-5.8, reach:[0,1.08], supply:'flour' },
    { id:'mixer', model:'mixer', x:-.7, z:-6.4, reach:[0,1.1], recipe:'mixer' },
    { id:'oven', model:'oven', x:4.3, z:-6.5, reach:[0,1.1], recipe:'oven' },
    { id:'shelf', model:'shelf_bread', x:4.9, z:-.2, reach:[-1.3,.25], sells:'bread', capacity:12 },
    { id:'shelf2', model:'shelf_bread', x:5.15, z:1.45, reach:[-1.35,.16], sells:'bread', capacity:12, pad:1 },
    { id:'oven2', model:'oven', x:4.6, z:-4.2, reach:[-1.55,0], recipe:'oven', speed:1.2, pad:2 },
    { id:'desk', model:'upgrade_desk', x:-4.9, z:2.65, reach:[1.4,0], desk:true, pad:4 },
    { id:'butter', model:'crate_butter', x:-3.25, z:-7.65, reach:[0,1], supply:'butter', pad:5 },
    { id:'pastry', model:'pastry_bench', x:.95, z:-7.9, reach:[0,1.25], recipe:'pastry', pad:5 },
    { id:'pastryShelf', model:'shelf_pastry', x:.85, z:3.05, reach:[0,1.16], sells:'croissant', capacity:12, pad:6 },
    { id:'oven3', model:'oven', x:-5.15, z:-3.75, reach:[1.48,0], recipe:'oven', speed:1.45, pad:8 },
    { id:'eggs', model:'crate_eggs', x:-5.6, z:-1.65, reach:[1.06,0], supply:'eggs', pad:10 },
    { id:'cakeMix', model:'cake_mixer', x:-5.45, z:1.35, reach:[1.14,0], recipe:'cakeMix', pad:10 },
    { id:'decorator', model:'decorating_bench', x:5.02, z:3, reach:[-1.42,.1], recipe:'decorate', pad:11 },
    { id:'cakeShelf', model:'cake_case', x:2.75, z:7.05, reach:[0,-1], sells:'cake', capacity:12, pad:12 },
    { id:'register2', model:'register', x:4.6, z:6.7, reach:[-1.4,0], pad:14 },
    { id:'mixer2', model:'mixer', x:-1.45, z:-8.1, reach:[0,.95], recipe:'mixer', speed:1.25, pad:15 },
  ],
  pads: [
    { title:'Second bread shelf', cost:5, x:-.3, z:2.5 },
    { title:'Second oven', cost:20, x:2.8, z:-2.6 },
    { title:'Hire cashier', cost:38, x:-2.4, z:6.3 },
    { title:'Upgrade desk', cost:60, x:-2.9, z:1.1 },
    { title:'Pastry station', cost:95, x:-.9, z:-3.7 },
    { title:'Pastry shelf', cost:175, x:-.2, z:5.1 },
    { title:'Hire stocker', cost:295, x:-2.8, z:-1.5 },
    { title:'Third oven', cost:420, x:-3.55, z:-.5 },
    { title:'Open back room', cost:540, x:-2.8, z:.25 },
    { title:'Cake ingredients and mixer', cost:690, x:-2.8, z:-2.9 },
    { title:'Decorating bench', cost:890, x:2.45, z:1.53 },
    { title:'Cake case', cost:1150, x:2.18, z:4.4 },
    { title:'Hire baker', cost:1550, x:-1.2, z:5.1 },
    { title:'Second register', cost:2110, x:3.3, z:3.93 },
    { title:'Second mixer', cost:2850, x:-.5, z:-2.55 },
    { title:'Café tables', cost:4410, x:5, z:5.56 },
    { title:'Hire second stocker', cost:6030, x:-3.5, z:3.35 },
    { title:'Window display', cost:8010, x:.6, z:6.6 },
    { title:'Mabel’s Bakery sign', cost:11400, x:.1, z:7.78 },
  ],
};

export const shops={bakery,diner,depot};
export const shopOrder=Object.keys(shops);
export function shopFor(state) { return shops[state?.shopId] ?? bakery; }

export const breadSteps=[
  {id:'flour', label:'Pick up flour', detail:'Take flour from the Flour crate.', action:'pickup', item:'flour', station:'flour'},
  {id:'dough', label:'Mix flour into dough', detail:'Drop flour at a Mixer, then pick up dough.', action:'pickup', item:'dough', recipe:'mixer'},
  {id:'bake', label:'Bake dough into bread', detail:'Drop dough at an Oven, then pick up bread.', action:'pickup', item:'bread', recipe:'oven'},
  {id:'stock', label:'Stock a bread shelf', detail:'Take bread to a Bread shelf with room.', action:'drop', item:'bread', sells:'bread'},
  {id:'sale', label:'Make a bread sale', detail:'Wait for a shopper to pay at the register.'},
];
export const firstShiftSteps=[
  ...breadSteps,
  {id:'cash',label:'Collect your cash',detail:'Take the notes from the register. A hired cashier banks payments for you.'},
];
export const mabelRequest={count:4};

export const upgrades = {
  speed: { title: 'Walking speed', base: 38, max: 10 },
  capacity: { title: 'Tray capacity', base: 45, max: 10 },
  machine: { title: 'Machine speed', base: 52, max: 10 },
  magnet: { title: 'Cash pickup radius', base: 33, max: 10 },
  helperSpeed: { title: 'Helper speed', base: 90, max: 3 },
  helperCapacity: { title: 'Helper capacity', base: 100, max: 3 },
};

export function approach(station) {
  return { x: station.x + station.reach[0], z: station.z + station.reach[1] };
}
