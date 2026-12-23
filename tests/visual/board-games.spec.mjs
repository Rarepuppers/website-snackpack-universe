import { waitForPaint } from "./helpers/paint.mjs";
import { test, expect } from "@playwright/test";

// Board and dice games share the card games' toolbar and fill the screen.
const GAMES = {
  chess: { board: ".ch-board", mode: "Casual · White", id: "ch", start: async (page) => { await page.locator('[data-sq="52"]').click(); await page.locator('[data-sq="36"]').click(); } },
  checkers: { board: ".ck-board", mode: "Medium", id: "ck", colours: true, start: async (page) => { await page.locator('.ck-sq[data-i="40"]').click(); await page.locator('.ck-sq[data-i="33"]').click(); } },
  reversi: { board: ".rv-board", mode: "Medium", id: "rv", colours: true, start: (page) => page.locator(".rv-sq.legal").first().click() },
  "connect-4": { board: ".c4-board", mode: "Medium", id: "c", colours: true, start: (page) => page.locator(".c4-col-btn").nth(3).click() },
  backgammon: { board: ".bg-board", mode: "Casual", id: "bg", start: (page) => page.locator("#bg-roll").click() },
  "snakes-and-ladders": { board: ".sl-board", mode: "Solo", id: "s", start: (page) => page.locator("#s-roll").click() },
  "five-dice": { board: ".fd-tray", mode: "Solo", id: "fd", start: (page) => page.locator("#fd-roll").click() }
};

