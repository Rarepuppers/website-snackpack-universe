// Lilyhook Bay balance bots. Plays the whole career in Node with the real
// engine: casts, orders, relics, weather, lures and upgrades.
//   node play/labs/lilyhook-bay/dev/sim.cjs [career|free|cast|same|data] [runs]
// Targets (PLAN 3.3):
//   free     the free Lily Pond Guide takes 45-60 minutes
//   career   the whole Guide (40 fish) takes 8-12 hours with the Full Game
//   same     a cast replays exactly from its seed
//   data     every order, decoration and reward points at something real
// Exits 1 when a target is missed, so it can gate check-all.
const BB = require("../engine.js");
const mode = process.argv[2] || "career";
const runs = +process.argv[3] || 4;
const MENU_SECONDS = 11; // cast meter, results sheet and dock between casts
let failed = false;
const fail = (msg) => { console.error("FAIL " + msg); failed = true; };

function playCast(opts, skill, rng, want) {
  const power = Math.min(1, 0.55 + skill * 0.35 + (rng() - 0.5) * 0.25);
  const g = BB.createCast(Object.assign({ power }, opts));
  let input = null, lag = 0;
  const react = Math.round((1 - skill) * 14); // frames of reaction delay
  while (g.phase !== "done" && g.t < 300) {
    if (lag-- <= 0) { input = BB.botInput(g, { skill, rng, want }); lag = react; }
    BB.step(g, input);
  }
  return g;
}

/* One player's career. full=false stops after the Lily Pond. */
function career(skill, seed, full) {
  const rng = BB.mulberry32(BB.hashSeed("career" + seed + skill));
  const save = BB.freshSave();
  const order = full ? ["lily", "kelp", "lantern", "deep"] : ["lily"];
  const total = order.reduce((n, w) => n + BB.WATER_BY_ID[w].species.length, 0);
  let time = 0, casts = 0, snags = 0, caught = 0, firstCatch = null;
  const split = {}, log = [];
  const done = (w) => BB.guideCount(save, w) === BB.WATER_BY_ID[w].species.length;
  // Core species only: optional fish such as the Willow Bass share a water but never complete it.
  const known = () => order.reduce((n, w) => n + BB.guideCount(save, w), 0);
  while (known() < total && casts < 4000) {
    const water = order.find((w) => !done(w));
    const W = BB.WATER_BY_ID[water];
    const ord = BB.orderOf(water, save.orders[water]);
    const missing = W.species.filter((id) => !save.guide[id]);
    // Weather: chase a weather-only fish every other cast; Deep is always dark.
    const needs = missing.map((id) => BB.BY_ID[id].only).filter(Boolean);
    if (ord && BB.BY_ID[ord.sp].only) needs.push(BB.BY_ID[ord.sp].only);
    const weather = needs.length && casts % 2 ? needs[0] : "clear";
    // Lure: light in the dark, Sweet for a sleepy order, else Shiny.
    const has = (l) => save.lures[l];
    let lure = "plain";
    if ((W.dark || weather === "night") && has("glow")) lure = "glow";
    else if (ord && ord.pers === "sleepy" && has("sweet")) lure = "sweet";
    else if (has("shiny")) lure = "shiny";
    const want = (f) => !save.guide[f.sp] || BB.matchesOrder(ord, f);
    const g = playCast({ seed: seed * 100000 + casts, casts, cleanup:save.cleanup, scatter:process.argv.includes('--scatter'), water, weather, lure, upgrades: save.up, relics: save.relics }, skill, rng, want);
    casts++; time += g.t + MENU_SECONDS;
    if (firstCatch == null) firstCatch = g.caught.length;
    if (g.caught.some((f) => f.snag)) snags++;
    caught += g.caught.length;
    save.pearls += g.pearls + BB.bankFind(save,g);
    let given = false;
    for (const f of g.caught) {
      save.guide[f.sp] = save.guide[f.sp] || { n: 0 };
      save.guide[f.sp].n++;
      if (!given && ord && BB.matchesOrder(ord, f)) {
        given = true; save.orders[water]++; save.pearls += ord.pearls;
        if (ord.lure) save.lures[ord.lure] = 1;
        if (ord.deco) save.decos[ord.deco] = 1;
        log.push(`${(time / 60).toFixed(0)}m ${water} order ${save.orders[water]}`);
      } else save.pearls += BB.fishValue(f);
    }
    if (g.relic && g.relic.got) save.relics[g.relic.id] = 1;
    if (done(water) && !split[water]) { split[water] = time / 60; log.push(`${(time / 60).toFixed(0)}m ${water} guide done`); }
    // Spend: the cheapest upgrade that helps here. Line only while it adds reach.
    for (;;) {
      const opts = [];
      const lineHelps = BB.reach(W, save.up) < BB.SLICE;
      const add = (k) => { const c = BB.upgradeCost(save.up, k); if (c != null && c <= save.pearls && (full || !BB.upgradeNeedsFull(save.up, k))) opts.push([k, c]); };
      if (lineHelps) add("line");
      add("hook");
      if (W.dark || needs.includes("night")) add("lantern");
      if (!opts.length) break;
      opts.sort((a, b) => a[1] - b[1]);
      save.pearls -= opts[0][1]; save.up[opts[0][0]]++;
      log.push(`${(time / 60).toFixed(0)}m ${opts[0][0]}${save.up[opts[0][0]]}`);
    }
  }
  return { casts, minutes: time / 60, snags: snags / casts, perCast: caught / casts, firstCatch, split, log, up: save.up, done: known(), total, orders: save.orders, relics: Object.keys(save.relics).length };
}

