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
  const state = { level, size, blocked, items, rules: new Set(level.rules),
    placements: new Map(), parked: new Map(), history: [], source: null };
  if (level.inbound) {
    const { size: crateSize, layout } = level.inbound;
    const source = createGame({ ...level, container:{ id:'crate',size:crateSize }, inbound:null,
      sideTable:null },catalogue);
    for (const { id,x,z,y,rotation,tipped } of layout) {
      if (!drop(source,id,x,z,rotation,tipped) || source.placements.get(id).y!==y) {
        throw new Error(`Invalid incoming stack in ${level.id}`);
      }
    }
    source.history.length = 0;
    state.source = source;
  }
  return state;
}

export function findItem(state, id) { return state.items[id]; }

function occupancy(state, except) {
  const occupied = new Map(state.blocked.map((cell) => [key(cell), -1]));
  for (const [id, placement] of state.placements) {
    if (id !== except) for (const cell of placement.cells) occupied.set(key(cell), id);
  }
  return occupied;
}

export function acceptsCargo(container, item, cells) {
  if (container.category && !item.tags.includes(container.category)) return false;
  if (!container.zones) return true;
  return container.zones.some(({ x,width,category }) => item.tags.includes(category) &&
    cells.every(([column]) => column>=x && column<x+width));
}

export function preview(state, id, x, z, rotation = 0, tipped = false) {
  return probe(state,id,x,z,rotation,tipped);
}

// Reuse one occupancy map while evaluating a batch of placements. Callers
// make a fresh probe after modifying the board.
export function placementProbe(state) {
  const occupied = occupancy(state);
  return (id,x,z,rotation=0,tipped=false) => probe(state,id,x,z,rotation,tipped,occupied);
}

// Valid for a single drag. Never reuse this snapshot for a drop or after a board change.
export function dragProbe(state,id,moving) {
  const occupied = occupancy(state,moving ? id : undefined);
  const poses = new Map();
  return (x,z,rotation,tipped) => {
    const key = rotation + (tipped ? 4 : 0);
    if (!poses.has(key)) poses.set(key,orient(state.items[id].item,rotation,tipped));
    return probe(state,id,x,z,rotation,tipped,occupied,moving,poses.get(key));
  };
}