for (const [slug, game] of Object.entries(GAMES)) {
  const tag = { tag: "@game-" + slug };

  test(slug + ": the board and its controls fit the first screen", tag, async ({ page }) => {
    for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.goto("/play/" + slug + "/");
      await expect(page.locator(".tb-icon")).toHaveCount(4);
      const at = await page.evaluate((board) => {
        const r = document.querySelector(board).getBoundingClientRect();
        return { side: document.documentElement.scrollWidth - innerWidth, bottom: r.bottom, wide: r.width, left: r.left, right: r.right };
      }, game.board);
      const where = slug + " at " + width + "×" + height;
      expect(at.side, where + " scrolls sideways").toBe(0);
      expect(at.bottom, where + " runs off the bottom").toBeLessThanOrEqual(height);
      expect(at.left).toBeGreaterThanOrEqual(0);
      expect(at.right).toBeLessThanOrEqual(width);
      for (const target of await page.locator(".tb-icon, .tb-row button").all()) {
        const box = await target.boundingBox();
        expect(box.height, where).toBeGreaterThanOrEqual(43);
      }
    }
  });

  test(slug + ": toolbar panels suit a board game", tag, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto("/play/" + slug + "/");
    await expect(page.locator(".tb-mode")).toHaveText(game.mode);
    await expect(page.locator(".sp-options-toggle, .game-controls .seg, .game-controls [data-sp-audio-toggle]")).toHaveCount(0);

    await page.getByRole("button", { name: "How to play" }).click();
    await expect(page.locator("#tb-help li").first()).toBeVisible();
    await expect(page.locator('#tb-help a[href="#how-to-play"]')).toBeVisible();
    await expect(page.locator("#how-to-play")).toHaveCount(1);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Game settings" }).click();
    await expect(page.locator("#tb-sound")).toBeVisible();
    // Tables, suits and card characters mean nothing here.
    await expect(page.locator("#tb-settings").getByText(/Table settings|suits|Large numbers|characters|Card back/i)).toHaveCount(0);
    await expect(page.locator("#tb-settings .cp-swatch").first()).toBeVisible({ visible: !!game.colours });
    await page.keyboard.press("Escape");

    await page.locator(".tb-mode").click();
    await expect(page.locator("#tb-options .seg").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test(slug + ": restart asks only when there is something to lose", tag, async ({ page }) => {
    await page.goto("/play/" + slug + "/");
    const restart = page.getByRole("button", { name: "Restart game" });
    await restart.click();
    await expect(page.locator("#tb-restart")).toBeHidden();
    await game.start(page);
    // Wait for the computer, or for the token to land.
    if (slug === "snakes-and-ladders") await expect(page.locator(".sl-token")).not.toHaveCount(0);
    else if (["chess", "checkers", "reversi", "connect-4"].includes(slug)) await expect(page.locator(".game-status")).toContainText("our move", { timeout: 9000 });
    await restart.click();
    await expect(page.locator("#tb-restart")).toBeVisible();
    await page.getByRole("button", { name: "Keep playing" }).click();
    await restart.click();
    await page.getByRole("button", { name: "Start again" }).click();
    await expect(page.locator("#tb-restart")).toBeHidden();
    if (slug === "chess") await expect(page.locator("#ch-move")).toHaveText("1");
    if (slug === "checkers") await expect(page.locator("#ck-undo")).toBeDisabled();
    if (slug === "reversi") await expect(page.locator(".rv-disc")).toHaveCount(4);
    if (slug === "connect-4") await expect(page.locator(".is-p1, .is-p2")).toHaveCount(0);
    if (slug === "backgammon") await expect(page.locator("#bg-roll")).toBeEnabled();
    if (slug === "snakes-and-ladders") await expect(page.locator(".sl-token")).toHaveCount(0);
    if (slug === "five-dice") await expect(page.locator(".fd-die").first()).toHaveText("?");
  });
}

test("chess: a piece glides from its square and Undo sends it back", { tag: "@game-chess" }, async ({ page }) => {
  await page.goto("/play/chess/");
  await waitForPaint(page);
  // Read in the same task as the click, so a slow machine cannot miss it.
  const start = await page.evaluate(() => {
    const at = (n) => document.querySelector('[data-sq="' + n + '"]');
    at(52).click(); at(36).click();
    const piece = at(36).querySelector("img"), from = at(52).getBoundingClientRect(), now = piece.getBoundingClientRect();
    return { moving: piece.classList.contains("is-moving"), off: Math.abs((now.top + now.bottom) / 2 - (from.top + from.bottom) / 2) };
  });
  expect(start.moving).toBe(true);
  expect(start.off).toBeLessThan(6);
  await expect(page.locator("#ch-status")).toContainText("Your move", { timeout: 9000 });
  await expect(page.locator(".is-moving")).toHaveCount(0);
  expect(await page.evaluate(() => {
    document.getElementById("ch-undo").click();
    return document.querySelector('[data-sq="52"] img').classList.contains("is-moving");
  })).toBe(true);
});

test("reversi: trapped discs turn over", { tag: "@game-reversi" }, async ({ page }) => {
  await page.goto("/play/reversi/");
  await waitForPaint(page);
  expect(await page.evaluate(() => {
    document.querySelector(".rv-sq.legal").click();
    return document.querySelectorAll(".rv-disc.is-moving").length;
  }), "one disc placed and one turned").toBe(2);
  await expect(page.locator("body > .rv-disc")).toHaveCount(0);
});

test("backgammon: a checker glides to its new point and the daily dice can be left", { tag: "@game-backgammon" }, async ({ page }) => {
  await page.goto("/play/backgammon/?daily=2026-12-23");
  await expect(page.locator(".tb-mode")).toHaveText("Daily dice");
  await page.locator("#bg-roll").click();
  const moved = await page.evaluate(() => {
    for (const from of [...document.querySelectorAll(".bg-pt.is-source")].map((b) => b.dataset.i)) {
      document.querySelector('.bg-pt[data-i="' + from + '"]').click();
      const to = document.querySelector(".is-dest");
      if (to) to.click();
      if (document.querySelector(".bg-chk.is-moving")) return true;
    }
    return false;
  });
  expect(moved).toBe(true);
  await page.locator(".tb-mode").click();
  await expect(page.locator("#bg-daily")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#bg-daily").click();
  await expect(page.locator(".tb-mode")).toHaveText("Casual");
  expect(new URL(page.url()).search).toBe("");
});

test("snakes and ladders: Chaos keeps its snakes on a restart", { tag: "@game-snakes-and-ladders" }, async ({ page }) => {
  await page.goto("/play/snakes-and-ladders/");
  await page.locator(".tb-mode").click();
  await page.locator('[data-mode="chaos"]').click();
  await expect(page.locator("#tb-options")).toBeHidden();
  await expect(page.locator(".tb-mode")).toHaveText("Chaos");
  const routes = () => page.locator(".sl-slide, .sl-climb").evaluateAll((els) => els.map((el) => el.textContent + el.title).join());
  const before = await routes();
  await page.getByRole("button", { name: "Restart game" }).click();
  expect(await routes()).toBe(before);
});

test("two players are named on the mode button", { tag: "@game-checkers" }, async ({ page }) => {
  for (const slug of ["checkers", "reversi", "connect-4"]) {
    await page.goto("/play/" + slug + "/");
    await page.locator(".tb-mode").click();
    await page.locator('[data-players="2"]').click();
    await expect(page.locator(".tb-mode")).toHaveText("2 players");
    await page.reload();
    await expect(page.locator(".tb-mode")).toHaveText("2 players");
  }
});

test("reduced motion: boards change at once", { tag: "@game-checkers" }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/play/checkers/");
  expect(await page.evaluate(() => {
    document.querySelector('.ck-sq[data-i="40"]').click();
    document.querySelector('.ck-sq[data-i="33"]').click();
    return [document.querySelectorAll(".is-moving").length, !!document.querySelector('.ck-sq[data-i="33"] .red')];
  })).toEqual([0, true]);
});
