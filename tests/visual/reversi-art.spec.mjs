import { test, expect } from "@playwright/test";
import { openOptions } from "./helpers/options.mjs";

for (const width of [320, 390, 1280]) {
  test("reversi: legal rings and player colours at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/play/reversi/");
    const legal = page.locator(".rv-sq.legal");
    const moves = () => legal.evaluateAll(cells => cells.map(c => Number(c.dataset.i)));
    expect(await moves()).toEqual([19, 26, 37, 44]);
    const squares = await page.locator(".rv-sq").evaluateAll(cells => cells.every(cell => {
      const rect = cell.getBoundingClientRect();
      return Math.abs(rect.width - rect.height) < 1;
    }));
    expect(squares).toBe(true);
    await openOptions(page);
    await page.locator('[data-players="2"]').click();
    await page.locator("#tb-options .tb-close").click();
    await page.getByRole("button", { name: "Game settings" }).click();
    await page.locator('#rv-you-sw [data-id="blue"]').click();
    await page.locator('#rv-cpu-sw [data-id="amber"]').click();
    await page.locator("#tb-settings .tb-close").click();
    await expect(page.locator(".rv-disc.b.blue")).toHaveCount(2);
    await expect(page.locator(".rv-disc.w.amber")).toHaveCount(2);
    await page.locator(".rv-sq").first().focus();
    for (const key of ["ArrowDown","ArrowDown","ArrowRight","ArrowRight","ArrowRight"]) {
      await page.keyboard.press(key);
    }
    await expect(legal.first()).toHaveAttribute("aria-label", "D3, legal move");
    await expect(legal.first()).toHaveClass(/kbd-cursor/);
    expect(await legal.first().evaluate(el => {
      const ring = getComputedStyle(el, "::before");
      return ring.position !== "absolute" && parseFloat(ring.width) >= el.clientWidth * 0.4;
    })).toBe(true);
    await page.keyboard.press("Enter");
    expect(await moves()).toEqual([18, 20, 34]);
    await expect(page.locator(".rv-sq.legal .rv-disc")).toHaveCount(0);
    await expect(page.locator(".rv-disc.b.blue")).toHaveCount(4);
    await page.locator("#rv-undo").click();
    expect(await moves()).toEqual([19, 26, 37, 44]);
  });
}

test("reversi: restart cancels a pending computer move", async ({ page }) => {
  await page.clock.install();
  await page.goto("/play/reversi/");
  await page.locator(".rv-sq.legal").first().click();
  await page.clock.runFor(260);
  await expect(page.locator(".rv-sq.legal")).toHaveCount(0);
  await page.locator("#rv-new").click();
  await page.clock.runFor(1200);
  await expect(page.locator(".rv-disc")).toHaveCount(4);
  await expect(page.locator(".rv-sq.legal")).toHaveCount(4);
});
