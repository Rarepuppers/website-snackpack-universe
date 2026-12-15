import { test, expect } from "@playwright/test";

for (const [width, theme] of [[320, "dark"], [390, "cream"], [1280, "light"]]) {
  test("Penalty Shootout switches badges and highlights the next kick at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.addInitScript(t => localStorage.setItem("snackpack.theme.v1", t), theme);
    await page.goto("/play/penalty-shootout/");
    const badge = page.locator("#pk-badge");
    const pitch = page.locator("#pk-canvas");
    const role = page.locator("#pk-role");
    const mark = () => badge.evaluate(c => c.toDataURL());
    await expect(badge).toBeVisible();
    await expect(role).toHaveText("Shoot");
    await expect(page.locator("#pk-track-you .current")).toHaveText("1");
    const boot = await mark();
    await page.locator('#pk-pad [data-dir="L"]').click();
    await expect(role).toHaveText("Dive to save");
    await expect(page.locator("#pk-track-cpu .current")).toHaveText("1");
    await expect(page.locator("#pk-track-you .current")).toHaveCount(0);
    expect((await mark()) !== boot).toBe(true);
    const box = await pitch.boundingBox();
    const turn = await page.locator("#pk-turn").boundingBox();
    expect(turn.y + turn.height).toBeLessThanOrEqual(box.y);
    expect(box.width + box.x).toBeLessThanOrEqual(width);
    await pitch.click({ position: { x: box.width / 2, y: box.height / 2 } });
    await expect(page.locator("#pk-track-you .current")).toHaveText("2");
    await expect(role).toHaveText("Shoot");
    expect((await mark()) === boot).toBe(true);
    await page.locator("#pk-new").click();
    await expect(page.locator(".pk-dot.current")).toHaveText("1");
    await expect(page.locator(".pk-dot.goal, .pk-dot.miss, .pk-dot.woodwork")).toHaveCount(0);
  });
}

test.describe("Penalty Shootout on touch", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 700 }, serviceWorkers: "block" });
  test("Penalty Shootout labels sudden death and full time without badge art", async ({ page }) => {
    await page.route("**/soccer-badges.*", route => route.abort());
    // Both opponents always choose right. Ten saves force sudden death.
    await page.addInitScript(() => {
      Math.random = () => .99;
      const timeout = window.setTimeout;
      window.setTimeout = (fn, ms, ...args) => timeout(fn, Math.min(ms, 10), ...args);
    });
    await page.goto("/play/penalty-shootout/");
    const right = page.locator('#pk-pad [data-dir="R"]');
    await expect(page.locator("#pk-badge")).toBeHidden();
    for (let i = 0; i < 10; i++) await right.tap();
    await expect(page.locator("#pk-round")).toHaveText("6");
    await expect(page.locator("#pk-track-you .current")).toHaveText("6");
    await expect(page.locator(".pk-dot.miss")).toHaveCount(10);
    await right.tap();
    await expect(page.locator("#pk-role")).toHaveText("Dive to save");
    await expect(page.locator("#pk-track-cpu .current")).toHaveText("6");
    await page.locator('#pk-pad [data-dir="L"]').tap();
    await expect(page.locator("#pk-role")).toHaveText("Full time");
    await expect(page.locator(".pk-dot.current")).toHaveCount(0);
    await expect(page.locator("#pk-track-cpu .goal")).toHaveCount(1);
    await expect(right).toBeDisabled();
  });
});
