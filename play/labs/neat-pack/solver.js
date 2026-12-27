import { acceptsCargo, canUnpack, drop, lift, orient, preview, score } from './engine.js';

const inputCache = new WeakMap();

function cellMasks(state) {
  const [w, d, h] = state.size;
  const bit = (x, z, y) => 1n << BigInt(x + w * (z + d * y));
  const mask = (cells) => cells.reduce((sum, cell) => sum | bit(...cell), 0n);
  const blockers = mask(state.blocked);
  const all = (1n << BigInt(w*d*h)) - 1n;
  const encode = (cells) => {
    let above = 0n;
    let below = 0n;
    let onTop = 0n;
    let under = 0n;
    for (const [x,z,y] of cells) {
      for (let k = y + 1; k < h; k++) above |= bit(x,z,k);
      for (let k = 0; k < y; k++) below |= bit(x,z,k);
      if (y+1<h) onTop |= bit(x,z,y+1);
      if (y>0) under |= bit(x,z,y-1);
    }
    const shape = mask(cells);
    return { mask:shape, above:above & ~shape, below:below & ~shape, onTop:onTop & ~shape, under:under & ~shape };
  };
  return {blockers,all,encode};
}

function catalogPlacements(state) {
  const [w,d,h]=state.size;
  const {blockers,all,encode}=cellMasks(state);
  const byProp = new Map();
  for (const { prop, item } of state.items) {
    if (byProp.has(prop)) continue;
    const options = [];
    const seen = new Set();
    const category = state.level.container.category;
    byProp.set(prop, options);
    if (category && !item.tags.includes(category)) continue;
    for (const tipped of state.level.world === 1 || item.tags.includes('upright') ? [false] : [false,true]) {
      for (let rotation = 0; rotation < 4; rotation++) {
        const pose = orient(item,rotation,tipped);
        for (let y=0; y<=h-pose.size[2]; y++) {
          for (let z=0; z<=d-pose.size[1]; z++) {
            for (let x=0; x<=w-pose.size[0]; x++) {
              const cells = pose.cells.map(([a,b,c]) => [a+x,b+z,c+y]);
              const bounds = encode(cells);
              if (((bounds.mask | bounds.above) & blockers) || seen.has(bounds.mask) ||
                  !acceptsCargo(state.level.container,item,cells)) continue;
              seen.add(bounds.mask);
              options.push({ x,z,y,rotation,tipped,cells,...bounds });
            }
          }
        }
      }
    }
  }
  return { blockers, all, encode, byProp };
}

function replay(state, targets) {
  const trial = { ...state, source:null, history: [], placements: new Map(state.placements), parked: new Map(state.parked) };
  const remaining = [...targets];
  const moves = [];
  while (remaining.length) {
    const index = remaining.findIndex((target) => remaining.every((other) =>
      target === other || !(target.below & other.mask)));
    if (index < 0) return null;
    const [{ id, x, z, y, rotation, tipped }] = remaining.splice(index, 1);
    if (preview(trial,id,x,z,rotation,tipped)?.y !== y || !drop(trial,id,x,z,rotation,tipped)) return null;
    moves.push({ id, x, z, y, rotation, tipped });
  }
  return { moves, stars: score(trial).stars };
}

function catalogFor(state) {
  if (!inputCache.has(state)) inputCache.set(state, catalogPlacements(state));
  return inputCache.get(state);
}

