import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";

// Thirteen difficulty (2026-10-21). The page had one opponent strength — the
// shared app policy — so a newcomer met the hardest CPU first. Easy / Normal /
// Sharp now differ, and each keeps its own record.
//
// The ordering test runs the page's own engine and level functions (sliced out
// of the shipped HTML, not re-implemented) for seeded four-player games with a
// Sharp-strategy player in seat 0.

const html = fs.readFileSync("play/thirteen/index.html", "utf8");

function pageEngine(seed) {
  const engine = html.slice(html.indexOf("// ════ Engine"), html.indexOf("// ════ UI"));
  const levels = html.slice(html.indexOf("  function cpuEasyPlay"), html.indexOf("  var recordEl"));
  assert.ok(engine.length > 1000);
  assert.ok(levels.includes("function cpuLevelPlay"));
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const SeededMath = Object.assign(Object.create(Math), { random: rnd });
  return new Function("Math", "location", engine + "\nvar level;\n" + levels +
    "; return { initialState, applyPlay, applyPass, cpuChoosePlay, cpuLevelPlay, setLevel: function (l) { level = l; } };")(SeededMath, { search: "" });
}

function winRate(E, lvl, games) {
  E.setLevel(lvl);
  let won = 0;
  for (let g = 0; g < games; g++) {
    const st = E.initialState(g % 2 ? "classic" : "standard");
    for (let t = 0; t < 2000 && st.phase === "playing"; t++) {
      const i = st.currentPlayer;
      const play = i === 0 ? E.cpuChoosePlay(st, i) : E.cpuLevelPlay(st, i);
      if (play === "pass") {
        if (!st.lastCombo || st.lastPlayerIdx === i) throw new Error(`${lvl}: passed while leading`);
        E.applyPass(st, i);
      } else E.applyPlay(st, i, play);
    }
    assert.equal(st.phase, "gameover", `${lvl} game ${g} finished`);
    if (st.winner === 0) won++;
  }
  return won / games;
}

test("Easy, Normal and Sharp are clearly different opponents", () => {
  const E = pageEngine(20261021), N = 800;
  const easy = winRate(E, "easy", N), normal = winRate(E, "normal", N), sharp = winRate(E, "sharp", N);
  console.log(`Sharp-strategy player wins: easy ${(easy * 100).toFixed(1)}%, normal ${(normal * 100).toFixed(1)}%, sharp ${(sharp * 100).toFixed(1)}%`);
  assert.ok(easy - normal > 0.05, "Easy vs Normal win-rate gap");
  assert.ok(normal - sharp > 0.02, "Normal vs Sharp win-rate gap");
});
