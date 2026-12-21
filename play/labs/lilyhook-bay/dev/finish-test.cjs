// Compare against the pre-finish lab. Override the baseline with a local file.
const assert=require('node:assert/strict')
const vm=require('node:vm')
const src=process.argv[2]?require('node:fs').readFileSync(process.argv[2],'utf8'):
  require('node:child_process').execFileSync('git',['show','00832382:play/labs/lilyhook-bay/engine.js'],{cwd:__dirname,encoding:'utf8'})
const ctx={module:{exports:{}}}
vm.runInNewContext(src,ctx)
const original=ctx.module.exports,B=require('../engine.js')
const ids=Object.keys(B.BY_ID)
for(const m of [1,2,3,6]){
  const bins=Array(6).fill(0)
  for(let j=0;j<10000;j++){
    const k=B.finishFor((j+.5)/10000,m*.04)
    assert.equal(B.finishFor(j/10000,m*.04),k)
    bins[k]++
  }
  assert.deepEqual(bins,[7500-400*m,2500,325*m,60*m,13*m,2*m])
}
for(const sp of ids)for(let k=0;k<6;k++){
  const s=B.freshSave()
  s.tanks.bowl.fish=[{sp,rare:true},{sp,rare:false},{sp,finish:k,favourite:true}]
  s.guide[sp]={n:15,best:3,rare:true}
  const loaded=B.migrateSave(JSON.parse(JSON.stringify(s)))
  assert.deepEqual(loaded.tanks.bowl.fish.map(f=>f.finish),[2,0,k])
  assert.equal(loaded.tanks.bowl.fish[2].rare,k>=2)
  assert(loaded.tanks.bowl.fish[2].favourite)
  assert.deepEqual(loaded.guide[sp],s.guide[sp])
}
let count=0
const simple=g=>JSON.parse(JSON.stringify(g,(k,v)=>k==="finish"?undefined:v))
const seen=new Set()
for(const water of B.WATERS)for(const lure of B.LURES)for(const weather of B.WEATHER){
  for(let seed=1;seed<=12;seed++){
    const opts={water:water.id,lure:lure.id,weather:weather.id,seed,power:.94,upgrades:{line:8,hook:3,lantern:3}}
    const a=original.createCast(opts),b=B.createCast(opts)
    assert.deepEqual(simple(a),simple(b))
    for(const f of b.fish){
      assert.equal(ids.includes(f.sp),f.finish!==undefined)
      if(f.finish!=null)seen.add(f.sp)
      assert.equal(B.fishValue(f),original.fishValue(f))
    }
    assert.equal(a.rng(),b.rng())
    count++
  }
}
assert.equal(seen.size,40)
console.log("PASS 40,000 interval checks, 240 migrations,",count,"paired casts and payouts")
