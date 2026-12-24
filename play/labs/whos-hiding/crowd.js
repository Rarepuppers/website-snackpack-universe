import { zone, TOUR_COUNT } from './grand-tour.js';
// Deterministic crowd and hunt placement: place + seed + hunt + count in,
// figures and targets out. Same input, same crowd, on every device.
import { mulberry32, pick, shuffle, hash } from './rng.js';
import { districtKit, HEAD_NAMES, HELD_NAMES, SHIRTS, LEGS, SKINS, HAIRS, ANIMAL_COLOURS, OBJECTS, CAST } from './data/kit.js';
import { REGIONAL_AUTHORED } from './data/regional-authored.js';
import { AUTHORED } from './data/authored.js';
import { HUNTS } from './data/bakery-hills.js';
import { ALL_PROP_DIMS, figureRect, propRect, visibility, minVisibleFor, difficulty, keyOf, uniqueProblems, spreadProblems } from './fairness.js';

const MAX_SPOTS = 1100;
const spotCache = new WeakMap();
export function spotsFor(place) {
  if (spotCache.has(place)) return spotCache.get(place);
  const rng = mulberry32(place.seed), b = place.bounds;
  const spots = place.stage.spots.map(([x, z]) => ({ x, z, y: place.stage.y }));
  const solid = [...place.props, ...place.gags.map(g => g.prop)].map(([type, x, z, deg, scale]) => {
    let [w, d] = ALL_PROP_DIMS[type];
    if (Math.abs(deg % 180) > 45) [w, d] = [d, w];
    return { x, z, w: w * scale / 2 + .2, d: d * scale / 2 + .2 };
  });
  for (let i = 0; i < 60000 && spots.length < (place.tour?TOUR_COUNT+160:MAX_SPOTS); i++) {
    const x = b.x0 + .5 + rng() * (b.x1 - b.x0 - 1), z = b.z0 + .9 + rng() * (b.z1 - b.z0 - 1.4);
    if (place.water?.some(([wx,wz,w,d])=>Math.abs(x-wx)<w/2+.12 && Math.abs(z-wz)<d/2+.12)) continue;
    if (solid.some(s => Math.abs(x - s.x) < s.w && Math.abs(z - s.z) < s.d)) continue;
    if (spots.some(s => (s.x - x) ** 2 + (s.z - z) ** 2 < .22)) continue;
    spots.push({ x, z, y: 0 });
  }
  spotCache.set(place, spots);
  return spots;
}
const round = n => Math.round(n * 1000) / 1000;
function npc(rng, spot, id, kit) {
  return { id, kind: 'npc', x: round(spot.x), z: round(spot.z), y: spot.y, rot: round((rng() - .5) * 1.9),
    scale: rng() < .22 ? .78 : round(.94 + rng() * .14), phase: round(rng() * 6.28), body: pick(rng, kit.bodies), pose: pick(rng, kit.poses),
    head: pick(rng, kit.heads), held: rng() < .6 ? 'none' : pick(rng, kit.held.slice(1)), shirt: Math.floor(rng() * SHIRTS.length),
    legs: pick(rng, LEGS), skin: pick(rng, SKINS), hair: pick(rng, HAIRS) };
}
const animal = (rng, f, kit) => { f.kind = 'animal'; f.look = pick(rng, kit.animals); f.colour = Math.floor(rng() * ANIMAL_COLOURS.length); f.scale = 1; };

