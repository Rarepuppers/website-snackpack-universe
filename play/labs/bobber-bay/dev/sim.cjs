// Bobber Bay phase 0 balance bots. Plays the Lily Pond career in Node with
// the real engine and reports how long the free water takes.
//   node play/labs/bobber-bay/dev/sim.cjs [career|cast|same] [runs]
// Targets (PLAN 3.3): a careful player finishes the Guide in 45-60 minutes;
// the first cast catches something; most casts are not cut short by a snag.
const BB = require("../engine.js");
const mode = process.argv[2] || "career";
const runs = +process.argv[3] || 6;
const MENU_SECONDS = 11; // cast meter, results sheet and dock between casts

function playCast(seed, up, relics, skill, rng, want) {
  const power = Math.min(1, 0.55 + skill * 0.35 + (rng() - 0.5) * 0.25);
  const g = BB.createCast({ seed, upgrades: up, relics, power });
  let input = null, lag = 0;
  const react = Math.round((1 - skill) * 14); // frames of reaction delay
  while (g.phase !== "done" && g.t < 300) {
    if (lag-- <= 0) { input = BB.botInput(g, { skill, rng, want }); lag = react; }
    BB.step(g, input);
  }
  return g;
}

function career(skill, seed) {
  const rng = BB.mulberry32(BB.hashSeed("career" + seed + skill));
  const save = { pearls: 0, up: { line: 0, hook: 0 }, guide: {}, relics: {} };
  let time = 0, casts = 0, snags = 0, caught = 0, firstCatch = null;
  const log = [];
  while (Object.keys(save.guide).length < BB.SPECIES.length && casts < 600) {
    const want = {};
    BB.SPECIES.forEach((s) => { if (!save.guide[s.id]) want[s.id] = 1; });
    const g = playCast(seed * 1000 + casts, save.up, save.relics, skill, rng, want);
    casts++; time += g.t + MENU_SECONDS;
    if (firstCatch == null) firstCatch = g.caught.length;
    if (g.caught.some((f) => f.snag)) snags++;
    caught += g.caught.length;
    save.pearls += BB.castValue(g);
    g.caught.forEach((f) => { save.guide[f.sp] = (save.guide[f.sp] || 0) + 1; });
    if (g.relic && g.relic.got) save.relics[g.relic.id] = 1;
    // Spend: whichever affordable upgrade is cheaper, Line on a tie.
    for (;;) {
      const opts = ["line", "hook"].map((k) => [k, BB.upgradeCost(save.up, k)]).filter(([, c]) => c != null && c <= save.pearls);
      if (!opts.length) break;
      opts.sort((a, b) => a[1] - b[1]);
      save.pearls -= opts[0][1]; save.up[opts[0][0]]++;
      log.push(`${(time / 60).toFixed(1)}m ${opts[0][0]}${save.up[opts[0][0]]}`);
    }
  }
  return { casts, minutes: time / 60, snags: snags / casts, perCast: caught / casts, firstCatch, relics: Object.keys(save.relics).length, up: save.up, log, done: Object.keys(save.guide).length };
}

if (mode === "career") {
  for (const [label, skill] of [["careful", 1], ["learner", 0.6], ["sloppy", 0.35]]) {
    const rs = []; for (let i = 0; i < runs; i++) rs.push(career(skill, i + 1));
    const avg = (k) => rs.reduce((s, r) => s + r[k], 0) / rs.length;
    console.log(`${label.padEnd(8)} guide ${avg("done").toFixed(1)}/10  ${avg("minutes").toFixed(1)} min  ${avg("casts").toFixed(0)} casts  ${avg("perCast").toFixed(2)} fish/cast  snagged ${(avg("snags") * 100).toFixed(0)}%  first cast ${rs.map((r) => r.firstCatch).join(",")}  relics ${avg("relics").toFixed(1)}`);
    if (label === "learner") console.log("  upgrades (run 1): " + rs[0].log.join(", "));
  }
} else if (mode === "cast") {
  for (let lv = 0; lv < BB.UPGRADES.line.levels.length; lv++) {
    const up = { line: lv, hook: Math.min(3, lv) };
    let t = 0, n = 0, v = 0, deep = 0;
    for (let i = 0; i < runs * 5; i++) { const g = playCast(i + 1, up, {}, 0.6, BB.mulberry32(i + 7)); t += g.t; n += g.caught.length; v += BB.castValue(g); deep += g.deepest; }
    const k = runs * 5;
    console.log(`line ${lv} (${BB.lineDepth(up)} m) hook ${up.hook}: ${(t / k).toFixed(1)} s, ${(n / k).toFixed(2)} fish, ${(v / k).toFixed(0)} pearls, deepest ${(deep / k).toFixed(1)} m`);
  }
} else if (mode === "same") {
  const a = playCast(42, { line: 3, hook: 2 }, {}, 0.8, BB.mulberry32(5));
  const b = playCast(42, { line: 3, hook: 2 }, {}, 0.8, BB.mulberry32(5));
  const sig = (g) => JSON.stringify([g.t, g.caught.map((f) => f.id), g.pearls]);
  if (sig(a) !== sig(b)) { console.error("NOT deterministic"); process.exit(1); }
  console.log("same: deterministic OK", sig(a));
}
