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
  const state = { level, size, blocked, items, placements: new Map(), history: [] };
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

export function preview(state, id, x, z, rotation = 0, tipped = false) {
  const entry = findItem(state, id);
  if (!entry || state.placements.has(id) || !Number.isInteger(x) || !Number.isInteger(z)) return null;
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
  return { kind: 'fit', id, x, z, y, rotation, tipped, pose, cells };
}

export function drop(state, id, x, z, rotation = 0, tipped = false) {
  const result = preview(state, id, x, z, rotation, tipped);
  if (result?.kind !== 'fit') return false;
  state.placements.set(id, result);
  state.history.push({ type: 'drop', id, placement: result });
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
  if (!canLift(state, id)) return false;
  const placement = state.placements.get(id);
  state.placements.delete(id);
  state.history.push({ type: 'lift', id, placement });
  return true;
}

export function undo(state) {
  const action = state.history.pop();
  if (!action) return false;
  if (action.type === 'drop') state.placements.delete(action.id);
  else state.placements.set(action.id, action.placement);
  return action;
}

export const complete = (state) => state.placements.size === state.items.length;