function report(full) {
  const rows = [];
  for (const [label, skill] of [["careful", 1], ["learner", 0.6], ["sloppy", 0.35]]) {
    const rs = []; for (let i = 0; i < runs; i++) rs.push(career(skill, i + 1, full));
    const avg = (f) => rs.reduce((s, r) => s + f(r), 0) / rs.length;
    const mins = avg((r) => r.minutes);
    const splits = full ? "  " + ["lily", "kelp", "lantern", "deep"].map((w) => `${w} ${(avg((r) => r.split[w] || 0) / 60).toFixed(1)}h`).join(" ") : "";
    console.log(`${label.padEnd(8)} guide ${avg((r) => r.done).toFixed(1)}/${rs[0].total}  ${full ? (mins / 60).toFixed(1) + " h" : mins.toFixed(1) + " min"}  ${avg((r) => r.casts).toFixed(0)} casts  ${avg((r) => r.perCast).toFixed(2)} fish/cast  snagged ${(avg((r) => r.snags) * 100).toFixed(0)}%  first cast ${rs.map((r) => r.firstCatch).join(",")}  relics ${avg((r) => r.relics).toFixed(1)}${splits}`);
    if (label === "learner") console.log("  run 1: up " + JSON.stringify(rs[0].up) + " orders " + JSON.stringify(rs[0].orders));
    rows.push({ label, mins, rs });
  }
  return rows;
}

