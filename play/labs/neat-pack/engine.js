import { boxCells } from './catalogue.js';

const key = (cell) => cell.join(',');
const placedCells = (pose, [x, z, y]) => pose.cells.map(([a, b, c]) => [a + x, b + z, c + y]);
const yaw = [
  [[0, 1], [1, 1], [2, 1]],
  [[1, 1], [0, -1], [2, 1]],
  [[0, -1], [1, -1], [2, 1]],
  [[1, -1], [0, 1], [2, 1]],
];
const tipAxes = [[2, -1], [1, 1], [0, 1]];
const uprightAxes = yaw[0];

export function orient(item, rotation = 0, tipped = false) {
  if (tipped && item.tags.includes('upright')) return null;
  const turn = yaw[((rotation % 4) + 4) % 4];
  const tilt = tipped ? tipAxes : uprightAxes;
  const axes = turn.map(([axis, sign]) => [tilt[axis][0], tilt[axis][1] * sign]);
  const raw = (item.shape ?? boxCells(item.cells)).map((cell) =>
    axes.map(([axis, sign]) => sign * cell[axis] - (sign < 0 ? 1 : 0)));
  const minimum = axes.map((_, axis) => Math.min(...raw.map((cell) => cell[axis])));
  const cells = raw.map((cell) => cell.map((n, axis) => n - minimum[axis]));
  const size = axes.map((_, axis) => 1 + Math.max(...cells.map((cell) => cell[axis])));
  return { axes, minimum, size, cells };
}

export function createGame(level, catalogue) {
  const { size, blocked = [] } = level.container;
  const items = level.items.map((prop, id) => {
    if (!catalogue[prop]) throw new Error(`Missing catalogue item ${prop}`);
    return { id, prop, item: catalogue[prop] };
  });
  return { level, size, blocked, items, rules: new Set(level.rules),
    placements: new Map(), parked: new Map(), history: [] };
}

export function findItem(state, id) { return state.items[id]; }

function occupancy(state, except) {
  const occupied = new Map(state.blocked.map((cell) => [key(cell), -1]));
  for (const [id, placement] of state.placements) {
    if (id !== except) for (const cell of placement.cells) occupied.set(key(cell), id);
  }
  return occupied;
}

export function preview(state, id, x, z, rotation = 0, tipped = false) {
  const entry = findItem(state, id);
  if (!entry || state.placements.has(id) || !Number.isInteger(x) || !Number.isInteger(z)) return null;
  if (tipped && state.level.world === 1) {
    return { kind: 'rule', reason: 'Tipping unlocks after Morning Bento.', cells: [] };
  }
  const pose = orient(entry.item, rotation, tipped);
  if (!pose) return { kind: 'rule', reason: 'Keep this item upright.', cells: [] };
  const [width, depth, ceiling] = state.size;
  const [w, d] = pose.size;
  if (x < 0 || z < 0 || x + w > width || z + d > depth) {
    return { kind: 'blocked', reason: 'Move the whole item inside the box.',
      cells: placedCells(pose, [x, z, 0]) };
  }
  const occupied = occupancy(state);
  let y = ceiling;
  while (y > 0 && !placedCells(pose, [x, z, y - 1]).some((cell) => occupied.has(key(cell)))) y--;
  const cells = placedCells(pose, [x, z, y]);
  // A rejected piece stays on the blocking surface for the preview.
  if (y + pose.size[2] > ceiling) {
    return { kind: 'blocked', reason: 'There is no room above these items.', cells };
  }
  const fail = (reason) => ({ kind: 'rule', reason, cells });
  const category = state.level.container.category;
  if (category && !entry.item.tags.includes(category)) return fail(`Only ${category} cargo goes in this crate.`);
  if (y > 0) {
    const own = new Set(cells.map(key));
    const base = cells.filter(([a,b,c]) => !own.has(key([a,b,c-1])));
    const supports = base.map(([a,b,c]) => c === 0 ? -1 : occupied.get(key([a,b,c-1])))
      .filter((support) => support !== undefined);
    if (state.rules.has('support') && supports.length * 2 < base.length) {
      return fail('At least half the base needs support.');
    }
    const hasTag = (id, tag) => state.items[id]?.item.tags.includes(tag);
    if (state.rules.has('fragile') && supports.some((id) => hasTag(id, 'fragile'))) {
      return fail('Keep the space above fragile items clear.');
    }
    if (state.rules.has('heavy') && entry.item.tags.includes('heavy') &&
        supports.some((id) => id >= 0 && !hasTag(id, 'heavy'))) {
      return fail('Heavy items need the floor or another heavy item.');
    }
  }
  return { kind: 'fit', id, x, z, y, rotation, tipped, pose, cells };
}

