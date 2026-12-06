import { readFileSync, writeFileSync } from 'node:fs';
import { boxCells } from '../catalogue.js';
import { createGame, drop, orient, score, touches } from '../engine.js';
import { solve } from '../solver.js';
import { catalogue, greedy } from './solve.mjs';

const output = new URL('../levels.js', import.meta.url);
const count = 500;
const solutionCap = 4;
const names = {
  apple: 'apple', cheese: 'cheese', onigiri: 'onigiri', muffin: 'muffin', yoghurt: 'yoghurt',
  grapes: 'grapes', carrots: 'carrot sticks', sandwich: 'sandwich', sushi: 'maki tray',
  wrap: 'wrap', cookiebox: 'cookie box', banana: 'banana', granola: 'granola', croissant: 'croissant',
  pretzel: 'pretzel', juice: 'juice',
};
const titles = [
  'First lunchbox', 'Turn for the tray', 'Back for a bite', 'Market morning', 'Tea break',
  'Picnic for Corgi', 'Waffle’s lunch stop', 'The bakery rush', 'Bark-B-Q’s break', 'The first delivery',
  'A bend in the box', 'Pretzel parcel', 'Booklava’s book break', 'A corner for butter', 'Bakery Hills picnic',
  'Stack the snacks', 'The driver’s double decker', 'Room for juice', 'Last orders', 'Mabel’s morning dispatch',
];
const tips = [
  'Drag a snack from the tray. Let go when the dotted outline fits.',
  'Select the banana and tap Turn to fit it along the box.',
  'Try a spot, then tap Undo to take that move back.',
  'Give the maki tray a corner, then pack along its edges.',
  'Look for the widest snack first, then work around it.',
  'The box is square now. Turn long snacks to fit around the others.',
  'Try leaving one neat strip for the longest snack.',
  'If the last piece won’t fit, try lifting a snack beside the gap.',
  'Pack the broad snacks together to leave a useful opening.',
  'The drivers are here. Pack this box for the first delivery.',
  'The croissant has an elbow. Check every dotted cell before dropping.',
  'Make room for the stem as well as the arms of the pretzel.',
  'Try turning the bent snacks so their corners meet.',
  'Leave a running edge for the long pieces.',
  'Try the empty pockets around the corners first.',
  'There are two layers now. Hold Peek to see the lower layer.',
  'Make a flat landing spot before stacking the longer snacks.',
  'The juice carton fills both layers. Leave a whole column for it.',
  'If a lower snack won’t lift, pick up the snack above it first.',
  'Mabel has one last box for the morning drivers.',
];
const early = [
  [[3,3,1], [['sandwich',0,0],['cheese',2,0],['wrap',0,1],['grapes',0,2],['apple',2,2]]],
  [[3,3,1], [['banana',1,0,1],['carrots',0,1,1],['onigiri',2,0]], [[0,0,0],[2,1,0],[2,2,0]]],
  [[3,3,1], [['wrap',0,0],['grapes',0,1,1],['carrots',1,1],['cheese',1,2],['muffin',2,2]]],
  [[4,3,1], [['sushi',0,0],['sandwich',3,0,1],['banana',0,2],['cheese',3,2]]],
  [[4,3,1], [['cookiebox',0,0],['wrap',1,2],['carrots',2,0],['sandwich',2,1],['muffin',0,2]]],
];

function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2**32;
  };
}
const pick = (items, random) => items[Math.floor(random()*items.length)];