function probe(state,id,x,z,rotation,tipped,occupied,moving = false,cachedPose) {
  const entry = findItem(state, id);
  if (!entry || (!moving && state.placements.has(id)) || !Number.isInteger(x) || !Number.isInteger(z)) return null;
  if (state.source?.placements.has(id)) return { kind:'rule', code:'incoming', reason:'Lift this item out of the incoming crate first.', cells:[] };
  if (tipped && state.level.world === 1) {
    return { kind: 'rule', code:'tip-locked', reason: 'Tipping unlocks after Morning Bento.', cells: [] };
  }
  const pose = cachedPose ?? orient(entry.item, rotation, tipped);
  if (!pose) return { kind: 'rule', code:'upright', reason: 'Keep this item upright.', cells: [] };
  const [width, depth, ceiling] = state.size;
  const [w, d] = pose.size;
  if (x < 0 || z < 0 || x + w > width || z + d > depth) {
    return { kind: 'blocked', code:'outside', reason: 'Move the whole item inside the box.',
      cells: placedCells(pose, [x, z, 0]).filter(([a,b])=>a<0 || b<0 || a>=width || b>=depth) };
  }
  occupied ??= occupancy(state);
  let y = ceiling;
  while (y > 0 && !placedCells(pose, [x, z, y - 1]).some((cell) => occupied.has(key(cell)))) y--;
  const cells = placedCells(pose, [x, z, y]);
  // A rejected piece stays on the blocking surface for the preview.
  if (y + pose.size[2] > ceiling) {
    if (ceiling===1) {
      const base = placedCells(pose,[x,z,0]);
      const blocked = base.filter(cell=>occupied.has(key(cell)));
      const cutout = blocked.some(cell=>occupied.get(key(cell))===-1);
      return {kind:'blocked',code:cutout?'cutout':'occupied',
        reason:cutout?'Keep the whole piece inside the rim.':'That space is taken. Try another gap.',
        cells:blocked.length ? blocked : base};
    }
    return { kind: 'blocked', code:'ceiling', reason: 'There is no room above these items.', cells };
  }
  const fail = (code,reason,affected=cells) => ({kind:'rule',code,reason,cells:affected});
  const container = state.level.container;
  if (!acceptsCargo(container,entry.item,cells)) {
    const category = container.category ?? entry.item.tags.find((tag) => ['dry','cold','fresh'].includes(tag));
    if (container.zones && category) {
      return fail('bay',`Use the ${category[0].toUpperCase() + category.slice(1)} bay for this item.`);
    }
    return fail('category',`Only ${category} cargo belongs in that crate.`);
  }
  if (y > 0) {
    const own = new Set(cells.map(key));
    const base = cells.filter(([a,b,c]) => !own.has(key([a,b,c-1])));
    const supports = base.map(([a,b,c]) => c === 0 ? -1 : occupied.get(key([a,b,c-1])))
      .filter((support) => support !== undefined);
    if (state.rules.has('support') && supports.length * 2 < base.length) {
      return fail('support','At least half the base needs support.',
        base.filter(([a,b,c])=>c>0 && !occupied.has(key([a,b,c-1]))));
    }
    const hasTag = (id, tag) => state.items[id]?.item.tags.includes(tag);
    if (state.rules.has('fragile') && supports.some((id) => hasTag(id, 'fragile'))) {
      return fail('fragile','Keep the space above fragile items clear.');
    }
    if (state.rules.has('heavy') && entry.item.tags.includes('heavy') &&
        supports.some((id) => id >= 0 && !hasTag(id, 'heavy'))) {
      return fail('heavy','Heavy items need the floor or another heavy item.');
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

export function liftBlocker(state, id) {
  const placement = state.placements.get(id);
  if (!placement) return undefined;
  const occupied = occupancy(state, id);
  // An overhanging piece in a higher layer also blocks a vertical lift.
  for (const [x, z, y] of placement.cells) {
    for (let above = y + 1; above < state.size[2]; above++) {
      const blocker = occupied.get(key([x, z, above]));
      if (blocker !== undefined) return blocker;
    }
  }
}

export function canLift(state, id) {
  return state.placements.has(id) && liftBlocker(state, id) === undefined;
}

export function previewMove(state, id, x, z, rotation = 0, tipped = false) {
  if (!canLift(state, id)) return null;
  return probe(state,id,x,z,rotation,tipped,occupancy(state,id),true);
}

export function movePlaced(state, id, x, z, rotation = 0, tipped = false) {
  const placement = previewMove(state,id,x,z,rotation,tipped);
  if (placement?.kind !== 'fit') return false;
  const previous = state.placements.get(id);
  if (previous.x === x && previous.z === z && previous.y === placement.y &&
      previous.rotation === rotation && previous.tipped === tipped) return false;
  state.placements.set(id, placement);
  state.history.push({ type:'move', id, placement, previous });
  return true;
}

export function lift(state, id) {
  if (state.level.sideTable) return park(state, id);
  if (!canLift(state, id)) return false;
  const placement = state.placements.get(id);
  state.placements.delete(id);
  state.history.push({ type: 'lift', id, placement });
  return true;
}

// The table reserves the whole horizontal footprint, including overhangs.
function parkingSpot(state, pose) {
  const size = state.level.sideTable;
  if (!size) return null;
  const used = new Set([...state.parked.values()].flatMap(({ cells }) => cells.map(key)));
  for (let z = 0; z <= size[1] - pose.size[1]; z++) {
    for (let x = 0; x <= size[0] - pose.size[0]; x++) {
      const cells = placedCells(pose, [x,z,0]).map(([a,b]) => [a,b,0]);
      if (cells.every((cell) => !used.has(key(cell)))) return { x,z,cells };
    }
  }
  return null;
}

function moveToTable(state, board, id, type) {
  if (!board || !canLift(board,id)) return false;
  const placement = board.placements.get(id);
  const spot = parkingSpot(state,placement.pose);
  if (!spot) return false;
  board.placements.delete(id);
  state.parked.set(id,spot);
  state.history.push({ type,id,placement });
  return true;
}

export function park(state, id) {
  return moveToTable(state,state,id,'park');
}

export function unpack(state, id) {
  return moveToTable(state,state.source,id,'unpack');
}

export function canUnpack(state, id) {
  return !!(state.source && canLift(state.source,id) &&
    parkingSpot(state,state.source.placements.get(id).pose));
}

export function undo(state) {
  const action = state.history.pop();
  if (!action) return false;
  if (action.type === 'drop') {
    state.placements.delete(action.id);
    if (action.parked) state.parked.set(action.id, action.parked);
  } else if (action.type === 'move') {
    state.placements.set(action.id, action.previous);
  } else {
    state.parked.delete(action.id);
    const board = action.type==='unpack' ? state.source : state;
    board.placements.set(action.id,action.placement);
  }
  return action;
}

export const complete = (state) => state.placements.size === state.items.length;


export function touches(a, b) {
  if (!a || !b) return false;
  return a.cells.some((from) => b.cells.some((to) =>
    from.reduce((distance, value, axis) => distance + Math.abs(value - to[axis]), 0) === 1));
}

function sitsInOpening(placement, ring) {
  if (placement.cells.length !== 1) return false;
  const [x,z,y] = placement.cells[0];
  const surround = new Set(ring.cells.map(key));
  return [[x-1,z,y],[x+1,z,y],[x,z-1,y],[x,z+1,y]].every((cell) => surround.has(key(cell)));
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
      case 'inside': return matching(house.with).some((ring) => sitsInOpening(placement, ring));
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