export function drop(state, id, x, z, rotation = 0, tipped = false) {
  const result = preview(state, id, x, z, rotation, tipped);
  if (result?.kind !== 'fit') return false;
  const parked = state.parked.get(id);
  state.parked.delete(id);
  state.placements.set(id, result);
  state.history.push({ type: 'drop', id, placement: result, parked });
  return true;
}

export function canLift(state, id) {
  const placement = state.placements.get(id);
  if (!placement) return false;
  const occupied = occupancy(state, id);
  // An overhanging piece in a higher layer also blocks a vertical lift.
  return placement.cells.every(([x, z, y]) => {
    for (let above = y + 1; above < state.size[2]; above++) {
      if (occupied.has(key([x, z, above]))) return false;
    }
    return true;
  });
}

export function lift(state, id) {
  if (state.level.sideTable) return park(state, id);
  if (!canLift(state, id)) return false;
  const placement = state.placements.get(id);
  state.placements.delete(id);
  state.history.push({ type: 'lift', id, placement });
  return true;
}

// Depot boards can require an available side-table position before unpacking.
export function park(state, id) {
  const size = state.level.sideTable;
  if (!size || !canLift(state, id)) return false;
  const placement = state.placements.get(id);
  const used = new Set([...state.parked.values()].flatMap(({ cells }) => cells.map(key)));
  const { pose } = placement;
  for (let z = 0; z <= size[1] - pose.size[1]; z++) {
    for (let x = 0; x <= size[0] - pose.size[0]; x++) {
      const cells = placedCells(pose, [x,z,0]).map(([a,b]) => [a,b,0]);
      if (cells.some((cell) => used.has(key(cell)))) continue;
      state.placements.delete(id);
      state.parked.set(id, { x, z, cells });
      state.history.push({ type: 'park', id, placement });
      return true;
    }
  }
  return false;
}

export function undo(state) {
  const action = state.history.pop();
  if (!action) return false;
  if (action.type === 'drop') {
    state.placements.delete(action.id);
    if (action.parked) state.parked.set(action.id, action.parked);
  } else {
    state.parked.delete(action.id);
    state.placements.set(action.id, action.placement);
  }
  return action;
}

export const complete = (state) => state.placements.size === state.items.length;


export function touches(a, b) {
  if (!a || !b) return false;
  return a.cells.some((from) => b.cells.some((to) =>
    from.reduce((distance, value, axis) => distance + Math.abs(value - to[axis]), 0) === 1));
}

export function houseMet(state) {
  const house = state.level.house;
  if (!house) return false;
  const matching = (prop) => state.items.filter((entry) => entry.prop === prop)
    .map(({ id }) => state.placements.get(id)).filter(Boolean);
  const [width, depth] = state.size;
  const edge = ([x,z,y]) => y === 0 && (x === 0 || z === 0 || x === width-1 || z === depth-1);
  return matching(house.prop).some((placement) => {
    switch (house.type) {
      case 'edge': {
        const base = placement.cells.filter((cell) => cell[2]===0);
        return base.length>0 && base.every(edge);
      }
      case 'layer': return placement.y === house.layer;
      case 'touch': return matching(house.with).some((other) => other !== placement && touches(placement, other));
      default: return false;
    }
  });
}

export function tidyMet(state) {
  const group = state.level.group;
  if (!group) return false;
  const entries = state.items.filter(({ prop }) => group.includes(prop));
  return entries.some((a, index) => entries.slice(index + 1).some((b) =>
    group.every((prop) => prop === a.prop || prop === b.prop) &&
    touches(state.placements.get(a.id), state.placements.get(b.id))));
}

export function score(state) {
  const packed = complete(state);
  const house = packed && houseMet(state);
  const tidy = packed && tidyMet(state);
  return { packed, house, tidy, stars: Number(packed) + Number(house) + Number(tidy) };
}
