import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { canStartWinter, finishWinter, seasonProgress, seasonStars, migrateWinterSave } from "../winter.mjs";
const SH = createRequire(import.meta.url)("../engine.js");
const roads = SH.SIDE.filter(d => d.after);
assert.equal(roads.length, 4);
assert.equal(SH.SIDE.length, 18);
for (const d of roads) {
  assert(!SH.isOpen(d.id, {}));
  assert(SH.isOpen(d.id, { [d.after]: 1 }));
  assert.equal(SH.sideTrack(d.track).length, 1);
}
const bonus = SH.WINTER_BONUS;
for (const delivery of [...roads, bonus]) {
  for (const truck of delivery.winter ? ["pickup","sleigh"] : ["pickup"]) {
    const g = SH.createGame({delivery, truck});
    for (let i=0; i<26000 && g.status==="driving"; i++) g.step(SH.botInput(g,5.4));
    const r = SH.report(g);
    console.log(delivery.id,truck,r.status,r.kept,r.total,r.stars);
    assert.equal(r.status, "done");
    assert.equal(r.stars, 3);
  }
}
const save = {coins:0,trucks:["pickup"],mastery:{}};
migrateWinterSave(save);
const key = "winter2026", progress = seasonProgress(save,key);
for (const day of ["12-03","12-20","12-23","12-24","12-25","01-06","01-07"]) {
  const event = SH.activeEvent(new Date((day.startsWith("01") ? "2027-" : "2026-")+day+"T12:00:00"));
  assert.equal(canStartWinter(event,progress,bonus,false),day!=="01-07");
  assert.equal(canStartWinter(event,progress,SH.WINTER_ROUTES[7],true),["12-24","12-25","01-06"].includes(day));
}
const finish = (kept,status="done") => finishWinter(save,key,bonus,{earned:0,status,kept,stars:kept===4?3:1,truck:"pickup"},()=>0);
assert.deepEqual(finish(4,"failed").rewards,[]);
assert.deepEqual(finish(2).rewards,[]);
assert.deepEqual(finish(4).rewards,["Star Parcel"]);
assert.deepEqual(finish(4).rewards,[]);
assert.equal(progress.homes,10);
assert.equal(seasonStars(progress),0);
assert.equal(progress.lights,3);
assert.deepEqual(progress.orders,{});
assert.deepEqual(progress.doors,{});
const restored = JSON.parse(JSON.stringify(save));
migrateWinterSave(restored);
assert(restored.winterRewards.star_parcel);
