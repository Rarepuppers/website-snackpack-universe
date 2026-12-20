import assert from 'node:assert/strict';
import { createWorld, fire, splitBall, snowburst } from '../engine.js';
import { startTricks, trackTrick, collection, equipped } from '../honours.js';
import { stageById } from '../stages.js';
import { cards } from '../cards.js';

const world = createWorld(stageById('bh-01'));
fire(world, 0);
splitBall(world, world.balls[0]);
splitBall(world, world.balls[1]);
assert.deepEqual(world.balls.map(b => b.id), [0, 1, 2, 3, 4]);
snowburst(world, 250, 450, 1000);
const snow = world.events.filter(e => e.type === 'peg' && e.kind === 'gold');
assert.ok(snow.length > 1 && snow.every(e => e.ballId == null));

const gold = (id, ballId = 0) => ({ type: 'peg', kind: 'gold', id, ballId });
const flip = { type: 'flip', descending: true, ballId: 0 };
const bell = { type: 'bell', ballId: 1 };
const run = {};
function expect(rank, ...events) {
  run.tricks = startTricks();
  const fx = [];
  for (const event of [...events, { type: 'shot-end' }]) trackTrick(run, event, fx);
  assert.deepEqual(fx, rank ? [{ type: 'trick', rank }] : []);
}
expect(0, flip, gold(1, 1));
expect(0, flip, { ...flip, descending: false }, gold(1));
expect(0, flip, { type: 'drain', ballId: 0 }, gold(1));
expect(0, bell, gold(1));
expect(0, gold(1), gold(1, 2));
expect(0, flip, ...snow);
expect(1, gold(1), gold(2, 1));
expect(2, flip, gold(1), gold(2), { type: 'last-gold' }, bell, gold(3, 1));
expect(3, flip, gold(1), bell, gold(2, 1), { type: 'last-gold' });
expect(0, gold(1, 1));
run.rushStarted = true;
expect(0, flip, gold(1));
assert.equal(run.bestTrick, 3);

const save = { stamps: { unknown: true }, kit: { finish: 'grand' } };
assert.equal(equipped(save), '');
for (const card of cards.filter(c => c.id.startsWith('bh-'))) save.stamps[card.id] = true;
assert.deepEqual(collection(save).filter(p => p.earned).map(p => p.id), ['bakery']);
for (const card of cards) save.stamps[card.id] = true;
assert.equal(equipped(save), 'grand');
assert.equal(collection(save).filter(p => p.earned).length, 5);
delete save.stamps['cc-06'];
assert.equal(equipped(save), '');
assert.deepEqual(collection(save).at(-1).missing.map(c => c.id), ['cc-06']);
console.log('Split identities, trick priority, Rush, Snowburst and finish eligibility passed');
