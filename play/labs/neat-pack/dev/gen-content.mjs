import { readFileSync, writeFileSync } from 'node:fs';
import { itemName } from '../catalogue.js';
import { createGame, drop, orient, placementProbe, score, touches, unpack } from '../engine.js';
import { solve } from '../solver.js';
import { catalogue, greedy } from './solve.mjs';

const out = new URL('../content-levels.js',import.meta.url);
const shelfRules = ['fit','support','fragile','heavy','upright'];
const pantryTitles = [
  'Eggs for breakfast','A cool corner','The butter tray','Picnic preparations','Afternoon cupcakes',
  'A cereal squeeze','Shelves for leftovers','The tall milk shelf','Dairy Dunes lunch','Farmer Dot’s dairy order',
  'Jam beside the butter','Bring in the lettuce','The pickle shelf','Two baskets of carrots','The weekend pantry',
  'Breakfast for everyone','The farmhouse harvest','Keeping it cool','The market’s last basket','Farmer Dot’s full fridge',
];
const depotTitles = [
  'One crate off the truck','The baker’s dispatch','Dry goods delivery','Parcels for the road','The first pickup',
  'Space on the side table','One parcel at a time','A crate of honey','The lantern run','Captain Comb’s pickup',
  'Dry meets cold','Two routes out','Fresh from the farm','The chilled order','A double delivery',
  'Three loading lanes','Bread, eggs and ice cream','The dockyard rush','Last parcels for the road','Captain Comb’s final load',
];
const groupsByCategory = {
  dry:['c_bread','parcel_211','parcel_221','c_chilli','c_honey','parcel_111','c_popcorn','c_lantern','parcel_212','parcel_322'],
  cold:['c_milk','c_cheese','c_icecream'],
  fresh:['c_melon','c_eggs'],
};

const seeded = (seed) => () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0)/2**32);
const pick = (array, random) => array[Math.floor(random()*array.length)];
const cooked = (prop) => itemName(prop).toLowerCase();
const volume = (item) => item.shape?.length ?? item.cells.reduce((a,b) => a*b,1);

function levelBase(world,n,container,items,rules) {
  return {
    id:`w${world}-${String(n).padStart(2,'0')}`, world,n, container,items,rules,
    title:(world===2 ? pantryTitles : depotTitles)[n-1],
    host:world===2 ? 'farmer_dot' : 'captain_comb',
  };
}

function uniquePoses(item, allowTip) {
  const seen = new Set();
  const list = [];
  for (const tipped of allowTip && !item.tags.includes('upright') ? [false,true] : [false]) {
    for (let rotation=0; rotation<4; rotation++) {
      const pose = orient(item,rotation,tipped);
      const signature = pose.cells.map(String).sort().join(';');
      if (seen.has(signature)) continue;
      seen.add(signature);
      list.push({ rotation,tipped,w:pose.size[0],d:pose.size[1],h:pose.size[2] });
    }
  }
  return list;
}

const poses = Object.fromEntries(Object.entries(catalogue).map(([prop,item]) => [prop,uniquePoses(item,true)]));

function arrange(state, order, random, { requiredTip, untipped = false, stacked = false } = {}) {
  const [width,depth,height] = state.size;
  const solution = [];
  for (const id of order) {
    const {prop} = state.items[id];
    const options = [];
    const at = placementProbe(state);
    for (const {rotation,tipped,w,d,h} of poses[prop]) {
      if (h>height || (untipped && tipped) || (prop===requiredTip && !tipped)) continue;
      for (let z=0; z<=depth-d; z++) for (let x=0; x<=width-w; x++) {
        const candidate = at(id,x,z,rotation,tipped);
        if (candidate?.kind==='fit') {
          const lower = stacked ? candidate.y*.24 : -candidate.y*.8;
          options.push({ candidate, merit:lower + random() + (!tipped ? .19 : 0) });
        }
      }
    }
    if (!options.length) return null;
    const chosen = options.reduce((a,b) => a.merit>b.merit ? a:b).candidate;
    const {x,z,y,rotation,tipped} = chosen;
    if (!drop(state,id,x,z,rotation,tipped)) throw new Error('Selected arrangement could not replay');
    solution.push({id,x,z,y,rotation,tipped});
  }
  return solution;
}

