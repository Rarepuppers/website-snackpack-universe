const S = require("../engine.js");
const assert = require("node:assert/strict");
const roads = S.sideTrack("honey");
assert.equal(roads.length,4);
for (const level of [2,3]) {
  let done=0, perfect=0;
  for (const delivery of roads) for (const truck of ["pickup","van"]) for (const v of [5,6,7]) {
    const opts = {delivery,truck,upgrades:S.rivalUpgrades(level)};
    const g=S.createGame(opts);
    while (g.status==="driving" && g.clock<200) g.step(S.botInput(g,v));
    const r=S.report(g);
    if (r.status==="done") done++;
    if (r.stars===3) perfect++;
    if (v===6) assert.deepEqual(S.ghostPath(opts,g.rec).report,r);
  }
  console.log("Level",level,done,"/ 24 finished,",perfect,"perfect");
  if (level===3) assert(done>=20);
}
