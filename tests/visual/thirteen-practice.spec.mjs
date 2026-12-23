import { test, expect } from "@playwright/test";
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
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every(id => /^(?:[1-9]|1[0-3])-[0-3]$/.test(id))).toBe(true);
      if (step.opening) expect(ids).toHaveLength(52);
      if (step.table) expect(state.lastCombo).toBeTruthy();
      const attempts = [];
      let lostLead = false;
      for (const action of step.proof) {
        expect(state.currentPlayer).toBe(0);
        if (action === "pass") {
          expect(state.lastCombo).toBeTruthy();
          attempts.push("pass");
          E.applyPass(state, 0);
        } else {
          const combo = E.legalCombos(state, 0).find(move =>
            move.cards.length === action.length && move.cards.every(card => action.includes(card.id)));
          expect(combo).toBeTruthy();
          attempts.push(combo);
          E.applyPlay(state, 0, combo);
        }
        if (step.goal.kind !== "win") continue;
        for (let turn = 0; state.phase === "playing" && state.currentPlayer !== 0; turn++) {
          expect(turn).toBeLessThan(12);
          const seat = state.currentPlayer;
          const move = E.cpuChoosePlay(state, seat);
          if (move === "pass") E.applyPass(state, seat);
          else {
            lostLead = true;
            E.applyPlay(state, seat, move);
          }
        }
      }
      expect(Practice.meetsGoal(step.goal, attempts, state.winner === 0, lostLead)).toBe(true);
    }
  });
}

test("practice uses the table, keeps solo stats and restores the paused board", async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => 0.999; });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/play/thirteen/");
  const cards = page.locator("#t-hand button");
  const startingCards = await cards.evaluateAll(elements => elements.map(card => card.dataset.id));
  await page.locator("#t-learn summary").click();
  await page.getByRole("button", { name: "Open with 3♠" }).click();
  await page.getByRole("button", { name: "3 of spades", exact: true }).click();
  await page.locator("#t-play").click();
  await expect(page.locator("#t-practice-prompt")).toContainText("legal combination");
  await expect(page.locator("#t-tablecards")).toHaveText("3");
  await page.locator("#t-practice-next").click();
  await expect(page.locator("#t-record")).toHaveText("0–0");
  expect(await cards.evaluateAll(elements => elements.map(card => card.dataset.id))).toEqual(startingCards);
  await expect(page.getByRole("button", { name: /Open with 3♠.*Complete/ })).toBeFocused();
});

test("pace and high contrast persist after reload", async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => 0.999; });
  await page.goto("/play/thirteen/");
  await page.getByRole("button", { name: "Table settings" }).click();
  await page.getByLabel("Game speed").selectOption("fast");
  await page.getByRole("switch", { name: "High-contrast cards" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".thirteen-table")).toHaveClass(/th-high-contrast/);
  await page.getByRole("button", { name: "Sort by suit" }).click();
  await expect(page.locator("#t-hand button").nth(1)).toHaveAttribute("data-id", "4-0");
  await page.reload();
  await expect(page.locator("#t-pace")).toHaveValue("fast");
  await expect(page.locator("#t-contrast")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("button", { name: "Sort by rank" })).toBeVisible();
});

test("a series saves its score and resumes between deals", async ({ page }) => {
  await page.addInitScript(() => {
    const finishable = {
      version: 1, scoring: "cards", results: [], deal: 1,
      board: {
        phase: "playing", mode: "standard", currentPlayer: 0, winner: null,
        lastCombo: null, lastPlayerIdx: null, isFirstTurn: false, roundStarter: 0, passed: [], selected: [],
        players: [6, 7, 8, 9].map((value, id) => ({
          id, name: id === 0 ? "You" : "CPU " + id, hand: [{ value, suit: 0, id: value + "-0" }],
        })),
      },
    };
    if (!localStorage.getItem("sp_thirteen_series")) localStorage.setItem("sp_thirteen_series", JSON.stringify(finishable));
  });
  await page.goto("/play/thirteen/");
  await page.locator(".tb-mode").click();
  await page.locator("#t-series-resume").click();
  await expect(page.locator("#t-series-title")).toHaveText("Deal 1 of 3 · Cards Left");
  await page.getByRole("button", { name: "6 of spades" }).click();
  await page.locator("#t-play").click();
  await expect(page.locator("#t-series-score")).toHaveText("You 0 · CPU 1 1 · CPU 2 1 · CPU 3 1");
  await page.reload();
  await page.locator(".tb-mode").click();
  await page.locator("#t-series-resume").click();
  await expect(page.locator("#t-series-score")).toHaveText("You 0 · CPU 1 1 · CPU 2 1 · CPU 3 1");
  await page.locator("#t-series-next").click();
  await expect(page.locator("#t-series-title")).toHaveText("Deal 2 of 3 · Cards Left");
  await expect(page.locator("#t-hand button")).toHaveCount(13);
});

