import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalogueURL, validateCatalogue } from '../catalogue.js';
import { canLift, complete, createGame, drop, lift, orient, preview, undo } from '../engine.js';
import { levels } from '../levels.js';

const catalogue = validateCatalogue(JSON.parse(readFileSync(catalogueURL, 'utf8')));
const wedge = catalogue.wedge;
assert.deepEqual(wedge.shape, [[0,0,0],[1,0,0],[0,1,0]]);
assert.deepEqual(orient(wedge).size,[2,2,1]);
assert.deepEqual(orient(wedge,1,true).size,[2,1,2]);
assert.equal(orient(catalogue.juice,0,true),null);
assert.deepEqual(orient(catalogue.sandwich,1).size,[1,2,1]);
assert.throws(() => validateCatalogue({ wedge: { ...wedge, shape: [[0,0,0],[1,0,0],[0,0,1]] } }),
  /invalid \[x,z,y\] footprint/);

for (const level of levels) {
  const game = createGame(level,catalogue);
  for (const { id,x,z,y,rotation,tipped } of level.solution) {
    assert.ok(drop(game,id,x,z,rotation,tipped), `${level.id}: item ${id} must drop`);
    assert.equal(game.placements.get(id).y,y,`${level.id}: item ${id} height`);
  }
  assert.ok(complete(game));
  assert.ok(undo(game));
  assert.ok(!complete(game));
}

const sample = createGame({
  container: { size:[2,1,2] }, items: ['cheese','onigiri','apple','juice'],
}, catalogue);
assert.equal(preview(sample,0,2,0).kind,'blocked');
assert.equal(preview(sample,3,0,0,0,true).kind,'rule');
assert.ok(drop(sample,0,0,0));
assert.ok(!drop(sample,0,0,0));
assert.ok(drop(sample,1,0,0));
assert.equal(sample.placements.get(1).y,1);
assert.equal(preview(sample,2,0,0).kind,'blocked');
assert.ok(!canLift(sample,0));
assert.ok(!lift(sample,0));
assert.ok(lift(sample,1));
assert.ok(canLift(sample,0));
assert.equal(undo(sample).type,'lift');
assert.ok(!canLift(sample,0));
assert.equal(undo(sample).type,'drop');
assert.ok(canLift(sample,0));
assert.ok(lift(sample,0));
assert.equal(undo(sample).type,'lift');

const roof = createGame({ container:{size:[1,1,3],blocked:[[0,0,1]]}, items:['cheese'] },catalogue);
assert.equal(preview(roof,0,0,0).y,2,'A drop cannot pass through a suspended blocker');
const slot = createGame(levels[6],catalogue);
assert.equal(preview(slot,0,0,0).kind,'blocked');
assert.equal(preview(slot,0,0,0,1).kind,'blocked');
assert.equal(preview(slot,0,0,0,0,true).kind,'fit','Level 7 requires a tip for the sandwich');

const dimensions = {
  2: [[4,3,2],[5,4,3],[6,4,3]],
  3: [[6,5,4]],
};
const groups = { 2: [], 3: [] };
for (const [id, item] of Object.entries(catalogue)) {
  if (item.milestone !== 'm3') continue;
  const world = id.startsWith('c_') || id.startsWith('parcel_') ? 3 : 2;
  const last = dimensions[world].at(-1);
  const options = [orient(item), orient(item,1), orient(item,0,true), orient(item,1,true)].filter(Boolean);
  const fits = (box) => options.some(({ size }) => size.every((length, axis) => length <= box[axis]));
  assert.ok(fits(last), `${id} cannot fit its world's largest planned container`);
  groups[world].push({ id, earliestFixture: dimensions[world].find((box) => fits(box)) });
}
assert.equal(groups[2].length,14);
assert.equal(groups[3].length,15);
assert.deepEqual(groups[2].filter(({earliestFixture}) => earliestFixture[2] > 2).map(({id}) => id),
  ['milk'],'Only the upright milk requires a taller World 2 slot; cereal may lie down');

console.log('PASS · 10 Phase 0 drop sequences, orientation, support surfaces, lift, blocked cells and undo');
console.log('PASS · 29 draft World 2/3 items, valid shapes/tags and individual fit in planned containers');
console.log('World 2 upright milk first fits 5 × 4 × 3. World 3 fixture check uses 6 × 5 × 4.');