function build(n, size, rows, random = null, blocked = []) {
  const items = rows.map(([prop]) => prop);
  const order = items.map((_, id) => id);
  if (random) {
    for (let i=order.length-1; i>0; i--) {
      const j = Math.floor(random()*(i+1));
      [order[i],order[j]] = [order[j],order[i]];
    }
  }
  const level = {
    id: `w1-${String(n).padStart(2,'0')}`, world: 1, n, title: titles[n-1], host: 'mabel',
    line: tips[n-1], container: { id: n<6 ? 'bento_small' : n===10 || n===20 ? 'lunchbox' : 'bento', size, blocked },
    items: order.map((id) => items[id]), rules: ['fit'],
    solution: rows.map(([, x, z, rotation=0, y=0], id) => ({ id: order.indexOf(id), x,z,y,rotation })),
  };
  const state = createGame(level,catalogue);
  for (const { id,x,z,y,rotation } of level.solution) {
    if (!drop(state,id,x,z,rotation) || state.placements.get(id).y !== y) return null;
  }
  const pair = [];
  const edges = [];
  for (const [id, a] of state.placements) {
    if (a.y === 0 && a.cells.filter((cell) => cell[2] === 0).every(([x,z]) =>
      x===0 || z===0 || x===size[0]-1 || z===size[1]-1)) edges.push(level.items[id]);
    for (const [other, b] of state.placements) {
      if (other<=id || !touches(a,b)) continue;
      pair.push([level.items[id],level.items[other]]);
    }
  }
  const duplicates = pair.filter(([a,b]) => a===b);
  const related = pair.filter(([a,b]) => family(a) === family(b));
  level.group = random ? pick(duplicates.length ? duplicates : related.length ? related : pair,random) : (related[0] ?? pair.at(-1));
  if (size[2]===2) {
    const upper = [...state.placements.values()].filter(({ y }) => y===1);
    const upperOnly = upper.filter(({ id }) => level.items.filter((prop) => prop===level.items[id]).length===1);
    const prop = level.items[pick(upperOnly.length ? upperOnly : upper,random).id];
    level.house = { type:'layer',prop,layer:1,text:`Pack the ${names[prop]} on the top layer.` };
  } else if (edges.length) {
    const prop = random ? pick(edges,random) : edges[0];
    level.house = { type:'edge',prop,text:`Keep the ${names[prop]} along an edge.` };
  } else {
    const [prop,withProp] = pair[0];
    level.house = { type:'touch',prop,with:withProp,text:`Put ${names[prop]} beside ${names[withProp]}.` };
  }
  if (score(state).stars!==3) throw new Error(`${level.id}: intended layout misses a goal`);
  return level;
}

const family = (prop) => ({
  apple:'fruit',banana:'fruit',grapes:'fruit',muffin:'baking',croissant:'baking',
  pretzel:'baking',cookiebox:'baking',sandwich:'lunch',wrap:'lunch',sushi:'lunch',
}[prop] ?? prop);

// Tile an empty board from its first uncovered cell. Orientations are
// catalogue-derived and support irregular pieces whose anchor is not a cell.
const planar = Object.entries(catalogue).filter(([, item]) => item.world===1 && item.cells[2]===1)
  .flatMap(([prop,item]) => {
    const poses = new Map();
    for (let rotation=0; rotation<4; rotation++) {
      const cells = orient(item,rotation).cells;
      const ordered = [...cells].sort(([ax,az],[bx,bz]) => az-bz || ax-bx);
      const signature = ordered.join(';');
      if (!poses.has(signature)) poses.set(signature,{ prop,rotation,cells,anchor:ordered[0] });
    }
    return [...poses.values()];
  });

function tile(size, n, random) {
  const [w,d,h] = size;
  const filled = new Set();
  const rows = [];
  const blocked = new Set();
  if (n>=6 && n<=10) {
    const cells = boxCells(size);
    const reserved = n===6 ? 1 : 2;
    while (blocked.size < reserved) blocked.add(String(pick(cells,random)));
  } else if (n===15 || n===19) {
    const x = w - 1, z = Math.floor(d/2);
    for (let y=0;y<h;y++) blocked.add(String([x,z,y]));
  }
  for (const cell of blocked) filled.add(cell);
  if (n>=18) {
    const [x,z] = [1+Math.floor(random()*(w-2)),Math.floor(random()*d)];
    rows.push(['juice',x,z,0,0]);
    filled.add(String([x,z,0]));
    filled.add(String([x,z,1]));
  }
  for (const [ax,az,y] of boxCells(size)) {
    if (filled.has(String([ax,az,y]))) continue;
    const options = [];
    for (const { prop,rotation,cells,anchor } of planar) {
      if (n<11 && ['croissant','pretzel'].includes(prop)) continue;
      const x=ax-anchor[0], z=az-anchor[1];
      const positions = cells.map(([cx,cz]) => [cx+x,cz+z,y]);
      if (positions.some(([cx,cz]) => cx<0 || cz<0 || cx>=w || cz>=d) ||
          positions.some((cell) => filled.has(String(cell)))) continue;
      const weight = (random() ** (1 / cells.length ** (h===2 ? 2.5 : 1.9)));
      options.push({ row:[prop,x,z,rotation,y], positions, weight });
    }
    const chosen = options.reduce((a,b) => a.weight>b.weight ? a:b);
    rows.push(chosen.row);
    for (const cell of chosen.positions) filled.add(String(cell));
  }
  return { rows, blocked:[...blocked].map((cell) => cell.split(',').map(Number)) };
}