function attempt(place, huntId, seed, count, authored) {
  const rng = mulberry32(seed), hunt = HUNTS[huntId];
  const district = place.districts?.[huntId - 1];
  const reducedBand = count < district?.count ? district.reducedCrowdBand : undefined;
  const band = reducedBand ?? hunt.band;
  const kit = districtKit(district ? huntId - 1 : seed & 3);
  if(place.tour){
    kit.bodies=['round','child','tall'];
    kit.poses=['stand','walk','wave','carry'];
    kit.held.push('lantern');
    kit.animals.push(...['goat','hare','hen','puppy'].filter(a=>!kit.animals.includes(a)));
  }
  const b = district && count <= district.count ? district.bounds : place.bounds;
  const pad=place.free?undefined:{x:.15,top:.24};
  const available = spotsFor(place).filter(spot => spot.x > b.x0 && spot.x < b.x1 && spot.z > b.z0 && spot.z < b.z1);
  const spots = shuffle(rng, available).slice(0, count);
  const figures = spots.map((s, i) => { const f = npc(rng,s,i,kit); if (rng()<.07) animal(rng,f,kit); return f; });
  const rects = [...figures.map(figureRect), ...[...place.props, ...place.gags.map(g => g.prop)].map(propRect)];
  const roster=shuffle(rng,place.cast?place.cast.map(id=>CAST.find(entry=>entry.id===id)):CAST.slice(0,6));
  const cast=place.hostId && place.cast ? [roster.find(entry=>entry.id===place.hostId),...roster.filter(entry=>entry.id!==place.hostId)] : roster;
  const wanted = [
    ...cast.slice(0,hunt.cast).map(c => ({ kind: 'cast', look: c.id })),
    ...Array.from({ length: hunt.story }, () => ({ kind: 'npc' })),
    ...shuffle(rng, kit.animals).slice(0, hunt.animal).map(look => ({ kind: 'animal', look })),
    ...shuffle(rng, OBJECTS).slice(0, hunt.object).map(o => ({ kind: 'object', look: o.id })),
  ];
  const taken = [];
  if (authored) {
    for (const target of authored.targets) {
      const slot = figures[target.id];
      if (!slot || slot.x!==target.x || slot.z!==target.z) throw new Error('Authored anchor moved in hunt '+huntId+' at figure '+target.id);
      figures[target.id]={...target};
      rects[target.id]=figureRect(figures[target.id]);
      taken.push(figures[target.id]);
    }
  } else {
    const order = shuffle(rng, wanted);
    order.push({ kind: 'golden', look: 'golden' });
    const pool = shuffle(rng, figures.map(f => f.id));
    const quarter = f => (f.x > (b.x0 + b.x1) / 2 ? 1 : 0) + (f.z > (b.z0 + b.z1) / 2 ? 2 : 0);
    const clear = f => f.x > b.x0 + 1.2 && f.x < b.x1 - 1.2 && taken.every(t => Math.hypot(t.x - f.x, t.z - f.z) > 2);
    for (let i = 0; i < order.length; i++) {
      const want = order[i];
      let done = false;
      // Round the four quarters, then anywhere, so the first tray is spread out.
      for (const wholeMap of [false, true]) {
        for (const id of pool) {
          const f = figures[id];
          if(place.tour && i<30 && zone(f.x)!==i%3) continue;
          if (!wholeMap && quarter(f) !== i % 4) continue;
          if (taken.includes(f) || !clear(f)) continue;
          const trial = { ...f, kind: want.kind };
          if (want.look) trial.look = want.look;
          if (want.kind === 'animal') trial.colour = Math.floor(rng() * ANIMAL_COLOURS.length);
          if (want.kind === 'npc') { if (f.kind !== 'npc') continue; trial.held = f.held === 'none' ? pick(rng, kit.held.slice(1)) : f.held; }
          else trial.scale = 1;
          if (want.kind !== 'npc') trial.rot = round((rng() - .5) * .8);
          rects[id] = figureRect(trial);
          if(place.tour && trial.kind==='npc' && taken.some(t=>t.kind==='npc' && outfitKey(t)===outfitKey(trial))) continue;
          const seen = visibility(trial, rects, rects[id],pad), score = difficulty(trial, figures, seen);
          if (seen < minVisibleFor(want.kind, hunt.minVisible) || score > band[1] || (score < band[0] && !wholeMap)) { rects[id] = figureRect(f); continue; }
          figures[id] = trial; taken.push(trial); done = true; break;
        }
        if (done) break;
      }
      if (!done) return null;
    }
  }
  const golden = taken.pop().id, targets = taken.map(t => t.id);
  // Re-roll anyone in the crowd who looks like a target.
  const keys = new Set(taken.map(keyOf)), special = new Set([...targets, golden]);
  if (keys.size !== taken.length) return null;
  for (const f of figures) if (!special.has(f.id)) for (let n = 0; n < 40 && keys.has(keyOf(f)); n++) {
    if (f.kind === 'animal') { f.look = pick(rng, kit.animals); f.colour = Math.floor(rng() * ANIMAL_COLOURS.length); }
    else { f.head = pick(rng, kit.heads); f.shirt = Math.floor(rng() * SHIRTS.length); }
  }
  if (uniqueProblems(figures, targets).length || spreadProblems(figures, targets, b).length) return null;
  const scores = {}, seen = {};
  for (const id of [...targets, golden]) {
    seen[id] = visibility(figures[id], rects, rects[id],pad);
    if (seen[id] < minVisibleFor(figures[id].kind, hunt.minVisible)) return null;
    scores[id] = difficulty(figures[id], figures, seen[id]);
  }
  return { place: place.id, huntId, count: figures.length, bounds: b, figures, targets, golden, scores, seen };
}
// Match the visible accessories, including the base names of tinted variants.
// Pose is not a reliable distinction at thumbnail size.
export function outfitKey(f) {
  return [f.shirt, HEAD_NAMES[f.head], HELD_NAMES[f.held]].join('|');
}
function separateOutfits(made) {
  const targets = new Set(made.targets);
  const outfits = new Set(made.targets.map(id=>made.figures[id]).filter(f=>f.kind==='npc').map(outfitKey));
  for (const f of made.figures) {
    if (f.kind==='npc' && !targets.has(f.id) && outfits.has(outfitKey(f))) f.held='none';
  }
}