function goals(level,state) {
  const entries = [...state.placements];
  const pairs = [];
  for (const [i,a] of entries) for (const [j,b] of entries) {
    if (j<=i || !touches(a,b)) continue;
    const left = state.items[i].prop, right = state.items[j].prop;
    const sameZone = !level.container.zones || level.container.zones.some(({x,width}) =>
      [a,b].every((item) => item.cells.every(([column]) => column>=x && column<x+width)));
    if (sameZone) pairs.push([left,right]);
  }
  if (!pairs.length) return false;
  const stacked = entries.filter(([,place]) => place.y>0);
  const fragile = stacked.find(([id]) => state.items[id].item.tags.includes('fragile'));
  const [id, surface] = fragile ?? stacked.at(-1) ?? [];
  if (surface) {
    const prop = level.items[id];
    level.house = { type:'layer',prop,layer:surface.y,text:`Pack the ${cooked(prop)} on layer ${surface.y+1}.` };
  } else {
    const [prop,withProp] = pairs[0];
    level.house = { type:'touch',prop,with:withProp,
      text:prop===withProp ? `Let two ${cooked(prop)} pieces touch.` : `Put ${cooked(prop)} beside ${cooked(withProp)}.` };
  }
  level.group = pairs.find(([a,b]) => a===b) ?? pairs.at(-1);
  return score(state).stars===3;
}

function fridge(n) {
  const random = seeded(71767+n*91);
  const size = n<=7 ? [4,3,2] : n<=15 ? [5,4,3] : [6,4,3];
  const pool = Object.keys(catalogue).filter((prop) => catalogue[prop].world===2 &&
    (size[2]>=3 || prop!=='milk' && prop!=='cereal'));
  const required = n<=5 ? [['butter','eggs'],['melon','butter'],['butter','jam'],
    ['lettuce','eggs'],['cupcakes','butter']][n-1] : n===6 ? ['cereal','butter'] :
    n===7 ? ['jam','wedge','soda'] : n===8 ? ['milk','lettuce'] :
    n>=16 ? ['milk','eggs','wedge','butter','soda'] : ['milk',pick(pool,random)];
  const max = n<=5 ? 4+n : n<=10 ? 6+Math.floor(n/3) : n<=15 ? 10+n-11 : 16+n-16;
  const finalists = [];
  for (let sample=0; sample<500; sample++) {
    const items = [...required];
    let used = items.reduce((sum,prop) => sum+volume(catalogue[prop]),0);
    while (items.length<max) {
      const budget = size.reduce((a,b) => a*b,1) - used - (max-items.length-1)*2;
      const options = pool.filter((prop) => volume(catalogue[prop])<=budget &&
        !(n<8 && prop==='milk'));
      if (!options.length) break;
      const prop = pick(options,random);
      items.push(prop);
      used += volume(catalogue[prop]);
    }
    if (items.length<max) continue;
    const level = levelBase(2,n,{ id:n%5===0 ? 'pantry' : 'fridge',size },items,shelfRules);
    level.line = n===1 ? 'Set eggs above the sturdy tubs. Leave the space above the eggs clear.' :
      n===2 ? 'Farmer Dot’s heavy melon needs the floor or another heavy item.' :
      n===6 ? 'Tip the cereal to fit the low shelf.' :
      n===8 ? 'This shelf is tall enough for milk. Keep the carton upright.' :
      n===10 || n===20 ? 'Farmer Dot has one more order for the morning drivers.' :
      'Give each snack a steady landing. Fragile cartons belong above the sturdy food.';
    const pending = items.map((_,id) => id).sort((a,b) => {
      const ia=catalogue[items[a]], ib=catalogue[items[b]];
      return Number(ia.tags.includes('fragile'))-Number(ib.tags.includes('fragile')) ||
        Number(ib.tags.includes('heavy'))-Number(ia.tags.includes('heavy')) || volume(ib)-volume(ia);
    });
    const state = createGame(level,catalogue);
    level.solution = arrange(state,pending,random,{requiredTip:n===6 ? 'cereal':undefined});
    if (!level.solution || !goals(level,state) ||
        !level.solution.some(({y}) => y>0) ||
        (n===1 && !level.solution.some(({id,y}) => items[id]==='eggs' && y>0))) continue;
    const botWon = greedy(level).complete;
    if (n>=8 && botWon) continue;
    finalists.push({level,merit:used + new Set(items).size*.45});
  }
  finalists.sort((a,b) => b.merit-a.merit);
  if (!finalists.length) throw new Error(`No farmhouse candidate for ${n}`);
  if (n>=9) {
    const shortlist = n>=17 ? [...finalists.slice(0,12),...finalists.filter((_,i) => i%5===4).slice(0,48)] :
      finalists.slice(0,36);
    const independent = shortlist.find(({level}) => solve(createGame(level,catalogue),{
      minStars:n>=17 ? 1 : 3,maxNodes:n>=17 ? 18000 : 5000,
    }).solutions.length);
    if (independent) return independent.level;
  }
  return finalists[0].level;
}