test("the featured Daily pins its rules and preserves dated legacy links", async ({ page }) => {
  await page.goto("/play/thirteen/?daily=2026-11-18&featured=1");
  await expect(page.locator("#t-daily-description")).toContainText("Standard · Normal");
  await expect(page.locator("#t-suggest")).toBeHidden();
  const hand = page.locator("#t-hand button");
  const first = await hand.evaluateAll(elements => elements.map(el => el.dataset.id));
  await page.goto("/play/thirteen/?daily=2026-11-18");
  await expect(page.locator("#t-daily-description")).toBeHidden();
  expect(await hand.evaluateAll(elements => elements.map(el => el.dataset.id))).toEqual(first);
});

test("cached Thirteen loads a featured Daily and its lessons offline", async ({ page, context }) => {
  await page.goto("/play/thirteen/");
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
  await context.setOffline(true);
  await page.goto("/play/thirteen/?daily=2026-11-18&featured=1", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#t-daily-description")).toContainText("Standard · Normal");
  await expect(page.locator("#t-learn summary")).toBeVisible();
  await page.locator("#t-learn summary").click();
  await page.locator("#t-practice-opening").click();
  await expect(page.locator("#t-hand button")).toHaveCount(13);
});

// A saved deal with the hands and table under test. Cards are "value-suit".
async function openDeal(page, { hands, table = [], by = null, turn = 0, mode = "standard" }) {
  const cards = (ids) => ids.map((id) => ({ value: +id.split("-")[0], suit: +id.split("-")[1], id }));
  await page.addInitScript((payload) => {
    localStorage.setItem("sp_thirteen_pace", "fast");
    localStorage.setItem("sp_thirteen_save_random_" + payload.mode + "_normal", JSON.stringify({
      schemaVersion: 1, gameVersion: 1, updatedAt: Date.now(), variant: "random-" + payload.mode + "-normal", payload,
    }));
  }, {
    phase: "playing", mode, currentPlayer: turn, winner: null, lastPlayerIdx: by, isFirstTurn: false, roundStarter: 0, passed: [], selected: [],
    lastCombo: table.length ? { type: { 1: "single", 2: "pair", 3: "sequence" }[table.length], cards: cards(table), rankKey: ((+table.at(-1).split("-")[0] + 10) % 13) * 4 + +table.at(-1).split("-")[1] } : null,
    players: hands.map((hand, id) => ({ id, name: id ? "CPU " + id : "You", hand: cards(hand) })),
  });
  await page.goto("/play/thirteen/");
  await page.getByRole("button", { name: "Resume game" }).click();
}
const rest = [["8-1", "9-1", "10-1"], ["8-2", "9-2", "10-2"], ["8-3", "9-3", "10-3"]];

test("Play names the picked cards and says why others can't be played", async ({ page }) => {
  await openDeal(page, { hands: [["4-0", "5-0", "5-1", "6-1", "6-2", "7-3", "11-0", "2-0"], ...rest], table: ["5-2", "6-3", "7-0"], by: 3 });
  const play = page.locator("#t-play"), hint = page.locator("#t-combohint");
  const pick = async (...ids) => { for (const id of ids) await page.locator(`#t-hand [data-id="${id}"]`).click(); };
  await pick("5-0", "6-1", "7-3");
  await expect(play).toHaveText("Play 3-card run");
  await expect(play).toBeEnabled();
  await pick("7-3", "4-0");
  await expect(hint).toHaveText("Too low. Beat 7♠.");
  await expect(play).toHaveText("Play");
  await pick("4-0");
  await expect(hint).toHaveText("A run needs at least 3 cards.");
  await pick("6-1", "5-1");
  await expect(hint).toHaveText("That’s a pair. You need a 3-card run.");
  await pick("6-1", "6-2");
  await expect(hint).toHaveText("Pairs in a row need at least 3 pairs.");
  await pick("5-0", "5-1", "6-2", "2-0", "7-3");
  await expect(hint).toHaveText("A 2 can’t be part of a run.");
  await expect(play).toBeDisabled();
});

test("Pass is highlighted when nothing beats the table, and never pressed for you", async ({ page }) => {
  await openDeal(page, { hands: [["4-0", "5-1"], ...rest], table: ["13-0"], by: 3 });
  await expect(page.locator("#t-pass")).toHaveClass(/is-best/);
  await expect(page.locator("#t-suggest")).toBeDisabled();
  await page.waitForTimeout(1000);
  await expect(page.locator("#t-hand button")).toHaveCount(2);
  await expect(page.locator("#t-pass")).toBeEnabled();
  await page.locator("#t-pass").click();
  await expect(page.locator("#t-pass")).not.toHaveClass(/is-best/);
  await expect(page.locator("#t-news")).toHaveText(/passed/);
  await expect(page.locator(".climb-say").first()).toHaveText("Pass");
});

test("Hint plays like Sharp and can suggest saving a 2", async ({ page }) => {
  await openDeal(page, { hands: [["4-0", "5-1", "7-2", "9-0", "10-0", "2-0"], ...rest.map((hand, i) => [...hand, "12-" + (i + 1), "13-" + (i + 1)])], table: ["1-3"], by: 3 });
  await page.locator("#t-suggest").click();
  await expect(page.locator("#t-combohint")).toHaveText("Suggested: Pass, and save your strongest cards for later.");
  await expect(page.locator("#t-pass")).toHaveClass(/is-best/);
  await expect(page.locator("#t-play")).toBeDisabled();
});

test("a chop is announced beside the player and to screen readers", async ({ page }) => {
  await openDeal(page, { hands: [["4-0", "4-1", "4-2", "4-3", "9-0"], ...rest], table: ["2-1"], by: 3 });
  for (const id of ["4-0", "4-1", "4-2", "4-3"]) await page.locator(`#t-hand [data-id="${id}"]`).click();
  await expect(page.locator("#t-play")).toHaveText("Play four of a kind");
  await page.locator("#t-play").click();
  await expect(page.locator(".climb-center .climb-say")).toHaveText("Chop!");
  await expect(page.locator("#t-news")).toHaveText("You chopped with four of a kind.");
});

test("the online table's advice agrees with the server's rules", async ({ page }) => {
  const server = await import("../../workers/arcade-rooms/src/thirteen.js");
  await page.goto("/play/thirteen/");
  const cases = await page.evaluate(() => {
    let a = 20261223;
    const random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const R = window.SnackPackThirteenRules, out = [];
    // Few ranks at a time, so pairs, runs and bombs all come up.
    const some = () => {
      const from = Math.floor(random() * 13), width = 1 + Math.floor(random() * 4), n = 1 + Math.floor(random() * 8), cards = new Map();
      for (let i = 0; i < n; i++) { const value = (from + Math.floor(random() * width)) % 13 + 1, suit = Math.floor(random() * 4); cards.set(value + "-" + suit, { value, suit, id: value + "-" + suit }); }
      return [...cards.values()];
    };
    for (let i = 0; i < 20000; i++) {
      const mode = i % 2 ? "classic" : "standard", picked = some(), against = i % 3 ? some() : [{ value: 2, suit: i % 4, id: "2-" + i % 4 }];
      const x = R.combo(picked, mode), y = R.combo(against, mode);
      out.push([mode, picked, against, x && [x.type, x.rankKey], y && [y.type, y.rankKey], !!x && !!y && R.beats(x, y, mode)]);
    }
    return out;
  });
  const kinds = new Set(), differ = [];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const [mode, picked, against, x, y, beats] of cases) {
    const p = server.identifyCombo(picked, mode), q = server.identifyCombo(against, mode);
    if (!same(p && [p.type, p.rankKey], x) || !same(q && [q.type, q.rankKey], y) || (!!p && !!q && server.canBeat(p, q, mode)) !== beats) differ.push([mode, picked, against]);
    if (p) kinds.add(p.type);
  }
  expect(differ).toEqual([]);
  expect([...kinds].sort()).toEqual(["pair", "pair-sequence", "quad", "sequence", "single", "triple"]);
});
