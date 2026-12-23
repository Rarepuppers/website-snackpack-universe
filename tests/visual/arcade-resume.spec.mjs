import { waitForSave } from "./helpers/save.mjs";
import { test, expect } from "@playwright/test";
import { openOptions } from "./helpers/options.mjs";

// Keep persistence checks independent of the live analytics edge on localhost.
test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "application/javascript", body: "" }),
  );
});

// Saved progress for the long-form games.
//
// resume.js existed but only a dozen games used it. These five are the ones
// where an interrupted sitting actually costs work — a 30-pair Mahjong
// layout, a half-cleared Pyramid, a scored TriPeaks streak, a Golf run, a
// long 2048 board. Each spec plays real moves, reloads the page, takes the
// resume offer and then checks the board is PLAYABLE again rather than
// merely repainted, because a restore that drops the interaction state would
// look perfect in a screenshot.

test("2048: a run survives a reload", { tag: "@game-2048" }, async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/play/2048/");
  // Play until the score is non-zero (merges are what score).
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press(["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"][i % 4]);
    if (await page.locator("#g-score").textContent() !== "0") break;
  }
  const score = await page.locator("#g-score").textContent();
  expect(Number(score), "scored something to save").toBeGreaterThan(0);
  // The 160ms merge animation is transient. Check the actual board, including
  // both the displayed labels and the values used for tile colours.
  const board = () => page.locator("#g-tiles .g2048-tile").evaluateAll(tiles =>
    tiles.map(t => [t.style.left, t.style.top, t.dataset.v, t.textContent]));
  const tiles = await board();
  expect(tiles.length).toBeGreaterThan(0);

  await waitForSave(page);
  // Legacy 4x4 progress must keep the default variant key.
  expect(await page.evaluate(() => localStorage.getItem("sp_2048_save_default"))).toBeTruthy();
  await page.reload();

  const prompt = page.locator(".sp-resume");
  await expect(prompt, "resume offer shown").toBeVisible();
  await prompt.locator("[data-resume]").click();
  await expect(page.locator("#g-score"), "score restored").toHaveText(score);
  expect(await board(), "board restored").toEqual(tiles);
  expect(errors).toEqual([]);
});

test("2048: starting fresh retires the save", { tag: "@game-2048" }, async ({ page }) => {
  await page.goto("/play/2048/");
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press(["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"][i % 4]);
    if (await page.locator("#g-score").textContent() !== "0") break;
  }
  await waitForSave(page);
  await page.locator("#g-new").click();
  await page.waitForFunction(() => !Object.keys(localStorage).some(key => /^sp_.*_save_/.test(key)));
  await page.reload();
  await expect(page.locator(".sp-resume"), "no stale offer after New game").toHaveCount(0);
});

test("2048: a fresh board is not offered back", { tag: "@game-2048" }, async ({ page }) => {
  await page.clock.install();
  await page.goto("/play/2048/");
  await page.clock.runFor(800);
  await page.reload();
  await expect(page.locator(".sp-resume")).toHaveCount(0);
});

// Mahjong: match a real pair, then reload.
async function matchAPair(page) {
  // Find two open tiles with the same face by reading the live board state.
  return await page.evaluate(() => {
    const open = [...document.querySelectorAll("#mj-board .mj-tile.is-open")];
    const byFace = new Map();
    for (const el of open) {
      const face = el.querySelector(".mj-label").textContent + "|" +
        el.querySelector("[class*='symbol'],[class*='suit-icon']")?.className;
      if (byFace.has(face)) return [byFace.get(face), el.dataset.id];
      byFace.set(face, el.dataset.id);
    }
    return null;
  });
}

