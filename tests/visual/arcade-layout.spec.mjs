import { waitForPaint } from "./helpers/paint.mjs";
import { checkHeader } from "./helpers/header.mjs";
import { test, expect } from "@playwright/test";

// The board must start on the first screen.
//
// Every game page used to open on a marketing hero (eyebrow, H1, a 4–6 line
// paragraph) and a full options row, so on a 375×812 phone the board started
// 672–1,104 px down — below the first screen on almost every game — and on a
// 1280×800 laptop it was cut off. The hero is now a title strip, and where
// height is short the options fold behind one "Options" button
// (game-ui-assets.js + play.css).
//
// Tall portrait canvases (flappy, asteroid, table tennis, cascade…) cannot fit
// whole on a phone, so the rule is that the board is either wholly on screen
// or starts on it with at least 200 px showing.

import { games as pages } from "./helpers/game-pages.mjs";

// Football is a collection with a Cup ladder. Keep it in arcade-mobile and
// football.spec, and measure the actual pitches (including Kickabout) here.
const games = pages.filter(slug => slug !== "football");

// The play surface, in priority order; the first that exists is measured.
const BOARD = [".game-board-wrap", "canvas", "#fc-table", "#gs-cols", ".py-pyramid", ".tp-board", "#mj-board", "#t-hand",
  "#trivia-options", "#ff-input", ".sw-board", "#sol-table", "#spi-table", "#cw-grid", "#ws-board", "#s-board", ".rm-felt", "#bp-board", "#ch-board", "#ks-board", "#pz-board", "#sk-board", "#ty-text", "#mf-board", ".lb-view"];

for (const [label, size] of [["phone", { width: 375, height: 812 }], ["laptop", { width: 1280, height: 800 }]]) {
  test(`every board starts on the first screen (${label})`, { tag: "@game-all" }, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    const bad = [];
    for (const slug of games) {
      await page.goto(`/play/${slug}/`, { waitUntil: "load" });
      await waitForPaint(page);
      const r = await page.evaluate((sel) => {
        const el = sel.map(q => document.querySelector(q)).find(Boolean);
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return { top: Math.round(b.top), whole: b.bottom <= innerHeight, shown: Math.round(Math.min(b.bottom, innerHeight) - b.top), vh: innerHeight };
      }, BOARD);
      if (label === "laptop") await checkHeader(page, slug, bad);
      if (!r) { bad.push(`${slug}: no board element found`); continue; }
      if (r.top >= r.vh || (!r.whole && r.shown < 200)) bad.push(`${slug}: board starts at ${r.top}px, ${r.shown}px visible`);
    }
    console.log(bad.length ? bad.join("\n") : `all ${games.length} boards start on screen`);
    expect(bad).toEqual([]);
  });
}

// Games without the shared toolbar still fold their choices. See puzzle-games.
test("Options shows the folded controls and names the current choice", { tag: "@game-cascade" }, async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/play/cascade/", { waitUntil: "load" });
  const toggle = page.locator(".sp-options-toggle");
  const turbo = page.locator(".game-controls .seg button", { hasText: "Turbo" });
  await expect(toggle).toContainText("Normal");
  await expect(turbo).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(turbo).toBeVisible();
  await turbo.click();
  await expect(toggle).toContainText("Turbo");
  // New game never folds.
  await toggle.click();
  await expect(page.locator("#cs-new")).toBeVisible();
});

// Mahjong laid its tiles out on a fixed 30x40 px grid, so a tile was 28 px
// wide at every width — under a comfortable tap size on a phone and tiny in a
// 640 px desktop stage. The board now scales to its stage; a tap must still
// select the tile under the finger.
test("Mahjong tiles scale with the stage and taps still land", { tag: "@game-mahjong" }, async ({ page }) => {
  for (const size of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(size);
    await page.goto("/play/mahjong/", { waitUntil: "load" });
    const tile = page.locator(".mj-tile.is-open").nth(2);
    const box = await tile.boundingBox();
    expect(box.width, `tile width at ${size.width}px`).toBeGreaterThanOrEqual(size.width < 700 ? 40 : 56);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(tile).toHaveClass(/is-selected/);
  }
});
