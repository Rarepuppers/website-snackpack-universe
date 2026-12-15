import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { keeping, checked } from '../src/keeping.js';
const save = {v:1,runId:'c'.repeat(64),cityId:'fictional-five-districts',mode:'quick',characterId:'casey-reed',
 seed:7202651,replayHash:'replay-sha256:'+'a'.repeat(64),lifePlan:'balanced',difficulty:'striver',
 actions:Array.from({length:8},()=>({type:'endWeek'})),result:{score:90,winWeek:8,challenge:'2026-W51'}};
test('only supported actions and result fields are stored',()=>{
 assert.equal(checked({...save,playerName:'hidden'}).playerName,undefined);
 for(const fields of [{actions:[{type:'endWeek',extra:'text'}]},{actions:[{type:'work',timeUnits:120}]},
   {seed:1},{characterId:'unknown'},{result:{score:40,winWeek:3,challenge:null}},{runId:'free text'}])
   assert.throws(()=>checked({...save,...fields}));
});
test('private save revisions, deduplication, weekly results and deletion',async()=>{
 const sql=new DatabaseSync(':memory:');
 for(const f of ['0001_profiles','0002_atlas','0003_keeping_up','0004_keeping_matches'])
   sql.exec(readFileSync(new URL('../migrations/'+f+'.sql',import.meta.url),'utf8'));
 for(const id of ['a','b'])sql.prepare("INSERT INTO users VALUES (?,?,'Jade','Tiger',0,'fox','welcome',0,0,0,0)").run(id,id);
 const db={prepare:q=>({bind:(...v)=>({
   first:async()=>sql.prepare(q).get(...v),all:async()=>({results:sql.prepare(q).all(...v)}),
   run:async()=>({meta:sql.prepare(q).run(...v)})
 })})};
 const call=(action,version={},snapshot=save,id='a')=>keeping(db,{id,adj:'Jade',noun:'Tiger',num:0},
  {action,generation:version.generation,revision:version.revision,snapshot},(value,status=200)=>({...value,status}));
 const a=await call('preview');
 await call('preview',{},save,'b');
 assert.equal((await call('save',a,save,'b')).status,409);
 assert.equal((await call('save',a)).saved,true);
 assert.equal((await call('save',a)).status,409);
 const v=await call('preview');
 assert.equal(v.challenges[0].fastestWinWeek,8);
 assert.equal((await call('save',v)).saved,true);
 const current=await call('profile');
 assert.equal(current.records[0].plays,1);
 assert.equal(current.snapshot,undefined);
 assert.equal((await call('delete',a)).status,409);
 assert.equal((await call('delete',current)).deleted,true);
 const fresh=await call('preview');
 assert.deepEqual(fresh.records,[]);
 assert.equal((await call('save',a)).status,409);
 await call('save',fresh);
 sql.exec("DELETE FROM users WHERE id='a'");
 assert.equal(sql.prepare('SELECT count(*) AS n FROM keeping_results').get().n,0);
});