test("mahjong: a part-cleared board survives a reload", { tag: "@game-mahjong" }, async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/play/mahjong/");
  const before = await page.locator("#mj-left").textContent();

  const pair = await matchAPair(page);
  expect(pair, "found a matchable pair").not.toBeNull();
  await page.locator(`#mj-board .mj-tile[data-id="${pair[0]}"]`).click();
  await page.locator(`#mj-board .mj-tile[data-id="${pair[1]}"]`).click();
  const after = await page.locator("#mj-left").textContent();
  expect(Number(after), "two tiles cleared").toBe(Number(before) - 2);
  const remainingBoard = await page.locator("#mj-board .mj-tile").evaluateAll(tiles => tiles.map(tile => ({
    id: tile.dataset.id, suit: tile.dataset.suit, label: tile.querySelector(".mj-label").textContent,
    open: tile.classList.contains("is-open")
  })));

  await waitForSave(page);
  await page.reload();
  const prompt = page.locator(".sp-resume");
  await expect(prompt, "resume offered").toBeVisible();
  await prompt.locator("[data-resume]").click();
  await expect(page.locator("#mj-left"), "tile count restored").toHaveText(after);
  // Restore the exact remaining tiles and legal input states. A random deal
  // may legitimately have no pair after the chosen removal; that is not a
  // persistence failure. Still exercise a real tile control after reload.
  expect(await page.locator("#mj-board .mj-tile").evaluateAll(tiles => tiles.map(tile => ({
    id: tile.dataset.id, suit: tile.dataset.suit, label: tile.querySelector(".mj-label").textContent,
    open: tile.classList.contains("is-open")
  })))).toEqual(remainingBoard);
  await page.locator("#mj-board .mj-tile.is-open").first().click();
  await expect(page.locator("#mj-board .mj-tile.is-selected")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("mahjong: each layout keeps its own save", { tag: "@game-mahjong" }, async ({ page }) => {
  await page.goto("/play/mahjong/");
  const pair = await matchAPair(page);
  await page.locator(`#mj-board .mj-tile[data-id="${pair[0]}"]`).click();
  await page.locator(`#mj-board .mj-tile[data-id="${pair[1]}"]`).click();
  const classicLeft = await page.locator("#mj-left").textContent();
  await waitForSave(page);

  await openOptions(page);

  // Switch to another layout: no offer, because that layout has no save.
  await page.locator('[data-layout="fortress"]').click();
  await expect(page.locator(".sp-resume")).toHaveCount(0);

  // Switching back offers the Classic board again.
  await openOptions(page);
  await page.locator('[data-layout="classic"]').click();
  const prompt = page.locator(".sp-resume");
  await expect(prompt, "classic save survived the round trip").toBeVisible();
  await prompt.locator("[data-resume]").click();
  await expect(page.locator("#mj-left")).toHaveText(classicLeft);
});

test("pyramid: a part-cleared deal survives a reload", { tag: "@game-pyramid" }, async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/play/pyramid/");
  // Draw from the stock a few times: always legal, always changes state.
  for (let i = 0; i < 3; i++) await page.locator("#py-stock").click();
  const moves = await page.evaluate(() => document.querySelectorAll("#py-waste .py-card").length);
  expect(moves, "drew cards to the waste").toBeGreaterThan(0);
  const wasteCard = () => page.locator("#py-waste .py-card").getAttribute("data-face");
  const waste = await wasteCard();

  await waitForSave(page);
  await page.reload();
  const prompt = page.locator(".sp-resume");
  await expect(prompt, "resume offered").toBeVisible();
  await prompt.locator("[data-resume]").click();
  expect(await wasteCard(), "waste restored").toBe(waste);
  // Playable, not just painted: the stock must still draw.
  await page.locator("#py-stock").click();
  await expect(page.locator("#py-waste [data-face]")).not.toHaveAttribute("data-face", waste);
  expect(errors).toEqual([]);
});

test("pyramid: a new deal retires the save", { tag: "@game-pyramid" }, async ({ page }) => {
  await page.goto("/play/pyramid/");
  for (let i = 0; i < 3; i++) await page.locator("#py-stock").click();
  await waitForSave(page);
  await page.locator("#py-new").click();
  await page.waitForFunction(() => !Object.keys(localStorage).some(key => /^sp_.*_save_/.test(key)));
  await page.reload();
  await expect(page.locator(".sp-resume")).toHaveCount(0);
});

test("tripeaks: a scored run survives a reload", { tag: "@game-tripeaks" }, async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/play/tripeaks/");
  for (let i = 0; i < 3; i++) await page.locator("#tp-stock").click();
  const waste = await page.locator("#tp-waste [data-face]").getAttribute("data-face");
  const stock = await page.locator("#tp-stock").textContent();

  await waitForSave(page);
  await page.reload();
  const prompt = page.locator(".sp-resume");
  await expect(prompt, "resume offered").toBeVisible();
  await prompt.locator("[data-resume]").click();
  expect(await page.locator("#tp-waste [data-face]").getAttribute("data-face"), "waste restored").toBe(waste);
  expect(await page.locator("#tp-stock").textContent(), "stock count restored").toBe(stock);
  await page.locator("#tp-stock").click();
  await expect(page.locator("#tp-waste [data-face]")).not.toHaveAttribute("data-face", waste);
  expect(errors).toEqual([]);
});

