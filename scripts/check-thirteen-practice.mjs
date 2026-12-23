import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("play/thirteen/index.html", "utf8");
const engine = html.slice(html.indexOf("// ════ Engine"), html.indexOf("// ════ UI"));
const E = new Function("location", engine + "; return { identifyCombo, legalCombos, applyPass, applyPlay, cpuChoosePlay };")({ search: "" });
const training = new Function("window", "module", fs.readFileSync("play/thirteen/training.js", "utf8") +
  "; return [window.SnackPackThirteenTraining, module.exports];");
const [curriculum, Practice] = training({}, { exports: {} });

for (const activity of [...curriculum.lessons, ...curriculum.challenges]) {
  test(`authored proof solves ${activity.title}`, () => {
    for (const step of activity.steps) {
      const state = Practice.position(step, E.identifyCombo);
      const ids = [...state.players.flatMap(player => player.hand), ...(state.lastCombo?.cards ?? [])].map(card => card.id);
      assert.equal(new Set(ids).size, ids.length);
      assert.equal(ids.every(id => /^(?:[1-9]|1[0-3])-[0-3]$/.test(id)), true);
      if (step.opening) assert.equal(ids.length, 52);
      if (step.table) assert.ok(state.lastCombo);
      const attempts = [];
      let lostLead = false;
      for (const action of step.proof) {
        assert.equal(state.currentPlayer, 0);
        if (action === "pass") {
          assert.ok(state.lastCombo);
          attempts.push("pass");
          E.applyPass(state, 0);
        } else {
          const combo = E.legalCombos(state, 0).find(move =>
            move.cards.length === action.length && move.cards.every(card => action.includes(card.id)));
          assert.ok(combo);
          attempts.push(combo);
          E.applyPlay(state, 0, combo);
        }
        if (step.goal.kind !== "win") continue;
        for (let turn = 0; state.phase === "playing" && state.currentPlayer !== 0; turn++) {
          assert.ok(turn < 12);
          const seat = state.currentPlayer;
          const move = E.cpuChoosePlay(state, seat);
          if (move === "pass") E.applyPass(state, seat);
          else {
            lostLead = true;
            E.applyPlay(state, seat, move);
          }
        }
      }
      assert.equal(Practice.meetsGoal(step.goal, attempts, state.winner === 0, lostLead), true);
    }
  });
}