function depot(n) {
  const random = seeded(9119+n*7919);
  const categories = n<=10 ? ['dry'] : n<=15 ? ['dry',n%2 ? 'cold' : 'fresh'] : ['dry','cold','fresh'];
  const size = n<=5 ? [4,3,2] : n<=10 ? [4,4,2] : n<=15 ? [5,4,3] : [6,5,4];
  const width = size[0];
  const zones = categories.map((category,i) => ({
    category, x:i ? width-(categories.length-i)*2 : 0, width:i ? 2 : width-(categories.length-1)*2,
  }));
  for (let sample=0;sample<500;sample++) {
    const items = categories.flatMap((category) => {
      const count = category==='dry' ? (n<=5 ? 3+n%2 : n<=10 ? 5 : 4+n%2) : (n>=16 ? 3+n%2 : 3);
      const pool = groupsByCategory[category].filter((prop) => categories.length<3 || prop!=='parcel_322');
      const chosen = Array.from({length:count},() => pick(pool,random));
      if (category==='dry' && n===4) chosen[0]='c_honey';
      if (category==='dry' && n===9) chosen[0]='c_lantern';
      if (category==='cold') chosen[0]=n%2 ? 'c_milk' : 'c_icecream';
      if (category==='fresh') chosen[0]='c_eggs';
      return chosen;
    });
    const level = levelBase(3,n,{ id:'crate',size,zones },items,shelfRules);
    level.sideTable = n<=5 ? [4,3] : n<=10 ? [3,2] : [3,3];
    level.line = n<=5 ? 'Lift cargo out of Incoming, then open the destination crate to repack it.' :
      n<=10 ? 'The side table is small. Repack a parcel before lifting another if you run out of room.' :
      'Sort cargo into the dry, cold or fresh bays marked on the floor.';
    const order = items.map((_,id) => id).sort((a,b) => {
      const ia=catalogue[items[a]], ib=catalogue[items[b]];
      return Number(ia.tags.includes('fragile'))-Number(ib.tags.includes('fragile')) ||
        Number(ib.tags.includes('heavy'))-Number(ia.tags.includes('heavy')) || volume(ib)-volume(ia);
    });
    const packed=createGame(level,catalogue);
    level.solution=arrange(packed,order,random,{untipped:true});
    if (!level.solution || !goals(level,packed)) continue;
    // Pack the incoming box in reverse destination order. Reordering is
    // possible whenever cargo is exposed, but the intended route needs one parking spot.
    const inboundSize = n<=5 ? [4,3,2] : n<=10 ? [4,4,3] : n<=15 ? [5,4,3] : [6,5,4];
    const incoming = createGame({ ...level,sideTable:null,container:{id:'crate',size:inboundSize} },catalogue);
    const layout = arrange(incoming,level.solution.map(({id})=>id).reverse(),random,{untipped:true,stacked:true});
    if (!layout?.some(({y}) => y>0)) continue;
    level.inbound={ size:incoming.size,layout };
    const live = createGame(level,catalogue);
    if (!level.solution.every(({id,x,z,y,rotation,tipped}) => unpack(live,id) &&
      drop(live,id,x,z,rotation,tipped) && live.placements.get(id).y===y)) continue;
    if (n>=8 && greedy(level).complete) continue;
    return level;
  }
  throw new Error(`No depot candidate for ${n}`);
}

const worlds = [fridge,depot].flatMap((build) => Array.from({length:20},(_,index) => build(index+1)));
for (const level of worlds) {
  // Verify an independent plain packing solution without the incoming transfer
  // order. The exact live transfer witness is checked separately.
  const model = createGame({ ...level,inbound:null },catalogue);
  const result = solve(model,{ limit:4, maxNodes:14000 });
  level.difficulty = { solutions:result.solutions.length, deadEnds:result.deadEnds,
    capped:result.timedOut || result.solutions.length===4 };
}
const source = `// Generated by dev/gen-content.mjs. Coordinates are [x, z, y].\nexport const contentLevels = [\n${worlds.map((level) => `  ${JSON.stringify(level)},`).join('\n')}\n];\n`;
if (process.argv.includes('--check')) {
  if (readFileSync(out,'utf8')!==source) throw new Error('Run node dev/gen-content.mjs to regenerate content-levels.js');
} else writeFileSync(out,source);
console.log(`PASS · generated ${worlds.length} Fridge and Depot boards`);