// Search geometric layouts with item/cell constraints, then replay each leaf
// through the same gravity and hard rules used by the interactive board.
export function solve(state, { limit = 1, minStars = 1, deadline = Infinity, maxNodes = Infinity,
  unturned = false, preferLayout = false } = {}) {
  const { blockers, all, encode, byProp } = catalogFor(state);
  let fixed = blockers;
  let fragileCaps = 0n, heavyFeet = 0n, lightCells = 0n, fixedItems = 0n;
  const restrictFragile = state.rules.has('fragile');
  const restrictHeavy = state.rules.has('heavy');
  for (const [id,entry] of state.placements) {
    const shape = encode(entry.cells);
    const tags = state.items[id].item.tags;
    fixed |= shape.mask;
    fixedItems |= shape.mask;
    if (restrictFragile && tags.includes('fragile')) fragileCaps |= shape.onTop;
    if (restrictHeavy && tags.includes('heavy')) heavyFeet |= shape.under;
    else lightCells |= shape.mask;
  }
  const pending = state.items.filter(({ id }) => !state.placements.has(id));
  const uncovers = state.size.reduce((product, n) => product*n, 1) -
    state.blocked.length -
    [...state.placements.values()].reduce((n, entry) => n + entry.cells.length, 0);
  const spare = uncovers-pending.reduce((n, { item }) => n + (item.shape?.length ?? item.cells.reduce((a,b) => a*b)), 0);
  const exact = spare===0;
  const solutions = [];
  const unique = new Set();
  let nodes = 0;
  let deadEnds = 0;
  let timedOut = false;
  const targets = [];
  const after = new Map();
  // Copies have the same legal shapes. Order useful positions first on a
  // hint, but keep the independent verification search free of the answer.
  const preferred = new Map();
  if (preferLayout) for (const move of state.level.solution ?? []) {
    const {id,x,z,y,rotation,tipped} = move;
    const {item,prop} = state.items[id];
    const shape = orient(item,rotation,tipped).cells.map(([a,b,c])=>[a+x,b+z,c+y]);
    if (!preferred.has(prop)) preferred.set(prop,new Set());
    preferred.get(prop).add(encode(shape).mask);
  }
  const options = new Map();
  const house = minStars===3 && state.level.house;
  for (const {prop,item} of pending) {
    if (options.has(prop)) continue;
    const fragile = restrictFragile && item.tags.includes('fragile');
    const known = preferred.get(prop);
    const layer = house?.type==='layer' && house.prop===prop ? house.layer : null;
    const choices = byProp.get(prop).filter(candidate =>
      !((candidate.mask | candidate.above) & fixed) &&
      (!unturned || (!candidate.rotation && !candidate.tipped)));
    if (known || fragile || layer!==null) {
      const rank = choice => (known?.has(choice.mask) ? 8 : 0) +
        (choice.y===layer ? 4 : 0) + (fragile ? choice.y : 0);
      choices.sort((a,b)=>rank(b)-rank(a));
    }
    options.set(prop,choices);
  }

  // A fragile top forces the cell immediately above it to stay empty.
  // Do not explore stacks that already require more air than the box has.
  function tooMuchAir(caps) {
    let remaining = spare;
    for (let air=caps & ~blockers; air; air &= air-1n) if (--remaining<0) return true;
    return false;
  }

  function search(occupied, rest, caps, feet, light, occupiedItems) {
    nodes++;
    if (nodes > maxNodes || ((nodes & 31) === 1 && performance.now() >= deadline)) {
      timedOut = true;
      return;
    }
    if (!rest.length) {
      const signature = targets.map(({ id, mask }) => `${state.items[id].prop}:${mask}`).sort().join('|');
      if (unique.has(signature)) return;
      unique.add(signature);
      const solution = replay(state, targets);
      if (solution && solution.stars >= minStars) solutions.push(solution.moves);
      else deadEnds++;
      return;
    }
    let choices;
    const fit = new Map();
    const props = new Set();
    for (const { id, prop, item } of rest) {
      if (props.has(prop)) continue;
      props.add(prop);
      const fragile = restrictFragile && item.tags.includes('fragile');
      const heavy = restrictHeavy && item.tags.includes('heavy');
      const start = after.get(prop) ?? 0;
      const available = options.get(prop).filter(({mask,onTop,under},index) => index>=start &&
        !(mask & (occupied | caps)) && (!fragile || !(onTop & occupiedItems)) &&
        (heavy ? !(under & light) : !(mask & feet)) && (!fragile || !tooMuchAir(caps | onTop)));
      if (!available.length || (available.length<rest.length &&
          available.length<rest.reduce((n,e)=>n+Number(e.prop===prop),0))) { deadEnds++; return; }
      fit.set(id, available);
      if (!choices || available.length < choices.length) choices = available.map((option) => [id, option]);
    }
    if (exact && choices.length > 1) {
      for (let empty = all & ~occupied; empty; empty &= empty-1n) {
        const cell = empty & -empty;
        const covers = [];
        for (const [id, available] of fit) {
          for (const option of available) if (option.mask & cell) covers.push([id, option]);
        }
        if (!covers.length) { deadEnds++; return; }
        if (covers.length < choices.length) choices = covers;
        if (choices.length === 1) break;
      }
    }
    for (const [id, option] of choices) {
      const { prop,item:{tags} } = state.items[id];
      const fragile = restrictFragile && tags.includes('fragile');
      const heavy = restrictHeavy && tags.includes('heavy');
      targets.push({ id, ...option });
      // When choosing by prop, exchanging two identical copies only repeats
      // the same layout. A cell-first search must still try either order.
      const previous = after.get(prop);
      if (!exact) after.set(prop,options.get(prop).indexOf(option)+1);
      search(occupied | option.mask, rest.filter((entry) => entry.id!==id),
        fragile ? caps | option.onTop : caps, heavy ? feet | option.under : feet,
        heavy ? light : light | option.mask, occupiedItems | option.mask);
      targets.pop();
      if (!exact) {
        if (previous===undefined) after.delete(prop);
        else after.set(prop,previous);
      }
      if (timedOut || solutions.length >= limit) break;
    }
  }
  search(fixed,pending,fragileCaps,heavyFeet,lightCells,fixedItems);
  return { solutions, nodes, deadEnds, timedOut };
}

