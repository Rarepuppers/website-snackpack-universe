import { itemName } from './catalogue.js';
import { orient } from './engine.js';
import { levels } from './levels.js';
import { lunchboxClub } from './lunchbox-club.js';

const curatedNumbers = [1,2,5,6,7,8,10];
const oneDay = 86400000;

export function dailyRecipeStart(save, today) {
  const dates = [today,...Object.keys(save.daily),...Object.keys(save.boards)
    .filter((id) => id.startsWith('daily-')).map((id) => id.slice(6))];
  if (save.active.startsWith('daily-')) dates.push(save.active.slice(6));
  const latest = Math.max(...dates.map((date) => Date.parse(date)).filter(Number.isFinite));
  return new Date(latest + oneDay).toISOString().slice(0,10);
}

export function dateKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth()+1, date.getDate()]
    .map((value,index) => String(value).padStart(index ? 2 : 4,'0')).join('-');
}

export function recentDates(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  return Array.from({length:7}, (_,offset) => dateKey(new Date(year,month,day-offset,12)));
}

export function dailyLevel(key, catalogue, curatedFrom) {
  const day = Math.floor(Date.parse(key)/oneDay);
  const slot = ((day % 14) + 14) % 14;
  if (curatedFrom && key >= curatedFrom && slot < curatedNumbers.length) {
    const recipe = lunchboxClub.find(({n}) => n===curatedNumbers[slot]);
    return {
      ...recipe, id:`daily-${key}`, date:key, n:0, collection:'daily', title:'Daily Bento',
      line:`${recipe.title} · Mabel’s Daily Puzzle for ${key}.`,
    };
  }
  // Version 1 remains the recipe for dates before this installation's cutoff.
  let seed = 123751;
  for (const character of key) seed = (Math.imul(seed,751) + character.charCodeAt(0)) >>> 0;
  seed = Math.imul(seed ^ (seed >>> 16),0x45d9f3b) >>> 0;
  seed = Math.imul(seed ^ (seed >>> 16),0x45d9f3b) >>> 0;
  seed ^= seed >>> 16;
  seed >>>= 0;
  const turns = seed & 3;
  const base = levels[3 + (seed >>> 3)%12];
  const families = [
    ['onigiri','cheese','muffin','yoghurt','apple'],
    ['sandwich','carrots','granola','grapes'],
    ['banana','wrap'],
  ];
  const substitutions = new Map();
  for (const [index,family] of families.entries()) {
    const offset = (seed >>> (6 + 4*index)) % family.length;
    family.forEach((prop,i) => substitutions.set(prop,family[(i+offset)%family.length]));
  }
  const rename = (prop) => substitutions.get(prop) ?? prop;
  const [width,depth,height] = base.container.size;
  const xy = (x,z,w=1,d=1) => {
    if (turns===1) return [z,width-x-w];
    if (turns===2) return [width-x-w,depth-z-d];
    if (turns===3) return [depth-z-d,x];
    return [x,z];
  };
  const ids = base.items.map((_,id) => id);
  let shuffle = seed;
  for (let i=ids.length-1;i>0;i--) {
    shuffle = (Math.imul(shuffle,1664525)+1013904223) >>> 0;
    const j = shuffle%(i+1);
    [ids[i],ids[j]] = [ids[j],ids[i]];
  }
  const solution = base.solution.map((move) => {
    const [w,d] = orient(catalogue[base.items[move.id]],move.rotation).size;
    const [x,z] = xy(move.x,move.z,w,d);
    return { ...move,id:ids.indexOf(move.id),x,z,rotation:(move.rotation+turns)%4 };
  });
  const house = { ...base.house, prop:rename(base.house.prop) };
  if (house.type==='touch') {
    house.with = rename(house.with);
    house.text = `Put ${itemName(house.prop).toLowerCase()} beside ${itemName(house.with).toLowerCase()}.`;
  } else {
    house.text = house.type==='edge' ? `Keep the ${itemName(house.prop).toLowerCase()} along an edge.` :
      `Pack the ${itemName(house.prop).toLowerCase()} on layer ${house.layer+1}.`;
  }
  return {
    ...base, id:`daily-${key}`, date:key, title:'Daily Bento',
    line:`Mabel packed this Daily Puzzle for ${key}.`,
    container:{ ...base.container,size:turns%2 ? [depth,width,height] : [width,depth,height],
      blocked:base.container.blocked.map(([x,z,y]) => [...xy(x,z),y]) },
    items:ids.map((id) => rename(base.items[id])), house, group:base.group.map(rename), solution,
  };
}

export const secretLevel = {
  id:'secret-box', world:1, n:0, title:'The Secret Box', host:'mabel',
  line:'Pork-ulele, Professor Hooten and Ted-E-Bear sent snacks for a tiny celebration.',
  container:{ id:'bento_small',size:[2,2,2] }, items:['sandwich','cheese','cheese','granola','onigiri'],
  rules:['fit'], group:['cheese','cheese'],
  house:{ type:'layer',prop:'onigiri',layer:1,text:'Put the onigiri on top.' },
  solution:[{id:0,x:0,z:0,y:0,rotation:0},{id:1,x:0,z:1,y:0,rotation:0},
    {id:2,x:1,z:1,y:0,rotation:0},{id:3,x:0,z:0,y:1,rotation:0},{id:4,x:0,z:1,y:1,rotation:0}],
};