if (mode === "free") {
  const rows = report(false);
  for (const r of rows) {
    if (r.rs.some((x) => x.done < x.total)) fail(`${r.label} did not finish the Lily Pond`);
    if (r.rs.some((x) => !x.firstCatch)) fail(`${r.label} caught nothing on a first cast`);
  }
  const careful = rows[0].mins, sloppy = rows[2].mins;
  if (careful < 45 || careful > 60) fail(`careful free water ${careful.toFixed(1)} min, target 45-60`);
  if (sloppy > 75) fail(`sloppy free water ${sloppy.toFixed(1)} min, over 75`);
} else if (mode === "career") {
  const rows = report(true);
  // A completed Guide alone does not establish that every request is reachable.
  const sample = rows.find(row=>row.label==="learner").rs[0];
  for(const w of BB.WATERS)if(sample.orders[w.id]!==6)fail("Incomplete orders in learner seed 1: "+w.id);
  for (const r of rows) if (r.rs.some((x) => x.done < x.total)) fail(`${r.label} did not finish the Guide`);
  const h = rows[1].mins / 60;
  if (h < 8 || h > 12) fail(`learner full Guide ${h.toFixed(1)} h, target 8-12`);
} else if (mode === "cast") {
  for (const water of BB.WATERS) {
    for (const lv of [0, 2, 4, 6, 8]) {
      const up = { line: lv, hook: Math.min(5, lv >> 1), lantern: Math.min(5, lv >> 1) };
      if (BB.reach(water, up) < 8) continue;
      let t = 0, n = 0, v = 0, deep = 0; const k = runs * 5;
      for (let i = 0; i < k; i++) { const g = playCast({ seed: i + 1, water: water.id, upgrades: up }, 0.6, BB.mulberry32(i + 7)); t += g.t; n += g.caught.length; v += BB.castValue(g); deep += g.deepest; }
      console.log(`${water.id.padEnd(8)} line ${lv} (${BB.lineDepth(up)} m) hook ${up.hook}: ${(t / k).toFixed(1)} s, ${(n / k).toFixed(2)} fish, ${(v / k).toFixed(0)} pearls, deepest ${(deep / k * water.scale).toFixed(0)} m`);
    }
  }
} else if (mode === "same") {
  for (const w of BB.WATERS) {
    const o = { seed: 42, water: w.id, weather: w.dark ? "clear" : "rain", lure: "shiny", upgrades: { line: 8, hook: 3, lantern: 2 } };
    const a = playCast(o, 0.8, BB.mulberry32(5)), b = playCast(o, 0.8, BB.mulberry32(5));
    const sig = (g) => JSON.stringify([g.t, g.caught.map((f) => f.id), g.pearls, g.lost]);
    if (sig(a) !== sig(b)) fail(`${w.id} NOT deterministic`);
    else console.log(`same ${w.id}: deterministic OK`, sig(a).slice(0, 60));
  }
} else if (mode === "data") {
  const decoSources = {};
  for (const [water, list] of Object.entries(BB.ORDERS)) {
    if (list.length !== 6) fail(`${water} has ${list.length} orders`);
    list.forEach((o, i) => {
      const sp = BB.BY_ID[o.sp];
      if (!sp || sp.water !== water) fail(`${water} order ${i} wants ${o.sp}`);
      if (o.pers && BB.PERS_BY_ID[o.pers] == null) fail(`${water} order ${i} personality ${o.pers}`);
      if (o.lure && !BB.LURE_BY_ID[o.lure]) fail(`${water} order ${i} lure ${o.lure}`);
      if (o.deco) { if (!BB.DECO_BY_ID[o.deco]) fail(`order deco ${o.deco}`); decoSources[o.deco] = `order:${water}:${i}`; }
    });
  }
  for (const [w, d] of Object.entries(BB.RELIC_DECO)) decoSources[d] = `relics:${w}`;
  for (const [n, d] of Object.entries(BB.DAILY_REWARDS)) decoSources[d] = `daily:${n}`;
  decoSources.pebbles = "guide:lily";
  for (const [k, s] of Object.entries(BB.SPOTS)) if (s.reward) decoSources[s.reward] = `spot:${k}`;
  for (const d of BB.DECOS) if (decoSources[d.id] !== d.from) fail(`deco ${d.id} from ${d.from} but given by ${decoSources[d.id]}`);
  const sets = {}; BB.DECOS.forEach((d) => { sets[d.set] = (sets[d.set] || 0) + 1; });
  if (Object.values(sets).some((n) => n < 5) || BB.DECOS.length !== 32) fail("decoration sets " + JSON.stringify(sets));
  const lures = new Set(Object.values(BB.ORDERS).flat().map((o) => o.lure).filter(Boolean));
  if (lures.size !== 6) fail("lures earned " + [...lures]);
  for (const s of BB.SPECIES) {
    const w = BB.WATER_BY_ID[s.water];
    if (s.min < 0 || s.max > w.depth || s.min >= s.max) fail(`${s.id} depth ${s.min}-${s.max}`);
    if (s.max - s.min < 8) console.log(`  note: ${s.id} lives in only ${s.max - s.min} m`);
  }
  for (let d = 0; d < 60; d++) {
    const key = new Date(2027, 0, 1 + d).toISOString().slice(0, 10);
    const s = BB.dailySpot(key);
    if (!BB.BY_ID[s.sp] || BB.BY_ID[s.sp].water !== s.water) fail("daily " + JSON.stringify(s));
  }
  // v1 saves migrate without losing anything.
  const v1 = { v: 1, pearls: 321, up: { line: 3, hook: 2 }, guide: { minnow: { n: 2, best: 1, rare: false } }, relics: { teacup: 1 }, bowl: [{ sp: "koi", size: 2, pers: 1, rare: false }], casts: 9, sound: false, buzz: true };
  const m = BB.migrateSave(v1);
  if (m.pearls !== 321 || BB.lineDepth(m.up) < 42 || m.up.hook !== 2 || m.tanks.bowl.fish.length !== 1 || !m.guide.minnow || m.settings.sound !== false) fail("v1 migration " + JSON.stringify(m));
  const again = BB.migrateSave(JSON.parse(JSON.stringify(m)));
  if (JSON.stringify(again) !== JSON.stringify(m)) fail("v2 migration is not stable");
  const old = BB.freshSave();
  Object.assign(old,{v:2,casts:10,tank:"abyss",pearls:4321});
  old.done.lily=1; old.settings.sound=false; old.orders.lily=6;
  old.tanks.abyss.fish.push({sp:"minnow",rare:true,size:2,pers:0});
  delete old.frames;
  const upgraded=BB.migrateSave(old);
  if(!upgraded.frames.lily || upgraded.settings.tips || upgraded.v!==3)fail("Missing v2 rewards");
  upgraded.frame="lily";
  const saved=BB.migrateSave(JSON.parse(JSON.stringify(upgraded)));
  if(saved.tank!=="abyss" || saved.frame!=="lily" || !saved.tanks.abyss.fish[0]?.rare ||
     saved.orders.lily!==6 || saved.pearls!==4321 || saved.settings.sound)fail("Lost v3 progress");
  if (!failed) console.log(`data OK: 40 fish, 24 orders, 32 decorations in ${Object.keys(sets).length} sets, 6 lures, daily spots, v1–v3 save migration`);
}
if (failed) process.exit(1);
