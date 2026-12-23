import { test, expect } from "@playwright/test";
import { openOptions } from "./helpers/options.mjs";

for (const width of [320, 390, 1280]) {
  test("Block Puzzle shows the anchor and collisions at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/play/block-puzzle/?daily=222");
    const slots = page.locator(".bp-piece");
    const cells = page.locator(".bp-cell");
    await expect(page.locator(".bp-wrap")).toHaveCSS("--block-face", /block-orange\.webp/);
    expect(await slots.evaluateAll(buttons => buttons.every(b =>
      b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight))).toBe(true);
    // A four-wide bar, then a J with an empty top-left corner.
    await slots.first().click();
    await cells.nth(42).click();
    await expect(page.locator(".is-filled")).toHaveCount(4);
    await slots.nth(1).focus();
    await page.keyboard.press("Enter");
    await expect(slots.nth(1)).toBeFocused();
    await expect(slots.nth(1).locator(".bp-mini > :first-child")).toHaveClass("is-off");
    await cells.nth(18).hover();
    await expect(cells.nth(18)).toHaveClass(/is-anchor/);
    await expect(page.locator(".is-ghost")).toHaveCount(4);
    await cells.nth(26).click();
    await expect(page.locator(".is-filled.is-ghost-bad")).toHaveCount(2);
    await expect(page.locator(".is-filled")).toHaveCount(4);
    await cells.nth(18).click();
    await expect(page.locator(".is-filled")).toHaveCount(8);
    await expect(page.locator(".is-ghost-bad")).toHaveCount(0);
  });
}

test.describe("Block Puzzle touch", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 700 } });
  test("Big board stays playable with the PNG fallback", async ({ page }) => {
    await page.route("**/block-orange.webp", route => route.abort());
    await page.goto("/play/block-puzzle/");
    await openOptions(page);
    await page.locator('[data-mode="10"]').tap();
    await expect(page.locator(".bp-cell")).toHaveCount(100);
    await expect(page.locator(".bp-wrap")).toHaveCSS("--block-face", /block-orange\.png/);
    await page.locator(".bp-piece").first().tap();
    await page.locator(".bp-cell").first().tap();
    await expect(page.locator(".bp-piece").first()).toBeDisabled();
    await expect(page.locator(".is-filled").first()).toBeVisible();
  });
});
