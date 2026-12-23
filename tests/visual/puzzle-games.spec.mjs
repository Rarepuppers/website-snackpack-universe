import { test, expect } from "@playwright/test";

// Puzzle and word games: the shared toolbar, a board that fits, and a Restart
// that brings back the same puzzle.
const text = (selector) => (page) => page.locator(selector).evaluateAll((els) => els.map((el) => el.textContent.trim()).join("|"));
const GAMES = {
  "block-puzzle": { board: ".bp-board", mode: "Classic 8×8",
    start: async (page) => { await page.locator(".bp-piece").first().click(); await page.locator(".bp-cell").nth(27).click(); },
    clean: (page) => expect(page.locator(".bp-cell.is-filled")).toHaveCount(0) },
  "chess-puzzles": { board: ".ch-board", mode: "Starter" },
  crossword: { board: ".cw-grid", mode: "General",
    same: text("#cw-across"),
    start: (page) => page.keyboard.press("A"),
    clean: async (page) => expect(await text(".cw-clet")(page)).toMatch(/^\|*$/) },
  kakuro: { board: ".kk-grid", mode: "Starter",
    same: text(".kk-clue"),
    start: async (page) => { await page.locator(".kk-fill:not(.is-locked)").first().click(); await page.keyboard.press("4"); },
    clean: (page) => expect(page.locator(".kk-fill:not(.is-locked)").first()).toHaveText("") },
  "killer-sudoku": { board: ".ks-board", mode: "Easy",
    same: text(".ks-sum"),
    start: (page) => page.keyboard.press("4"),
    clean: (page) => expect(page.locator(".is-player")).toHaveCount(0) },
  mahjong: { board: ".mj-board", mode: "Classic",
    same: (page) => page.locator(".mj-tile").evaluateAll((els) => els.map((el) => el.dataset.id + el.textContent).join("|")),
    start: async (page) => {
      await page.evaluate(() => {
        // Clear one pair, then shuffle: Restart must undo both.
        const open = [...document.querySelectorAll(".mj-tile.is-open")], face = (el) => el.dataset.suit + el.textContent;
        for (const a of open) { const b = open.find((x) => x !== a && face(x) === face(a)); if (b) { a.click(); document.querySelector('[data-id="' + b.dataset.id + '"]').click(); break; } }
        document.getElementById("mj-shuffle").click();
      });
      await expect(page.locator("#mj-left")).toHaveText("34");
    } },
  "memory-match": { board: ".mem-board", mode: "Classic",
    start: async (page) => { await page.locator(".mem-card").first().click(); await page.locator(".mem-card").nth(1).click(); },
    clean: async (page) => { await expect(page.locator("#m-moves")).toHaveText("0"); await expect(page.locator(".is-flipped")).toHaveCount(0); } },
  minesweeper: { board: ".ms-grid", mode: "Beginner",
    start: (page) => page.locator(".ms-cell").nth(40).click(),
    clean: (page) => expect(page.locator(".ms-cell.is-open")).toHaveCount(0) },
  picross: { board: ".pc-grid", mode: "5×5",
    same: async (page) => await text(".pc-rc")(page) + await text(".pc-cc")(page),
    start: (page) => page.locator(".pc-cell").first().click(),
    clean: (page) => expect(page.locator(".pc-cell.is-fill")).toHaveCount(0) },
  sokoban: { board: ".sk-board", mode: "Starter Pack",
    same: (page) => page.locator(".sk-board").innerHTML().then((html) => html.replace(/ kbd-cursor| is-moving|translate:[^"]*/g, "")),
    prepare: (page) => page.addInitScript(() => localStorage.setItem("sp_sokoban_room", "9")),
    start: (page) => page.evaluate(() => { for (const d of "ULDR") document.querySelector('.sk-pad [data-dir="' + d + '"]').click(); }),
    clean: (page) => expect(page.locator("#sk-moves")).toHaveText("0") },
  sudoku: { board: ".su-board", mode: "Easy",
    same: text(".su-cell"),
    start: async (page) => { await page.locator(".su-cell:not(.given)").first().click(); await page.keyboard.press("4"); } },
  "water-sort": { board: ".ws-board", mode: "Classic",
    same: (page) => page.locator(".ws-tube").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")).join("|")),
    start: (page) => page.evaluate(() => {
      const tubes = () => [...document.querySelectorAll(".ws-tube")], moves = () => document.getElementById("ws-moves").textContent;
      for (let a = 0; a < tubes().length && moves() === "0"; a++) for (let b = 0; b < tubes().length && moves() === "0"; b++) {
        if (a === b || !tubes()[a].querySelector(".ws-liquid")) continue;
        tubes()[a].click(); tubes()[b].click();
      }
    }),
    clean: (page) => expect(page.locator("#ws-moves")).toHaveText("0") },
  "word-search": { board: ".ws-board", mode: "Animals",
    prepare: (page) => page.goto("/play/word-search/?daily=2027-01-16"),
    same: text(".ws-cell") }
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
        return { side: document.documentElement.scrollWidth - innerWidth, bottom: r.bottom, left: r.left, right: r.right };
      }, game.board);
      const where = slug + " at " + width + "×" + height;
      expect(at.side, where + " scrolls sideways").toBe(0);
      // A tall crossword keeps squares big enough to read on the shortest phones.
      if (slug !== "crossword" || height > 640) expect(at.bottom, where + " runs off the bottom").toBeLessThanOrEqual(height);
      expect(at.left, where).toBeGreaterThanOrEqual(0);
      expect(at.right, where).toBeLessThanOrEqual(width);
      for (const target of await page.locator(".tb-icon, .tb-row button:visible").all()) {
        expect((await target.boundingBox()).height, where).toBeGreaterThanOrEqual(43);
      }
    }
  });

  test(slug + ": the toolbar panels suit a puzzle", tag, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto("/play/" + slug + "/");
    await expect(page.locator(".tb-mode")).toHaveText(game.mode);
    await expect(page.locator(".sp-options-toggle, .game-controls .seg, .game-controls [data-sp-audio-toggle], .game-controls .sp-deck-picker")).toHaveCount(0);
    await page.getByRole("button", { name: "How to play" }).click();
    await expect(page.locator("#tb-help li").first()).toBeVisible();
    await expect(page.locator("#how-to-play")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Game settings" }).click();
    await expect(page.locator("#tb-sound")).toBeVisible();
    await expect(page.locator("#tb-settings").getByText(/Table settings|suits|characters/i)).toHaveCount(0);
    await expect(page.locator("#tb-settings .tb-backs")).toHaveCount(slug === "memory-match" ? 1 : 0);
    await page.keyboard.press("Escape");
    await page.locator(".tb-mode").click();
    await expect(page.locator("#tb-options").locator(".seg, select").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  if (game.start) test(slug + ": Restart brings back the start", tag, async ({ page }) => {
    if (game.prepare) await game.prepare(page);
    await page.goto("/play/" + slug + "/");
    const before = game.same && await game.same(page);
    const restart = page.getByRole("button", { name: "Restart game" });
    await game.start(page);
    await restart.click();
    await expect(page.locator("#tb-restart")).toBeVisible();
    await page.getByRole("button", { name: "Start again" }).click();
    await expect(page.locator("#tb-restart")).toBeHidden();
    if (game.clean) await game.clean(page);
    if (before) await expect.poll(() => game.same(page)).toBe(before);
  });
}

test("word-search: Restart hides the found words on the same grid", { tag: "@game-word-search" }, async ({ page }) => {
  await page.goto("/play/word-search/?daily=2027-01-16");
  await expect(page.locator(".tb-mode")).toHaveText("Daily animals");
  await page.goto("/play/word-search/");
  const grid = await text(".ws-cell")(page);
  await page.getByRole("button", { name: "Restart game" }).click();
  expect(await text(".ws-cell")(page)).toBe(grid);
});

test("mahjong: Restart after coming back to a saved game deals the same board", { tag: "@game-mahjong" }, async ({ page }) => {
  await page.goto("/play/mahjong/");
  const before = await GAMES.mahjong.same(page);
  await GAMES.mahjong.start(page);
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await page.reload();
  await page.locator("[data-resume]").click();
  await expect(page.locator("#mj-left")).toHaveText("34");
  await page.getByRole("button", { name: "Restart game" }).click();
  await page.getByRole("button", { name: "Start again" }).click();
  expect(await GAMES.mahjong.same(page)).toBe(before);
});

for (const [slug, id, name] of [["block-puzzle", "bp", "Daily blocks"], ["killer-sudoku", "ks", "Daily puzzle"], ["sokoban", "sk", "Daily room"], ["kakuro", "k", "Daily starter"], ["mahjong", "mj", "Daily classic"], ["memory-match", "m", "Daily classic"], ["water-sort", "ws", "Daily classic"]]) {
  test(slug + ": the daily is named, and can be switched off again", { tag: "@game-" + slug }, async ({ page }) => {
    await page.goto("/play/" + slug + "/");
    const mode = page.locator(".tb-mode"), usual = await mode.textContent();
    for (const expected of [name, usual]) {
      await mode.click();
      await page.locator("#" + id + "-daily").click();
      await expect(mode).toHaveText(expected);
      await expect(page.locator("#tb-options")).toBeHidden();
    }
  });
}

test("minesweeper: the logic daily opens from the panel", { tag: "@game-minesweeper" }, async ({ page }) => {
  await page.goto("/play/minesweeper/");
  await page.locator(".tb-mode").click();
  await page.locator("#ms-logic").click();
  await expect(page.locator(".tb-mode")).toHaveText("Logic daily");
  await expect(page.locator(".logic-start")).toHaveCount(1);
});

test("sokoban: rooms are chosen in the panel, and a push glides", { tag: "@game-sokoban" }, async ({ page }) => {
  await page.goto("/play/sokoban/");
  expect(await page.evaluate(() => {
    document.querySelector('.sk-pad [data-dir="R"]').click();
    return document.querySelectorAll(".sk-board .is-moving").length;
  }), "the keeper and the crate").toBe(2);
  await expect(page.locator(".sk-board .is-moving")).toHaveCount(0);
  await page.locator(".tb-mode").click();
  await page.locator("#sk-room").selectOption("3");
  await page.keyboard.press("Escape");
  await expect(page.locator("#sk-num")).toHaveText("4/53");
});

test("snackwords: rules and hard mode are in the toolbar", { tag: "@game-snackwords" }, async ({ page }) => {
  for (const [width, height] of [[320, 640], [390, 844], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/play/snackwords/");
    // One word a day, so there is nothing to restart.
    await expect(page.locator(".tb-icon")).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    if (height > 700) expect(await page.locator("#sw-keys").evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(height);
  }
  await page.getByRole("button", { name: "Game settings" }).click();
  await page.locator("#sw-hard").click();
  await expect(page.locator("#sw-hard")).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  for (const key of "CRANE") await page.keyboard.press(key);
  await page.keyboard.press("Enter");
  await expect(page.locator('.sw-cell[data-state]')).toHaveCount(5);
  await page.getByRole("button", { name: "Game settings" }).click();
  await page.locator("#sw-hard").click();
  await expect(page.locator("#sw-hard"), "too late to change").toHaveAttribute("aria-checked", "true");
});

test("crossword: every grid shape fits, and only the screen width makes squares small", { tag: "@game-crossword" }, async ({ page }) => {
  for (const [width, height] of [[390, 844], [320, 640], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/play/crossword/");
    const bad = await page.evaluate(() => {
      const out = [];
      let tall = 0;
      for (let i = 0; i < 60; i++) {
        document.getElementById("cw-new").click();
        const grid = document.querySelector(".cw-grid"), r = grid.getBoundingClientRect();
        const cols = +grid.style.getPropertyValue("--cols"), rows = +grid.style.getPropertyValue("--rows");
        if (rows > cols) tall++;
        const square = r.width / cols;
        if ((square < 23 && r.width < grid.parentElement.clientWidth - 2) || document.documentElement.scrollWidth > innerWidth || (innerHeight > 640 && r.bottom + scrollY > innerHeight)) out.push([cols, rows, Math.round(square), Math.round(r.bottom + scrollY)]);
      }
      return { out, tall };
    });
    expect(bad.tall, "some tall grids were tried").toBeGreaterThan(0);
    expect(bad.out, width + "×" + height + ": columns, rows, square, bottom").toEqual([]);
  }
});