function fromKnownLayout(state,solution) {
  if (!solution) return null;
  const used = new Set();
  const targets = [];
  const { encode } = inputCache.get(state) ?? cellMasks(state);
  const candidates = solution.map((move) => {
    const { id,x,z,y,rotation,tipped } = move;
    const pose = orient(state.items[id].item,rotation,tipped);
    return { ...move, ...encode(pose.cells.map(([a,b,c]) => [a+x,b+z,c+y])) };
  });
  for (const [id, placement] of state.placements) {
    const mask = encode(placement.cells).mask;
    const match = candidates.find((move) => !used.has(move.id) && move.mask===mask &&
      state.items[move.id].prop===state.items[id].prop);
    if (!match) return null;
    used.add(match.id);
  }
  const remaining = state.items.filter(({id}) => !state.placements.has(id));
  for (const move of candidates) {
    if (used.has(move.id)) continue;
    const index = remaining.findIndex(({prop}) => prop===state.items[move.id].prop);
    if (index < 0) return null;
    targets.push({ ...move, id: remaining.splice(index,1)[0].id });
  }
  return replay(state,targets)?.moves;
}

export function hint(state, budget = 160) {
  const deadline = performance.now() + budget;
  const known = fromKnownLayout(state,state.level.solution) ?? fromKnownLayout(state,state.level.secondSolution);
  if (known?.length) return { move: known[0] };
  if (budget<=0) return { busy:true };
  const { solutions, timedOut } = solve(state, { deadline, preferLayout:true });
  if (solutions.length) return { move: solutions[0][0] };
  if (timedOut) {
    // A timeout isn't proof of a dead end. A single reversible lift back to
    // a replayed route is useful advice, but label it as another option.
    const last = [...state.placements.keys()].at(-1);
    if (last!==undefined && !state.source) {
      const test = { ...state, history: [], placements:new Map(state.placements), parked:new Map(state.parked) };
      if (lift(test,last) && (fromKnownLayout(test,test.level.solution) || fromKnownLayout(test,test.level.secondSolution)))
        return { lift:last, alternative:true };
    }
    return { busy:true };
  }
  for (const id of state.placements.keys()) {
    if (performance.now() >= deadline) return { busy: true };
    const test = { ...state, history: [], placements: new Map(state.placements), parked: new Map(state.parked) };
    if (!lift(test, id)) continue;
    inputCache.set(test,catalogFor(state));
    if (fromKnownLayout(test,test.level.solution) || fromKnownLayout(test,test.level.secondSolution)) return { lift: id };
    const retry = solve(test, { deadline, preferLayout:true });
    if (retry.solutions.length) return { lift: id };
    if (retry.timedOut) return { busy: true };
  }
  return {};
}

// Destination-only search can suggest cargo that is still in the source crate.
export function hintAction(state, budget) {
  const result = hint(state, budget);
  const { move } = result;
  const incoming = state.source?.placements;
  if (move) {
    let id = move.id;
    if (incoming?.has(id)) {
      const { prop } = state.items[id];
      const equivalent = [...state.parked.keys()].find((parked) => state.items[parked].prop === prop);
      if (equivalent !== undefined) id = equivalent;
    }
    const fit = preview(state, id, move.x, move.z, move.rotation, move.tipped);
    if (fit?.kind === 'fit' && fit.y === move.y) return { action: 'place', ...move, id };
    if (canUnpack(state, id)) return { action: 'unpack', id };
  }
  if (result.lift !== undefined) return { action: 'lift', id: result.lift, ...(result.alternative ? {alternative:true} : {}) };
  if (result.busy) return { action: 'busy' };
  const exposed = incoming && [...incoming.keys()].find((id) => canUnpack(state, id));
  if (exposed !== undefined) return { action: 'unpack', id: exposed };
  return { action: 'no-move' };
}
