// Headless rules, determinism and bots: node dev/sim.mjs
import assert from 'node:assert/strict';
import { HUNTS } from '../data/bakery-hills.js';
import {placeById} from '../data/places.js';
import { cardFor, makeHunt, spotsFor, dailySeed } from '../crowd.js';
import { createHunt, saveHunt, tap, tray, stars, compass, compassReady } from '../engine.js';
import { resolvePick, tapRadius } from '../pick.js';
import { mulberry32, shuffle } from '../rng.js';
import { uniqueProblems, spreadProblems, ELEVATION } from '../fairness.js';

const place=placeById(process.env.WH_PLACE);
console.log(place.name);
const row = {}; let fails = 0;
const test = (name, fn) => { try { const r = fn(); console.log('PASS', name, r ?? ''); } catch (e) { fails++; console.log('FAIL', name, e.message); } };
const size = h => h.cast + h.story + h.animal + h.object;

test('spots', () => { const n = spotsFor(place).length; assert(n >= 600, `${n} spots`); return `${n} spots`; });
test('determinism', () => { for (const c of [150, 300, 600]) for (const h of [1, 2, 3, 4]) assert.deepEqual(makeHunt(place, h, 7, c), makeHunt(place, h, 7, c)); });
test('seeds differ', () => assert.notDeepEqual(makeHunt(place, 1, 1, 300).targets, makeHunt(place, 1, 2, 300).targets));
test('authored sizes', () => { for (const h of [1, 2, 3, 4]) assert.equal(makeHunt(place, h, 0, 600).targets.length, size(HUNTS[h])); });
test('365 daily seeds', () => {
  let re = 0, worst = 0;
  for (let d = 0; d < 365; d++) {
    const date = new Date(Date.UTC(2026, 11, 10 + d)).toISOString().slice(0, 10), m = makeHunt(place, 'daily', dailySeed(date), 600);
    assert.equal(uniqueProblems(m.figures, m.targets).length, 0); assert.deepEqual(spreadProblems(m.figures, m.targets, place.bounds), []);
    re += m.rerolls; worst = Math.max(worst, m.rerolls);
  }
  return `all fair; ${(re / 365).toFixed(1)} re-rolls on average, worst ${worst}`;
});
test('50 shuffle seeds',()=>{
  for (let seed=0;seed<50;seed++) {
    const scene=makeHunt(place,'shuffle',seed,600);
    assert.deepEqual(uniqueProblems(scene.figures,scene.targets),[]);
    assert.deepEqual(spreadProblems(scene.figures,scene.targets,place.bounds),[]);
  }
});
test('authored district briefs',()=>{
  const textMatches = [];
  let total = 0;
  for (const [index, {name, count, bounds}] of place.districts.entries()) {
    const scene = makeHunt(place, index + 1, 0, count);
    assert.equal(scene.figures.length, count);
    assert.deepEqual(scene.bounds, bounds);
    if (index === place.districts.length - 1) assert.deepEqual(bounds, place.bounds);
    for (const axis of ['x', 'z']) {
      assert(bounds[axis + '0'] >= place.bounds[axis + '0'] && bounds[axis + '1'] <= place.bounds[axis + '1'], name);
    }
    assert.deepEqual(uniqueProblems(scene.figures, [...scene.targets, scene.golden]), []);
    if (place.cast) assert(scene.targets.some(id => scene.figures[id].look === place.hostId));

    const cards = scene.figures.map(cardFor);
    let state = createHunt(scene);
    assert.equal(tap(state, scene.golden, 0).type, 'golden');
    for (const [order, id] of scene.targets.entries()) {
      const {name: label, clue} = cards[id];
      assert(label && clue);
      const matches = scene.figures.filter(figure => figure.id !== id
        && cards[figure.id].name === label && cards[figure.id].clue === clue);
      if (matches.length) textMatches.push({hunt: name, id, label, clue, matches: matches.map(figure => figure.id)});
      assert(!matches.length || index > 0, `${name} has an ambiguous first-hunt clue for figure ${id}`);
      const time = (order + 1) * 20000;
      assert.equal(tray(state)[0], id);
      assert.equal(compass(state, time)?.id, id);
      assert.equal(tap(state, id, time).type, 'found');
      state = createHunt(scene, saveHunt(state));
      total++;
    }
    assert.deepEqual(tray(state), []);
    assert(state.goldenFound);
  }
  for (const match of textMatches) console.log('  Same text, different portrait:', JSON.stringify(match));
  return `${total} target cards, ${place.districts.length} golden snacks, ${textMatches.length} text overlaps for playtest`;
});
test('generation is quick', () => { const t = performance.now(); for (let i = 0; i < 20; i++) makeHunt(place, 'daily', 900 + i, 600); const ms = (performance.now() - t) / 20; assert(ms < 400, `${ms} ms`); return `${ms.toFixed(0)} ms on this Mac`; });
test('difficulty rises', () => {
  const avg = h => { let n = 0, sum = 0; for (let s = 0; s < 40; s++) { const m = makeHunt(place, h, s, 600); for (const id of m.targets) { sum += m.scores[id]; n++; } } return sum / n; };
  const [a,b,c,d]=[1,2,3,4].map(avg); assert(a<Math.min(b,c) && d>Math.max(b,c), `${a} ${b} ${c} ${d}`); return [a,b,c,d].map(x=>x.toFixed(2)).join(' / ');
});
test('rules', () => {
  const m = makeHunt(place, 1, 3, 300), s = createHunt(m), npc = m.figures.find(f => f.kind === 'npc' && !m.targets.includes(f.id)).id;
  assert.equal(tray(s).length, 5); assert.equal(tap(s, null, 0).type, 'none'); assert.equal(tap(s, npc, 10).type, 'wrong');
  assert.equal(tap(s, npc, 20).bubble, false); assert.equal(tap(s, 'gag:sheep', 30).fresh, true); assert.equal(tap(s, 'gag:sheep', 40).fresh, false);
  tap(s, npc, 50); tap(s, npc, 60); assert.equal(tap(s, npc, 70).rest, true); assert.equal(tap(s, m.targets[0], 80).type, 'resting');
  const last = m.targets.at(-1); assert(!tray(s).includes(last)); assert.equal(tap(s, last, 5000).type, 'found'); assert.equal(tap(s, last, 5001).type, 'again');
  assert(compass(s, 6000)); assert.equal(compass(s, 7000), null); assert(compassReady(s, 26000));
  const back = createHunt(m, JSON.parse(JSON.stringify(saveHunt(s)))); assert.deepEqual(tray(back), tray(s));
  for (const id of m.targets.slice(0, -1)) tap(s, id, 30000); assert.deepEqual(stars(s), { clear: true, sharp: true, golden: false });
});
test('pick', () => {
  const is = k => k === 't';
  assert.equal(resolvePick([], is), null); assert.equal(resolvePick([{ key: 'a', dist: 5, hit: true }, { key: 't', dist: 6 }], is), 't');
  assert.equal(resolvePick([{ key: 'a', dist: 5, hit: true }, { key: 't', dist: 12 }], is), 'a'); assert(tapRadius(31, false) < tapRadius(90, false));
});
// Searcher: sweeps the map in rows at the default zoom. Each target needs some
// on-screen time before it is noticed, longer when harder. A model, not a person.
function searcher(m) {
  const scale = 56, vw = 780 / scale, vh = 390 / (scale * Math.sin(ELEVATION)), b = place.bounds, need = {}, speed = 2.2;
  for (const id of m.targets) need[id] = 2.5 + m.scores[id] * 16;
  const s = createHunt(m), xs = [b.x0 + vw / 2, Math.max(b.x0 + vw / 2, b.x1 - vw / 2)], rows = [];
  for (let z = b.z0 + vh / 2; z < b.z1; z += vh * .8) rows.push(Math.min(z, b.z1 - vh / 2));
  let t = 0, x = xs[0], dir = 1, r = 0, first = null;
  while (s.doneAt === null && t < 1200) {
    t += .25; x += dir * speed * .25;
    if (x > xs[1] || x < xs[0]) { dir *= -1; r = (r + 1) % rows.length; x = Math.max(xs[0], Math.min(xs[1], x)); }
    for (const id of tray(s)) { const f = m.figures[id]; if (Math.abs(f.x - x) < vw / 2 && Math.abs(f.z - rows[r]) < vh / 2 && (need[id] -= .25) <= 0) { tap(s, id, t * 1000); first ??= t; t += 1; break; } }
  }
  return { t, first };
}
// Spammer: taps figures blindly, four times a second, as fast as the rest rule allows.
function spammer(m, seed) {
  const s = createHunt(m); let t = 0;
  for (const f of shuffle(mulberry32(seed), m.figures)) { while (t < s.restUntil) t += 50; tap(s, f.id, t); t += 250; if (s.doneAt !== null) break; }
  return t / 1000;
}
const med = a => a.sort((x, y) => x - y)[a.length >> 1];
test('bots', () => {
  for (const count of [150, 300, 600]) for (const h of [1, 2, 3, 4]) {
    const runs = Array.from({ length: 30 }, (_, i) => makeHunt(place, h, i, count)), se = runs.map(searcher), sp = runs.map(spammer);
    row[`${count} figures, hunt ${h}`] = { 'searcher first find s': +med(se.map(r => r.first)).toFixed(1), 'searcher clear s': Math.round(med(se.map(r => r.t))), 'blind tapping s': Math.round(med(sp)) };
  }
  console.table(row);
  const r = n => row[n];
  assert(r('600 figures, hunt 1')['searcher first find s'] < 20); assert(r('600 figures, hunt 1')['searcher clear s'] < 240); assert(r('600 figures, hunt 4')['searcher clear s'] < 720);
  for (const count of [300, 600]) for (const hunt of [1, 2, 3, 4]) {
    const stats = r(`${count} figures, hunt ${hunt}`);
    assert(stats['blind tapping s'] > stats['searcher clear s'], `blind tapping beats search at ${count}, hunt ${hunt}`);
  }
});
process.exit(fails ? 1 : 0);
