// Deterministic reachability probe. Simulated Tilt follows the mobile stage harness.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const TS = createRequire(import.meta.url)("../engine.js");
const smooth = 1 - Math.exp(-TS.DT / 0.1);
const missing = [];
const seeds = Number(process.env.TILT_SEEDS || 32);
assert(Number.isSafeInteger(seeds) && seeds > 0);
for (const table of TS.TABLE_IDS) {
  const stages = TS.STAGES.filter(s => s.table === table);
  assert.deepEqual(stages.map(s => s.id), Array.from({ length: 10 }, (_, i) => table + "-" + (i + 1)));
  for (const st of stages) {
    if (process.argv.length > 2 && !process.argv.includes(st.id)) continue;
    for (const control of ["drag", "tilt"]) {
      let wins = 0, skills = 0, clean = 0, best = 0;
      for (let seed = 1; seed <= seeds; seed++) {
        const g = TS.createGame({ seed, mode: "survivors", stage: st.id });
        g.autoPick = true;
        let x = 0, y = 0;
        while (g.status === "playing" && g.time < 300) {
          const input = TS.botInput(g, 1);
          if (control === "drag") g.step(input);
          else {
            x += ((input.tx - g.player.x) / 2.2 - x) * smooth;
            y += ((input.ty - g.player.y) / 2.2 - y) * smooth;
            g.step({ kind: "tilt", x, y, tap: input.tap });
          }
        }
        if (!g.cleared) continue;
        wins++;
        if (st.boss) assert.equal(g.bossesBeaten, 1);
        if (!g.hits) clean++;
        best = Math.max(best, st.skill.value(g));
        if (g.skillDone || st.skill.value(g) >= st.skill.need) skills++;
      }
      console.log(st.id, control, { wins, skills, clean, best });
      if (!skills) missing.push(st.id + "/" + control);
    }
  }
}
assert.deepEqual(missing, [], `No skill clear in ${seeds} seeds`);
