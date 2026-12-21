import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {autoQuality,canInvite,observe,remember} from '../polish.mjs'
const B=createRequire(import.meta.url)('../engine.js')
const auto=autoQuality('high')
for(let i=0;i<10;i++)assert.equal(auto(34,'fishing',false),undefined)
assert.equal(auto(60,'dock',false),'standard')
for(let i=0;i<5;i++)assert.equal(auto(34,'tank',false),undefined)
assert.equal(auto(34,'tank',false),'low')
for(let i=0;i<61;i++)assert.equal(auto(60,'tank',false),undefined)
assert.equal(auto(60,'dock',false),'standard')
const old=B.freshSave()
delete old.journal
old.casts=25
assert(B.migrateSave(old).journal.invited)
const save=B.freshSave()
const g={water:B.WATER_BY_ID.kelp,scale:2,sighting:{kind:'squid',depth:15}}
assert.equal(observe(g,.4,true,'a'),undefined)
assert.equal(observe(g,.3,false,'a'),undefined)
assert.equal(observe(g,.25,true,'a'),undefined)
const entry=observe(g,.25,true,'a')
assert.equal(entry.depth,30)
remember(save.journal,entry)
assert.equal(observe(g,.7,true,'b'),undefined)
remember(save.journal,{...entry,day:'b'})
assert.deepEqual(B.migrateSave(JSON.parse(JSON.stringify(save))).journal.visitors.squid,{...entry,first:'a',day:'b',n:2})
const eligible={native:true,full:false,review:false,confirmed:true,online:true}
save.guide.koi={n:3}
save.journal.returns=2
save.casts=2
assert(!canInvite(save,eligible))
save.casts=3
assert(canInvite(save,eligible))
for(const key of Object.keys(eligible))assert(!canInvite(save,{...eligible,[key]:!eligible[key]}))
save.journal.invited=true
assert(!canInvite(B.migrateSave(save),eligible))
console.log("PASS automatic graphics transitions, journal migration, sighting visibility and invitation gates")
