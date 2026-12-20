import { cafeProps } from './cafe.js';
import { travel } from './travel.js';
/**
 * The Phase 0 catalogue is also the art checker’s source. Coordinates and
 * extents share the same order: [width/X, depth/Z, height/Y].
 */
export const catalogueURL = new URL('./catalogue.json', import.meta.url);
const materials = new Set(['soft', 'paper', 'wood', 'glass']);
const categories = new Set(['cold', 'dry', 'fresh']);
const tags = new Set(['fragile', 'heavy', 'upright', ...categories]);
const names = {
  onigiri: 'Onigiri', cheese: 'Cheese', muffin: 'Muffin', yoghurt: 'Yoghurt',
  apple: 'Apple', sandwich: 'Sandwich', carrots: 'Carrot sticks', granola: 'Granola',
  grapes: 'Grapes', banana: 'Banana', wrap: 'Wrap', cookiebox: 'Cookies',
  sushi: 'Maki tray', croissant: 'Croissant', pretzel: 'Pretzel', juice: 'Juice',
  fried_egg: 'Fried egg', doughnut: 'Doughnut',
  eggs: 'Egg carton', cupcakes: 'Cupcakes', milk: 'Milk', melon: 'Melon',
  jam: 'Jam', butter: 'Butter', wedge: 'Cheese wedge', soda: 'Soda', pickles: 'Pickles',
  lettuce: 'Lettuce', carrotbag: 'Bag of carrots', leftovers: 'Leftovers', ketchup: 'Ketchup', cereal: 'Cereal',
  c_bread: 'Bread crate', c_eggs: 'Egg tray', c_icecream: 'Ice cream', c_honey: 'Honey',
  c_chilli: 'Chilli sack', c_cheese: 'Cheese wheel', c_popcorn: 'Popcorn', c_lantern: 'Lantern box',
  c_milk: 'Bottled milk', c_melon: 'Depot melon', parcel_111: 'Small parcel', parcel_211: 'Long parcel',
  parcel_221: 'Square parcel', parcel_212: 'Tall parcel', parcel_322: 'Large parcel',
};

export function boxCells([width, depth, height]) {
  const cells = [];
  for (let y = 0; y < height; y++) {
    for (let z = 0; z < depth; z++) {
      for (let x = 0; x < width; x++) cells.push([x, z, y]);
    }
  }
  return cells;
}

function validateShape(id, limits, shape) {
  if (shape === null) return;
  if (!Array.isArray(shape) || !shape.length || shape.some((cell) =>
    !Array.isArray(cell) || cell.length !== 3 || cell.some((n, axis) =>
      !Number.isInteger(n) || n < 0 || n >= limits[axis]))) {
    throw new Error(`${id}: invalid [x,z,y] footprint`);
  }
  const all = new Set(shape.map(String));
  if (all.size !== shape.length ||
      limits.some((limit, axis) => !shape.some((cell) => cell[axis] === 0) ||
        !shape.some((cell) => cell[axis] === limit - 1))) {
    throw new Error(`${id}: footprint must be unique and match its declared extents`);
  }
  const connected = new Set();
  const open = [shape[0]];
  for (let i = 0; i < open.length; i++) {
    const cell = open[i];
    if (connected.has(String(cell))) continue;
    connected.add(String(cell));
    for (let axis = 0; axis < 3; axis++) {
      for (const step of [-1, 1]) {
        const next = [...cell];
        next[axis] += step;
        const key = String(next);
        if (all.has(key) && !connected.has(key)) open.push(next);
      }
    }
  }
  if (connected.size !== all.size) throw new Error(`${id}: disconnected footprint`);
}

export function validateCatalogue(entries) {
  for (const [id, entry] of Object.entries(entries)) {
    if (!Array.isArray(entry.cells) || entry.cells.length !== 3 ||
        entry.cells.some((n) => !Number.isInteger(n) || n < 1)) {
      throw new Error(`${id}: expected positive integer [w,d,h]`);
    }
    if (!materials.has(entry.material) || !Array.isArray(entry.tags) ||
        entry.tags.some((tag) => !tags.has(tag)) || new Set(entry.tags).size !== entry.tags.length ||
        entry.tags.filter((tag) => categories.has(tag)).length > 1) {
      throw new Error(`${id}: invalid material or rule tags`);
    }
    validateShape(id, entry.cells, entry.shape);
  }
  return entries;
}

export function parseCatalogue({ worlds, items }) {
  if (worlds?.[1]?.status !== 'prototype' || [2,3].some((world) =>
    worlds?.[world]?.status !== 'locked' || !Number.isInteger(worlds[world].revision) ||
    worlds[world].revision < 1)) {
    throw new Error('Expected the Phase 0 catalogue and versioned World 2/3 locks');
  }
  const entries = validateCatalogue(items);
  for (const [id, entry] of Object.entries(entries)) {
    const { world, milestone } = entry;
    if (!Number.isInteger(world) || !worlds[world] ||
        (world === 1 ? !['m1','m2'].includes(milestone) : milestone !== 'm3')) {
      throw new Error(`${id}: invalid world and asset milestone`);
    }
    const matches = entry.tags.filter((tag) => categories.has(tag));
    if (world === 3 && matches.length !== 1) {
      throw new Error(`${id}: Depot Dispatch requires exactly one category`);
    }
  }
  return entries;
}

export async function loadCatalogue() {
  const response = await fetch(catalogueURL);
  if (!response.ok) throw new Error(`Could not load the catalogue (${response.status}).`);
  return parseCatalogue(await response.json());
}

export const itemName = (id) => names[id] ?? cafeProps[id]?.[0] ?? travel[id]?.[0] ?? id;