export function makeHunt(place, huntId, seed, count, useAuthored = true) {
  const authoring = place.free ? AUTHORED : REGIONAL_AUTHORED[place.id];
  const pinned = useAuthored && seed===0 && place.districts?.[huntId-1]?.count===count ? authoring?.[huntId-1] : null;
  if (pinned) {
    const made=attempt(place,huntId,hash(`${place.id}:${huntId}:${seed}:${pinned.rerolls}`),count,pinned);
    if(!made) throw new Error('Authored fairness failed in hunt '+huntId);
    separateOutfits(made);
    return {...made,seed,rerolls:pinned.rerolls};
  }
  for (let n = 0; n < 60; n++) {
    const made = attempt(place, huntId, hash(`${place.id}:${huntId}:${seed}:${n}`), count);
    if (made) {
      if(place.tour) separateOutfits(made);
      return { ...made, seed, rerolls: n };
    }
  }
  // A fixed, tested layout is preferable to a dead end. Keep the requested seed for resume.
  if ((huntId==='daily' || huntId==='shuffle') && seed!==0)
    return {...makeHunt(place,huntId,0,count),seed,fallback:true};
  throw new Error(`No fair hunt: ${place.id} ${huntId} ${seed} ${count}`);
}
export const dailySeed = localDate => hash(`daily:${localDate}`);
const animalClues = {
  puppy:'Floppy ears and a curled tail', cat:'Pointed ears and an upright tail',
  hen:'A red comb and a fan of tail feathers', goose:'A long neck and a straight orange beak',
};
export function cardFor(f) {
  if (f.variant==='mailBundle') return {name:'Mail bundle',clue:'Flat letters, crossed straps and a round seal'};
  if (f.variant==='tallGift') return {name:'Tall gift',clue:'A tall box tied with two loops of ribbon'};
  if (f.extra==='crew') return {name:'Parade crew',clue:'A striped cap and a sash'};
  if (f.extra==='marshal') return {name:'Major Merriweather',clue:'Denim vest, feathered cap and a baton'};
  if (f.kind === 'cast') { const c = CAST.find(c => c.id === f.look); return { name: c.name, clue: c.clue }; }
  if (f.kind === 'object') { const o = OBJECTS.find(o => o.id === f.look); return { name: o.name, clue: o.clue }; }
  if (f.kind === 'golden') return { name: 'Golden snack', clue: 'Something shiny' };
  if (f.kind === 'animal') { const c = ANIMAL_COLOURS[f.colour][0]; return { name: `${c[0].toUpperCase()}${c.slice(1)} ${f.look}`, clue: animalClues[f.look] ?? 'Look low down' }; }
  if (f.held==='none') return {name:SHIRTS[f.shirt][0]+' top',clue:HEAD_NAMES[f.head]};
  return { name: `${SHIRTS[f.shirt][0][0].toUpperCase()}${SHIRTS[f.shirt][0].slice(1)} top`, clue: `${HEAD_NAMES[f.head]}, holding ${HELD_NAMES[f.held]}`.replace(/^a /, 'A ').replace(/^s/, 'S').replace(/^l/, 'L') };
}
