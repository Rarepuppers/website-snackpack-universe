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
 for(const f of ['0001_profiles','0002_atlas','0003_keeping_up','0004_keeping_matches','0007_solo_slots'])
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
 assert.equal((await call('save',v,{...save,result:{...save.result,score:1}})).saved,true);
 assert.equal((await call('preview')).records[0].bestComposite,90);
 assert.equal((await call('preview',{},{slot:6})).status,400);
 assert.equal((await call('save',v,{slot:3,clear:true})).status,409);
 const freshSlot=await call('preview',{},{slot:5});
 assert.equal(freshSlot.snapshot,null);
 assert.equal((await call('save',freshSlot,{slot:5,label:2,run:save})).saved,true);
 const v5=await call('preview',{},{slot:5});
 assert.equal(v5.label,2);
 assert.equal((await call('save',v5,{slot:5,run:{...save,seed:save.seed}})).saved,true);
 const rotated=await call('preview',{},{slot:5});
 assert.equal(rotated.previous.runId,save.runId);
 assert.equal((await call('save',rotated,{slot:5,clear:true})).saved,true);
 assert.equal((await call('preview',{},{slot:5})).previous,null);
 assert.equal((await call('preview')).snapshot.runId,save.runId);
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

test('existing checkpoints survive upgrade, old clients and account removal',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec('PRAGMA recursive_triggers=ON');
 const migrate=f=>db.exec(readFileSync(new URL('../migrations/'+f+'.sql',import.meta.url),'utf8'));
 for(const f of ['0001_profiles','0002_atlas','0003_keeping_up','0004_keeping_matches','0005_keeping_rooms','0006_private_rooms'])migrate(f);
 db.exec("INSERT INTO users VALUES ('a','a','Jade','Tiger',0,'fox','welcome',0,0,0,0)");
 const old=JSON.stringify(checked(save));
 db.prepare("INSERT INTO keeping_saves(user_id,generation,snapshot,revision) VALUES ('a','first',?,7)").run(old);
 migrate('0007_solo_slots');
 assert.equal(db.prepare("SELECT revision FROM keeping_saves").get().revision,7);
 assert.equal(db.prepare("SELECT snapshot FROM keeping_slots").get().snapshot,old);
 const changed=JSON.stringify({...checked(save),runId:'f'.repeat(64)});
 db.prepare("UPDATE keeping_saves SET snapshot=?,revision=revision+1").run(changed);
 const slot=db.prepare("SELECT * FROM keeping_slots").get();
 assert.equal(slot.snapshot,changed);
 assert.equal(slot.previous,old);
 db.exec("DELETE FROM users");
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM keeping_slots").get().n,0);
});
