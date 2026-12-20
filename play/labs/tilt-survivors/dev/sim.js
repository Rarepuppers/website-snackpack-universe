// Plays whole runs with the test bot through the real engine.
// node play/labs/tilt-survivors/dev/sim.js [games] classic [practice]          Classic survival read (default 40)
// node play/labs/tilt-survivors/dev/sim.js [games] survivors [table] [difficulty] [character]
// node play/labs/tilt-survivors/dev/sim.js same                                same seed and inputs must give the same run
// BAL='{"rollSpeed0":1.7}' overrides BALANCE (Classic); SBAL='{...}' overrides SURVIVORS.
// TILT=1 makes the bot steer by tilt, with a hand that takes a moment to turn. Without it the bot drags,
// so it cannot show the effect of a tilt handling change. Compare TILT runs with each other, not the gates.
// Gates: Classic is a bot read (phase 0 aimed for a 2 to 4 minute median);
// Survivors: the bot clears Bistro Counter on Standard in 30 to 60% of runs.
const TS = require(process.env.ENGINE || "../engine.js");
if (process.env.BAL) Object.assign(TS.BALANCE, JSON.parse(process.env.BAL));
if (process.env.SBAL) Object.assign(TS.SURVIVORS, JSON.parse(process.env.SBAL));

const HAND = 1 - Math.exp(-TS.DT / 0.1);
function steerBy(g, skill, hand) {
  const input = TS.botInput(g, skill);
  if (!process.env.TILT) return input;
  hand.x += ((input.tx - g.player.x) / 2.2 - hand.x) * HAND;
  hand.y += ((input.ty - g.player.y) / 2.2 - hand.y) * HAND;
  return { kind: "tilt", x: hand.x, y: hand.y, tap: input.tap };
}

function play(seed, opts, skill = 1, cap = 15 * 60) {
  const g = TS.createGame(Object.assign({ seed }, opts));
  const hand = { x: 0, y: 0 };
  let peak = 0, bossAt = {};
  while ((g.status === "playing" || g.status === "cards" || g.status === "countdown") && g.time < cap) {
    if (g.status === "cards") g.pick(TS.botPick(g));
    g.step(steerBy(g, skill, hand));
    for (const e of g.events) if (e.type === "boss" || e.type === "boss-down") bossAt[e.type + ":" + e.kind] = Math.round(g.time);
    if (g.crumbs.length > peak) peak = g.crumbs.length;
  }
  return { time: g.time, clock: g.clock, score: Math.round(g.score), kills: g.kills, trays: g.traysUsed, cause: g.cause, bestMult: g.bestMult,
    peak, cleared: g.cleared, cards: g.cardsTaken, bosses: g.bossesBeaten, coins: Math.floor(g.coins), bossAt };
}