test("golf-solitaire: a run survives a reload", { tag: "@game-golf-solitaire" }, async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/play/golf-solitaire/");
  for (let i = 0; i < 3; i++) await page.locator("#gs-stock").click();
  const waste = await page.locator("#gs-waste [data-face]").getAttribute("data-face");

  await waitForSave(page);
  await page.reload();
  const prompt = page.locator(".sp-resume");
  await expect(prompt, "resume offered").toBeVisible();
  await prompt.locator("[data-resume]").click();
  expect(await page.locator("#gs-waste [data-face]").getAttribute("data-face"), "waste restored").toBe(waste);
  await page.locator("#gs-stock").click();
  await expect(page.locator("#gs-waste [data-face]")).not.toHaveAttribute("data-face", waste);
  expect(errors).toEqual([]);
});


// ── Board games ─────────────────────────────────────────────────────────────
// Checkers, Connect 4 and Reversi are matches against the AI. The rule that
// matters here is that a save is never taken while the computer owes a move:
// its turn is a pending setTimeout, so a save caught in flight would restore a
// board where it is the CPU to play with nothing coming — a match that looks
// perfectly fine and can never continue.

function watch(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  return errors;
}

const discs = (page) => page.evaluate(() =>
  [...document.querySelectorAll("#c-board .c4-cell")].map(c =>
    c.classList.contains("is-p1") ? 1 : c.classList.contains("is-p2") ? 2 : 0).join(""));

test("connect-4: a match against the CPU survives a reload", { tag: "@game-connect-4" }, async ({ page }) => {
  const errors = watch(page);
  await page.goto("/play/connect-4/");
  // Two human moves, each answered by the CPU.
  for (const col of [3, 2]) {
    await page.locator(`.c4-col-btn[data-col="${col}"]`).click();
    await expect(page.locator("#c-status")).toContainText("Your move", { timeout: 5000 });
  }
  const before = await discs(page);
  expect(before.replace(/0/g, "").length, "four discs on the board").toBe(4);

  await waitForSave(page);
  await page.reload();
  const prompt = page.locator(".sp-resume");
  await expect(prompt, "resume offered").toBeVisible();
  await prompt.locator("[data-resume]").click();
  expect(await discs(page), "board restored").toBe(before);

  // Playable, not just painted: another move must work and the CPU must reply.
  await page.locator('.c4-col-btn[data-col="4"]').click();
  await expect(page.locator("#c-status")).toContainText("Your move", { timeout: 5000 });
  expect((await discs(page)).replace(/0/g, "").length, "match continued").toBe(6);
  expect(errors).toEqual([]);
});