function candidate(n, size, random) {
  const { rows, blocked } = tile(size,n,random);
  if (n>=11 && n<=15 && !rows.some(([prop]) => prop===(n===12 ? 'pretzel' : 'croissant'))) return null;
  if (size[2]===2 ? rows.length<10 || rows.length>14 : rows.length<5 || rows.length>10) return null;
  const level = build(n,size,rows,random,blocked);
  if (!level) return null;
  if (n>=6 && n<=10 && !level.solution.some(({id,rotation}) => rotation%2 &&
      catalogue[level.items[id]].cells[0] !== catalogue[level.items[id]].cells[1])) return null;
  if (n>=8 && greedy(level).complete) return null;
  if (n>=6 && n<=10 && solve(createGame(level,catalogue),{unturned:true}).solutions.length) return null;
  return level;
}

function grade(level) {
  const state = createGame(level,catalogue);
  const result = solve(state,{limit:solutionCap});
  if (!result.solutions.length) throw new Error(`${level.id}: independent solver found no solution`);
  const solutions = result.solutions.length;
  const deadEnds = result.deadEnds;
  return { ...level, difficulty: { solutions, deadEnds,
    score: Math.round((Math.log2(deadEnds+1) + solutionCap-solutions)*100)/100 } };
}

function generate(n) {
  if (n <= early.length) {
    const [size,rows,blocked] = early[n-1];
    return grade(build(n,size,rows,null,blocked));
  }
  const size = n<=10 ? [4,4,1] : n<=15 ? [5,4,1] : [6,4,2];
  const random = rng(2006+n*11017);
  const candidates = [];
  for (let i=0; i<count; i++) {
    const level = candidate(n,size,random);
    if (!level) continue;
    // Rank the full batch by cheap layout constraints before the exact solve.
    const varieties = new Set(level.items).size;
    const awkward = level.items.filter((prop) => ['croissant','pretzel','juice'].includes(prop)).length;
    const scale = size[2]===2 ? Math.abs(level.items.length - (n-6)) : 0;
    candidates.push({ level, merit: varieties + awkward * 1.5 + random() - scale * 3 });
  }
  candidates.sort((a,b) => b.merit-a.merit);
  const shortlist = candidates.slice(0,24).filter(({level}) => solve(createGame(level,catalogue),{
    minStars:3, maxNodes:6000,
  }).solutions.length).slice(0,6);
  const ranked = shortlist.map(({level}) => grade(level))
    .sort((a,b) => b.difficulty.score-a.difficulty.score);
  if (!ranked.length) throw new Error(`No candidate for level ${n}`);
  return ranked[0];
}

const levels = Array.from({length:20}, (_,index) => generate(index+1));
const block = levels.map((level) => `  ${JSON.stringify(level)},`).join('\n');
const source = `// Generated by dev/gen.mjs. Coordinates are [x, z, y].\nexport const levels = [\n// LEVELS-BEGIN\n${block}\n// LEVELS-END\n];\n`;
if (process.argv.includes('--check')) {
  if (readFileSync(output,'utf8') !== source) throw new Error('Run node dev/gen.mjs to regenerate levels.js');
} else {
  writeFileSync(output,source);
}
console.log(`PASS · ${levels.length} World 1 levels, seeded candidate batches and exact solver rankings`);