function pct(list, p) { const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

const arg = process.argv[2];
if (arg === "same") {
  require("./check-formations.js");
  require("./check-rings.js");
  require("./check-objectives.js");
  let ok = true;
  for (const opts of [{ mode: "classic" }, { mode: "survivors", table: "freezer", character: "pork" }]) {
    const a = play(7, opts, 1, 240), b = play(7, opts, 1, 240);
    const same = JSON.stringify(a) === JSON.stringify(b);
    ok = ok && same;
    console.log(`${opts.mode}: ${same ? "same: OK" : "same: FAILED"}`, JSON.stringify(a));
  }
  // A fully upgraded Vortex makes a second core. Every position must stay a real number.
  const g = TS.createGame({ seed: 7, mode: "survivors", table: "bistro" });
  let finite = true, vortices = 0;
  for (let i = 0; i < 60 * 240; i++) {
    g.hearts = 3;
    if (g.status === "cards") {
      Object.assign(g.W.vortex, { cores: 2 });
      g.pick(TS.botPick(g));
    }
    g.step(TS.botInput(g, 1));
    vortices = Math.max(vortices, g.vortices.length);
    if ([g.player, ...g.vortices, ...g.crumbs].some((o) => !Number.isFinite(o.x) || !Number.isFinite(o.y))) { finite = false; break; }
  }
  ok = ok && finite && vortices >= 2;
  console.log(`double vortex: ${finite && vortices >= 2 ? "OK" : "FAILED"}`);
  // Automatic picks never leave the run waiting, and match picking the same cards by hand.
  const runPicks = (auto) => {
    const r = TS.createGame({ seed: 11, mode: "survivors", table: "bistro" });
    r.autoPick = auto;
    let waited = 0;
    for (let i = 0; i < 60 * 180; i++) {
      r.step(TS.botInput(r, 1));
      if (r.status === "cards") { waited++; while (r.status === "cards") r.pick(TS.botPick(r), true); }
    }
    return { waited, key: [r.score, r.kills, r.cardsTaken, r.player.x, r.player.y].join() };
  };
  const auto = runPicks(true), hand = runPicks(false);
  const picksOk = auto.waited === 0 && hand.waited > 3 && auto.key === hand.key;
  ok = ok && picksOk;
  console.log(`auto picks: ${picksOk ? "OK" : "FAILED"}`);
  // A Banquet run meets both bosses and can be finished.
  {
    let met = 0, won = false;
    for (let seed = 1; seed <= 8 && !won; seed++) {
      const r = TS.createGame({ seed, mode: "banquet", table: "bistro" });
      r.autoPick = true; met = 0;
      while ((r.status === "playing" || r.status === "cards") && r.time < 900) {
        r.step(TS.botInput(r, 1));
        for (const e of r.events) if (e.type === "boss") met++;
      }
      won = r.cleared && met === 2 && r.course === TS.BANQUET.courses;
    }
    ok = ok && won;
    console.log(`banquet: ${won ? "OK" : "FAILED"}`);
  }
  // Every stage can be finished with its skill star.
  for (const st of TS.STAGES) {
    let won = false;
    for (let seed = 1; seed <= 8 && !won; seed++) {
      const r = TS.createGame({ seed, mode: "survivors", stage: st.id });
      r.autoPick = true;
      while (r.status === "playing" && r.time < 300) r.step(TS.botInput(r, 1));
      won = r.cleared && st.skill.value(r) >= st.skill.need;
    }
    ok = ok && won;
    console.log(`${st.id}: ${won ? "OK" : "FAILED"}`);
  }
  process.exit(ok ? 0 : 1);
}

const games = Number(arg) || 40, mode = process.argv[3] || "classic";
const opts = mode === "survivors"
  ? { mode, table: process.argv[4] || "bistro", difficulty: process.argv[5] || "standard", character: process.argv[6] || "corgi" }
  : { mode, practice: process.argv[4] === "practice" };
for (const skill of mode === "survivors" ? [1] : [1, 0.4]) {
  const runs = [];
  const t0 = Date.now();
  for (let i = 1; i <= games; i++) runs.push(play(i * 101, opts, skill));
  const times = runs.map((r) => r.clock), causes = {};
  for (const r of runs) causes[r.cause || "timeout"] = (causes[r.cause || "timeout"] || 0) + 1;
  console.log(`${JSON.stringify(opts)} skill ${skill}: ${games} runs in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log(`  survival p25 ${mmss(pct(times, 0.25))}  median ${mmss(pct(times, 0.5))}  p75 ${mmss(pct(times, 0.75))}  max ${mmss(Math.max(...times))}`);
  console.log(`  median score ${pct(runs.map((r) => r.score), 0.5)}  kills ${pct(runs.map((r) => r.kills), 0.5)}  trays ${pct(runs.map((r) => r.trays), 0.5)}  best graze x${pct(runs.map((r) => r.bestMult), 0.5)}  peak crumbs ${pct(runs.map((r) => r.peak), 0.5)}`);
  if (mode === "survivors") {
    const cleared = runs.filter((r) => r.cleared).length;
    console.log(`  cleared ${cleared}/${games} (${Math.round((100 * cleared) / games)}%)  mid boss beaten ${runs.filter((r) => r.bosses >= 1).length}  median cards ${pct(runs.map((r) => r.cards), 0.5)}  coins ${pct(runs.map((r) => r.coins), 0.5)}`);
  }
  console.log(`  ended by ${JSON.stringify(causes)}`);
}