test("connect-4: a new match retires the save", { tag: "@game-connect-4" }, async ({ page }) => {
  await page.goto("/play/connect-4/");
  await page.locator('.c4-col-btn[data-col="3"]').click();
  await expect(page.locator("#c-status")).toContainText("Your move", { timeout: 5000 });
  await waitForSave(page);
  await page.locator("#c-new").click();
  await page.waitForFunction(() => !Object.keys(localStorage).some(key => /^sp_.*_save_/.test(key)));
  await page.reload();
  await expect(page.locator(".sp-resume")).toHaveCount(0);
});

test("connect-4: each difficulty keeps its own save", { tag: "@game-connect-4" }, async ({ page }) => {
  await page.goto("/play/connect-4/");
  await page.locator('.c4-col-btn[data-col="3"]').click();
  await expect(page.locator("#c-status")).toContainText("Your move", { timeout: 5000 });
  const medium = await discs(page);
  await waitForSave(page);

  await openOptions(page);
  await page.locator('.seg [data-level="2"]').click();
  await expect(page.locator(".sp-resume"), "easy has no save").toHaveCount(0);
  await page.locator('.seg [data-level="4"]').click();
  const prompt = page.locator(".sp-resume");
  await expect(prompt, "medium save survived the round trip").toBeVisible();
  await page.locator("#tb-options .tb-close").click();
  await prompt.locator("[data-resume]").click();
  expect(await discs(page)).toBe(medium);
});

test("connect-4: an empty board is not offered back", { tag: "@game-connect-4" }, async ({ page }) => {
  await page.clock.install();
  await page.goto("/play/connect-4/");
  await page.clock.runFor(800);
  await page.reload();
  await expect(page.locator(".sp-resume")).toHaveCount(0);
});

// Checkers: drive a real move by asking the page which moves are legal, so the
// test plays the game rather than guessing at squares.
const ckBoard = (page) => page.evaluate(() =>
  [...document.querySelectorAll("#ck-board .ck-sq")].map(sq => {
    const p = sq.querySelector(".ck-piece");
    return !p ? "." : (p.classList.contains("red") ? "r" : "b") + (p.classList.contains("king") ? "K" : "");
  }).join(","));

async function checkersMove(page) {
  // Click a red piece, then whichever square lights up as a legal landing.
  const from = await page.evaluate(() => {
    for (const p of document.querySelectorAll("#ck-board .ck-piece.red")) return p.dataset.i;
    return null;
  });
  for (const el of await page.locator("#ck-board .ck-piece.red").all()) {
    await el.click();
    const target = await page.evaluate(() => {
      const m = document.querySelector("#ck-board .ck-sq.move");
      return m ? m.dataset.i : null;
    });
    if (target) {
      await page.locator(`#ck-board .ck-sq[data-i="${target}"]`).click();
      return true;
    }
  }
  return false;
}

test("checkers: a match against the CPU survives a reload", { tag: "@game-checkers" }, async ({ page }) => {
  const errors = watch(page);
  await page.goto("/play/checkers/");
  expect(await checkersMove(page), "played a legal move").toBe(true);
  await expect(page.locator("#ck-status")).toContainText("Your move", { timeout: 6000 });
  const before = await ckBoard(page);

  await waitForSave(page);
  await page.reload();
  const prompt = page.locator(".sp-resume");
  await expect(prompt, "resume offered").toBeVisible();
  await prompt.locator("[data-resume]").click();
  expect(await ckBoard(page), "position restored").toBe(before);

  // Playable, not just painted.
  expect(await checkersMove(page), "match continues after restore").toBe(true);
  await expect(page.locator("#ck-status")).toContainText("Your move", { timeout: 6000 });
  expect(errors).toEqual([]);
});

test("checkers: the opening position is not offered back", { tag: "@game-checkers" }, async ({ page }) => {
  await page.clock.install();
  await page.goto("/play/checkers/");
  await page.clock.runFor(800);
  await page.reload();
  await expect(page.locator(".sp-resume")).toHaveCount(0);
});

const rvBoard = (page) => page.evaluate(() =>
  [...document.querySelectorAll("#rv-board .rv-sq")].map(sq => {
    const p = sq.querySelector(".rv-disc");
    return !p ? "." : (p.classList.contains("b") ? "b" : "w");
  }).join(""));

