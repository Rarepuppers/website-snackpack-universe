import { test, expect } from "@playwright/test";
import { openOptions } from "./helpers/options.mjs";

async function choose(page, selector) {
  const option = page.locator(selector);
  if (!await option.isVisible()) await openOptions(page);
  await option.click();
  // Two groups of choices keep the panel open.
  await page.keyboard.press("Escape");
}

for (const [size, pairs, width] of [["quick", 6, 390], ["classic", 8, 1280], ["challenge", 10, 390], ["expert", 15, 320]]) {
  test("Memory Match " + size + " has distinct Squad pairs", async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/play/memory-match/?daily=2026-12-15");
    if (size !== "classic") await choose(page, '[data-size="' + size + '"]');
    const board = page.locator("#m-board");
    const cards = page.locator(".mem-card");
    await expect(cards).toHaveCount(pairs * 2);
    await expect(board.locator(".mem-face--cover .snack-symbol--popcorn")).toHaveCount(pairs * 2);
    await expect(board.locator("img")).toHaveCount(pairs * 2);
    await board.locator("img").evaluateAll(images => Promise.all(images.map(i => i.decode())));
    const ids = await cards.evaluateAll(els => [...new Set(els.map(el => el.dataset.sym))]);
    expect(ids).toHaveLength(pairs);
    expect(await board.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    for (const id of ids) {
      const pair = board.locator('[data-sym="' + id + '"]');
      await expect(pair).toHaveCount(2);
      await pair.first().click();
      await pair.last().click();
      await expect(pair.first()).toHaveAccessibleName(/^Matched /);
    }
    await expect(page.locator("#m-status")).toContainText("Solved in " + pairs + " moves");
  });
}

test("Memory Match keeps a legacy Snacks save when changing faces", async ({ page }) => {
  await page.goto("/play/memory-match/");
  await choose(page, '[data-faces="snacks"]');
  const cards = page.locator(".mem-card");
  const id = await cards.first().getAttribute("data-sym");
  const pair = page.locator('.mem-card[data-sym="' + id + '"]');
  await pair.first().click();
  await pair.last().click();
  await choose(page, '[data-faces="squad"]');
  await expect(page.locator(".mem-card.is-matched")).toHaveCount(0);
  await page.evaluate(() => window.SnackPackStore.remove(window.SnackPackStore.key("memory-match", "faces")));
  await page.reload();
  await page.locator("[data-resume]").click();
  await expect(page.locator(".mem-card.is-matched")).toHaveCount(2);
  await expect(page.locator("#m-sub")).toContainText("Snacks");
});

test("Memory Match restart clears the old mismatch timer", async ({ page }) => {
  await page.clock.install();
  await page.goto("/play/memory-match/");
  const first = page.locator(".mem-card").first();
  const old = await first.getAttribute("data-sym");
  await first.click();
  await page.locator('.mem-card:not([data-sym="' + old + '"])').first().click();
  await page.locator("#m-new").click();
  const id = await first.getAttribute("data-sym");
  await first.click();
  await page.clock.runFor(900);
  await page.locator('.mem-card[data-sym="' + id + '"]').last().click();
  await expect(page.locator(".is-matched")).toHaveCount(2);
});

test.describe("Memory Match on a narrow phone", () => {
  test.use({ hasTouch: true, serviceWorkers: "block", viewport: { width: 320, height: 720 } });
  test("Memory Match daily repeats with distinct text when portraits fail", async ({ page }) => {
    await page.route("**/squad/*.webp", route => route.abort());
    await page.goto("/play/memory-match/?daily=2026-12-15");
    const layout = () => page.locator(".mem-card").evaluateAll(cards => cards.map(c => c.dataset.sym));
    const ids = await layout();
    await page.reload();
    expect(await layout()).toEqual(ids);
    await choose(page, '[data-size="expert"]');
    const fallback = page.locator(".mem-fallback");
    await expect(fallback).toHaveCount(30);
    expect(new Set(await fallback.allTextContents()).size).toBe(15);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const first = page.locator(".mem-card").first();
    await first.tap();
    await expect(first).toHaveAccessibleName(/^Card showing /);
    const mate = page.locator('.mem-card[data-sym="' + await first.getAttribute("data-sym") + '"]').last();
    await mate.press("Enter");
    await expect(page.locator(".mem-card.is-matched")).toHaveCount(2);
  });
});
