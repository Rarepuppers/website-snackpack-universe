// Plays whole levels with bots through the real physics.
// node play/labs/tabletop-hole/dev/sim.js            every level: careful, expert and lazy bots, 12 runs each
// node play/labs/tabletop-hole/dev/sim.js 30 [level] more runs, one level (index or id)
// node play/labs/tabletop-hole/dev/sim.js same       the same seed and inputs must give the same game
// node play/labs/tabletop-hole/dev/sim.js layout     prop counts and edible mass per level
// BAL='{"growth":1.2}' overrides BALANCE for tuning.
// Gate (PLAN section 8): careful bot 1 star or more, expert 3 stars, lazy fails;
// early size-ups every 6 to 10 s.
const TH = require("../engine.js");
if (process.env.BAL) Object.assign(TH.BALANCE, JSON.parse(process.env.BAL));

// Bots vary by run through their own random stream; the table layout stays the
// level's (seed = level seed), as a player would see it.
// Every campaign table, in the order a player meets them.
const WORLDS = ["Bakery Hills","Honey Harbour","Chilli Ridge"];
const TABLES = [...TH.LEVELS, ...TH.PAID_LEVELS.harbour, ...TH.PAID_LEVELS.ridge];

function play(level, style, run, opts = {}) {
  const g = TH.createGame({ level: TABLES[level] });
  const rand = TH.rng(run * 7919 + style.length);
  const mem = {};
  let earlyFrenzy = false;
  while (g.status === "playing") {
    g.step(TH.botInput(g, style, rand, mem));
    for (const e of g.drain()) if (e.type === "frenzy" && g.hole.tier === 0) earlyFrenzy = true;
  }
  const r = Object.assign(g.result, { earlyFrenzy });
  const gaps = [];
  for (let i = 1; i < g.tierAt.length && i <= 5; i++) gaps.push(g.tierAt[i] - g.tierAt[i - 1]);
  return Object.assign(r, { gaps, stageAt: g.stageAt, end: g.time });
}

function med(list) { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; }
const f1 = (x) => (x == null || Number.isNaN(x) ? "-" : x.toFixed(1));

const arg = process.argv[2];
if (arg === "same") {
  let bad = 0;
  for (let li = 0; li < TABLES.length; li++) {
    for (const style of ["expert", "careful"]) {
      const prints = [0, 1].map(() => {
        const g = TH.createGame({ level: TABLES[li] }), rand = TH.rng(99), mem = {}, marks = [];
        while (g.status === "playing") { g.step(TH.botInput(g, style, rand, mem)); if (g.steps % 600 === 0) marks.push(g.fingerprint()); }
        marks.push(g.fingerprint());
        return marks.join(",");
      });
      if (prints[0] !== prints[1]) { bad++; console.log(`level ${li} ${style}: DIFFERENT`); }
    }
  }
  console.log(bad ? "same: FAIL" : "same: OK (every level, expert and careful, fingerprints every 10 s match)");
  process.exit(bad ? 1 : 0);
}
if (arg === "layout") {
  TABLES.forEach((L, li) => {
    const g = TH.createGame({ level: TABLES[li] }), counts = {};
    g.props.forEach((p) => { counts[p.type] = (counts[p.type] || 0) + 1; });
    console.log(`${li} ${L.name}: ${g.props.length} props, edible mass ${g.edibleMass.toFixed(1)}, target ${L.target}`);
    console.log("   " + Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", "));
  });
  const tiers = [];
  for (let n = 0; n < TH.BALANCE.tiers; n++) tiers.push(`${n}:r${TH.tierRadius(n).toFixed(2)}/m${TH.tierMass(n).toFixed(1)}`);
  console.log("tiers " + tiers.join(" "));
  process.exit(0);
}

const runs = Number(arg) || 12;
const only = process.argv[3];
let fail = 0, early = 0;
const clockUse = []; // how much of the clock the careful bot needs
TABLES.forEach((L, li) => {
  if (only != null && only !== String(li) && only !== L.id) return;
  console.log(`\nLevel ${li + 1} ${L.name} (${L.time} s, par ${L.par} s, target ${L.target})`);
  const want = { careful: (s) => s >= 1, expert: (s) => s === 3, lazy: (s) => s === 0 };
  for (const style of ["careful", "expert", "lazy"]) {
    const res = [];
    for (let k = 0; k < runs; k++) res.push(play(li, style, k + 1));
    const stars = [0, 0, 0, 0];
    res.forEach((r) => stars[r.stars]++);
    const pass = res.filter((r) => want[style](r.stars)).length;
    const gaps = res.flatMap((r) => r.gaps);
    const line = `${style.padEnd(8)} stars 0/1/2/3 = ${stars.join("/")}  pass ${pass}/${runs}` +
      `  mass med ${f1(med(res.map((r) => r.mass)))}  target at med ${f1(med(res.filter((r) => r.targetAt != null).map((r) => r.targetAt)))} s` +
      `  tier med ${med(res.map((r) => r.tier))}  eaten ${Math.round(100 * med(res.map((r) => r.cleared)))}%` +
      `  ends med ${f1(med(res.map((r) => r.end)))} s  frenzies med ${med(res.map((r) => r.frenzies))}  golden ${res.filter((r) => r.golden).length}/${runs}` +
      `  first 5 size-ups med gap ${f1(med(gaps))} s` + (L.town ? `  town opens med ${f1(med(res.map((r) => r.stageAt ?? NaN).filter((x) => !Number.isNaN(x))))} s  finale ${res.filter((r) => r.finale).length}/${runs}` : "");
    console.log(line);
    early += res.filter((r) => r.earlyFrenzy).length;
    if (style === "careful") clockUse[li] = med(res.map((r) => { const total = L.time + (L.layers || []).reduce((sum, x) => sum + (x.addTime || 0), 0); return (r.targetAt ?? total) / total; }));
    // A drifting bot may win one run in six; the others need 80%.
    const need = style === "lazy" ? runs - Math.max(1, Math.floor(runs / 6)) : Math.ceil(runs * 0.8);
    if (pass < need) { fail++; console.log(`^ needs ${need}/${runs}`); }
  }
});
if (only == null) {
  const use = WORLDS.map((name, w) => med(clockUse.slice(w * 12, w * 12 + 12)));
  console.log("\nclock used to reach the goal: " + WORLDS.map((name, w) => `${name} ${Math.round(use[w] * 100)}%`).join(", "));
  const bands = [[.40,.55],[.50,.65],[.55,.70]];
  use.forEach((share, w) => {
    if (share < bands[w][0] - .005 || share > bands[w][1] + .005) { fail++; console.log(`${WORLDS[w]} should use ${bands[w].map(x => Math.round(x * 100) + "%").join(" to ")} of its clocks`); }
    if (w && share < use[w - 1]) { fail++; console.log(`${WORLDS[w]} is easier than ${WORLDS[w - 1]}`); }
  });
}
if (early) { fail++; console.log(`Frenzy fired before the first size-up in ${early} run(s)`); }
console.log(fail ? `\nbots: ${fail} check(s) failed` : "\nbots: OK (every band passes in 80% of runs or more)");
process.exit(fail ? 1 : 0);
