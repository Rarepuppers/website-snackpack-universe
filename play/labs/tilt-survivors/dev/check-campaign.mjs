// Deterministic reachability probes, not player win rates. Use the mobile
// gravity cadence and production filter. Keep the old bot for comparisons.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
const TS = createRequire(import.meta.url)("../engine.js");
const code = await readFile(new URL("../tilt.js", import.meta.url));
const { TiltInput, tiltSettings, tiltTuning } = await import("data:text/javascript;base64," + code.toString("base64"));
const settings = tiltSettings({ tiltPreset: "standard" });
const seeds = Number(process.env.TILT_SEEDS || 32);
const character = process.env.TILT_HERO || "corgi";
const targets = process.argv.slice(2);
const missing = [];
assert(Number.isSafeInteger(seeds) && seeds > 0);
assert(TS.CHARACTERS[character]?.free);
for (const id of targets) assert(TS.STAGES.some(s => s.id === id), id);

function run(st, control, seed) {
  const g = TS.createGame({ seed, mode: "survivors", stage: st.id, character });
  g.autoPick = true;
  const motion = new TiltInput();
  motion.setNeutral({ x: 0, y: 0, z: 1 });
  let next = 0, firstFreeze;
  while (g.status === "playing" && g.time < 300) {
    const input = TS.botInput(g, 1, control !== "trayTilt");
    if (control === "drag") g.step(input);
    else {
      const dx = input.tx - g.player.x, dy = input.ty - g.player.y;
      const ms = g.frame * 1000 * TS.DT;
      const a = Math.atan2(dy, dx);
      const r = Math.min(1, Math.hypot(dx, dy) / 2.2) * tiltTuning.fullAngle * Math.PI / 180;
      while (next <= ms) {
        motion.sample(Math.cos(a) * Math.sin(r), Math.sin(a) * Math.sin(r), Math.cos(r), next);
        next += 32;
      }
      const tilt = motion.read(ms, settings);
      assert(Number.isFinite(tilt.x + tilt.y));
      g.step({ kind: "tilt", ...tilt, tap: input.tap });
    }
    if (st.ice && firstFreeze === undefined) firstFreeze = g.events.find(e => e.type === "freeze")?.n;
  }
  if (g.cleared && st.boss) assert.equal(g.bossesBeaten, 1);
  return { g, firstFreeze };
}

for (const table of TS.TABLE_IDS) {
  const stages = TS.STAGES.filter(s => s.table === table);
  assert.deepEqual(stages.map(s => s.id), Array.from({ length: 10 }, (_, i) => table + "-" + (i + 1)));
  for (const st of stages) {
    if (targets.length && !targets.includes(st.id)) continue;
    for (const control of st.ice ? ["drag", "tilt", "trayTilt"] : ["drag", "tilt"]) {
      let wins = 0, skills = 0, clean = 0, best = 0, empty = 0, missed = 0;
      for (let seed = 1; seed <= seeds; seed++) {
        const { g, firstFreeze } = run(st, control, seed);
        if (firstFreeze === 0) empty++;
        if (firstFreeze === undefined) missed++;
        if (!g.cleared) continue;
        wins++;
        if (!g.hits) clean++;
        best = Math.max(best, st.skill.value(g));
        if (g.skillDone || st.skill.value(g) >= st.skill.need) skills++;
      }
      console.log(st.id, character, control, JSON.stringify({ seeds, wins, skills, clean, best, ...(st.ice && { empty, missed }) }));
      if (!skills && control !== "trayTilt") missing.push(st.id + "/" + control);
    }
  }
}
assert.deepEqual(missing, [], "No skill clear in " + seeds + " seeds");