const rvDiscs = (page) => page.evaluate(() => document.querySelectorAll("#rv-board .rv-disc").length);

// The status line reads the same before the click and after the CPU replies
// ("Your move — you.re black..."), so waiting on it matches instantly and
// samples the board mid-think. Wait on the position itself instead.
async function rvPlayAndWait(page) {
  const start = await rvDiscs(page);
  const legal = await page.evaluate(() => document.querySelector("#rv-board .rv-sq.legal")?.dataset.i);
  expect(legal, "found a legal square").toBeTruthy();
  await page.locator(`#rv-board .rv-sq[data-i="${legal}"]`).click();
  // Human disc + CPU disc: settle at start + 2.
  await expect.poll(() => rvDiscs(page), { timeout: 8000 }).toBe(start + 2);
}

test("reversi: a match against the CPU survives a reload", { tag: "@game-reversi" }, async ({ page }) => {
  const errors = watch(page);
  await page.goto("/play/reversi/");
  await rvPlayAndWait(page);
  const before = await rvBoard(page);

  await waitForSave(page);
  await page.reload();
  const prompt = page.locator(".sp-resume");
  await expect(prompt, "resume offered").toBeVisible();
  await prompt.locator("[data-resume]").click();
  expect(await rvBoard(page), "position restored").toBe(before);

  // Playable, not just painted: legal moves must be recomputed and a further
  // move must draw a CPU reply.
  await rvPlayAndWait(page);
  expect(errors).toEqual([]);
});

test("reversi: the opening four discs are not offered back", { tag: "@game-reversi" }, async ({ page }) => {
  await page.clock.install();
  await page.goto("/play/reversi/");
  await page.clock.runFor(800);
  await page.reload();
  await expect(page.locator(".sp-resume")).toHaveCount(0);
});

// Snakes & Ladders is a 5–10 minute family game, often pass-and-play. Roll
// until the player has moved and it is their turn again, reload, resume, and
// check the tokens are where they were and the Roll button works.
test("snakes-and-ladders: a game survives a reload", { tag: "@game-snakes-and-ladders" }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.install();
  await page.goto("/play/snakes-and-ladders/");
  const roll = page.locator("#s-roll");
  const positions = () => page.locator(".sl-ppos").allTextContents();
  for (let i = 0; i < 6; i++) {
    await expect(roll).toBeEnabled({ timeout: 15_000 });
    await roll.click();
    await page.clock.runFor(5000);
  }
  await expect(roll).toBeEnabled({ timeout: 15_000 });
  const before = await positions();
  expect(before.some((p) => p !== "Square 0"), "someone moved").toBe(true);

  await waitForSave(page, before);
  await page.reload();
  await expect(page.locator(".sp-resume"), "resume offer shown").toBeVisible();
  await page.locator(".sp-resume [data-resume]").click();
  expect(await positions()).toEqual(before);
  await expect(roll).toBeEnabled();
  await roll.click();
  await expect(page.locator("#s-status")).not.toHaveText(/Saved game restored/, { timeout: 5_000 });
});

test("snakes-and-ladders: New game retires the save", { tag: "@game-snakes-and-ladders" }, async ({ page }) => {
  test.setTimeout(60_000);
  await page.clock.install();
  await page.goto("/play/snakes-and-ladders/");
  const roll = page.locator("#s-roll");
  for (let i = 0; i < 2; i++) {
    await expect(roll).toBeEnabled({ timeout: 15_000 });
    await roll.click();
    await page.clock.runFor(5000);
  }
  await expect(roll).toBeEnabled({ timeout: 15_000 });
  await waitForSave(page);
  await page.locator("#s-new").click();
  await page.waitForFunction(() => !Object.keys(localStorage).some(key => /^sp_.*_save_/.test(key)));
  await page.reload();
  await expect(roll).toBeEnabled();
  await expect(page.locator(".sp-resume")).toHaveCount(0);
});
