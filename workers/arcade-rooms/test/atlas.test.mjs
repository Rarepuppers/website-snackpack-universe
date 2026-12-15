import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { atlas, checked, merge } from '../src/atlas.js';

const data = () => ({v:1,best:30,returns:1,stamps:{'stamp.guided-tour':'2026-12-10'},seals:{},achievements:{},
  daily:{'2026-12-10':[30,3,8,2]},countries:{Japan:[5,4,3]},outlines:{}});
test('Atlas accepts only named fields, country keys, milestones and bounded numeric results', () => {
  assert.deepEqual(checked({...data(),name:'guest',answers:[42]}),data());
  for (const extra of [{daily:{'2026-11-31':[30,1,8,0]}},{countries:{Japan:[2,3,1]}},
    {stamps:{unknown:'2026-12-11'}},{outlines:{'2026-12-11':[1,7,100]}},{countries:{other:[1,1,1]}}]) {
    assert.throws(() => checked({...data(),...extra}));
  }
});
test('independent dates combine, shared dates retain first results and retries are idempotent', () => {
  const other = {...data(),best:70,countries:{Japan:[2,2,2],Brazil:[1,1,0]},daily:{'2026-12-11':[70,7,8,6]}};
  const merged = merge(data(),other);
  assert.equal(merged.returns,2);
  assert.equal(merged.best,70);
  assert.deepEqual(merged.countries,{Japan:[5,4,3],Brazil:[1,1,0]});
  assert.deepEqual(merge(merged,other),merged);
  assert.deepEqual(merge(merged,{...other,daily:{'2026-12-10':[50,5,8,5]}}),merged);
});
test('D1 schema supports concurrent writes, rejects stale links and cascades account deletion', async () => {
  const sql = new DatabaseSync(':memory:');
  for (const file of ['0001_profiles','0002_atlas']) sql.exec(readFileSync(new URL('../migrations/'+file+'.sql',import.meta.url),'utf8'));
  for (const id of ['a','b']) sql.prepare("INSERT INTO users VALUES (?,?, 'Jade','Tiger',0,'fox','welcome',0,0,0,0)").run(id,id);
  const db = {prepare:query => ({bind:(...values) => ({
    first:async () => sql.prepare(query).get(...values),
    run:async () => ({meta:sql.prepare(query).run(...values)})
  })})};
  const call = (id,action,generation,snapshot) => atlas(db,{id,adj:'Jade',noun:'Tiger',num:0},
    {action,generation,snapshot},(result,status=200) => ({...result,status}));
  const {generation} = await call('a','preview');
  await call('b','preview');
  assert.equal((await call('b','sync',generation,data())).status,409);
  await Promise.all([call('a','sync',generation,data()),call('a','sync',generation,{...data(),best:42,daily:{'2026-12-13':[42,4,8,2]}})]);
  const {snapshot} = await call('a','profile');
  assert.equal(snapshot.returns,2);
  assert.equal(snapshot.best,42);
  assert.equal((await call('b','profile')).snapshot,null);
  assert.equal((await call('a','delete',generation)).deleted,true);
  const fresh = await call('a','preview');
  assert.notEqual(fresh.generation,generation);
  assert.equal((await call('a','sync',generation,data())).status,409);
  sql.exec("DELETE FROM users WHERE id='a'");
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM atlas_saves WHERE user_id='a'").get().n,0);
  sql.close();
});
