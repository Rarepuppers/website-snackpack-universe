// Encounters must be independent of equipped items and cannot take a catch slot.
const B=require("../engine.js"),assert=require("node:assert/strict");
const found=new Set();
for(const w of B.WATERS){
  let sightings=0;
  for(let seed=1;seed<=1000;seed++){
    const options={seed,water:w.id,upgrades:{line:8,hook:5,lantern:5}};
    const cast=B.createCast(options),v=cast.sighting;
    assert.deepEqual(v,B.createCast({...options,lure:"big",weather:"rain"}).sighting);
    const short=B.createCast({water:w.id,seed});
    assert(short.hook.d>=0);
    assert(new Set(short.fish.filter(f=>f.d<=short.limit).map(f=>f.sp)).size>=3);
    if(!v)continue;
    assert(v.depth<=cast.limit && v.depth>=0);
    assert(!B.BY_ID[v.kind] && !cast.fish.some(f=>f.sp===v.kind));
    if(["blobfish","dangler"].includes(v.kind))assert(w.dark && v.depth>=31);
    found.add(v.kind);sightings++;
  }
  assert(sightings>80 && sightings<175);
  console.log(w.id,sightings,"of 1000");
}
assert.deepEqual([...found].sort(),["blobfish","dangler","hammerhead","maris","newt","pup","shrimp","squid"]);
