// Plays whole runs with the test bot through the real engine.
// node play/labs/tilt-survivors/dev/sim.js [games] [difficulty]   survival read (default 40, standard)
// node play/labs/tilt-survivors/dev/sim.js same                   same seed and inputs must give the same run
// BAL='{"rollSpeed0":1.7}' overrides BALANCE for tuning.
// Phase 0 gate: the bot's median run should land between 2 and 4 minutes.
const TS = require("../engine.js");
if (process.env.BAL) Object.assign(TS.BALANCE, JSON.parse(process.env.BAL));

function play(seed, difficulty = "standard", skill = 1, cap = 15 * 60) {
  const g = TS.createGame({ seed, difficulty });
  let peak = 0;
  while (g.status === "playing" && g.time < cap) {
    g.step(TS.botInput(g, skill));
    if (g.crumbs.length > peak) peak = g.crumbs.length;
  }
  return { time: g.time, score: Math.round(g.score), kills: g.kills, trays: g.traysUsed, cause: g.cause, bestMult: g.bestMult, peak, grazeTime: g.grazeTime };
}

function pct(list, p) { const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

const arg = process.argv[2];
if (arg === "same") {
  const a = play(7), b = play(7);
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(ok ? "same: OK" : "same: FAILED", JSON.stringify(a));
  process.exit(ok ? 0 : 1);
}

const games = Number(arg) || 40, difficulty = process.argv[3] || "standard";
for (const skill of [1, 0.4]) {
  const runs = [];
  const t0 = Date.now();
  for (let i = 1; i <= games; i++) runs.push(play(i * 101, difficulty, skill));
  const times = runs.map((r) => r.time), causes = {};
  for (const r of runs) causes[r.cause || "timeout"] = (causes[r.cause || "timeout"] || 0) + 1;
  console.log(`${difficulty} skill ${skill}: ${games} runs in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log(`  survival p25 ${mmss(pct(times, 0.25))}  median ${mmss(pct(times, 0.5))}  p75 ${mmss(pct(times, 0.75))}  max ${mmss(Math.max(...times))}`);
  console.log(`  median score ${pct(runs.map((r) => r.score), 0.5)}  kills ${pct(runs.map((r) => r.kills), 0.5)}  trays ${pct(runs.map((r) => r.trays), 0.5)}  best graze x${pct(runs.map((r) => r.bestMult), 0.5)}  peak crumbs ${pct(runs.map((r) => r.peak), 0.5)}`);
  console.log(`  ended by ${JSON.stringify(causes)}`);
}
