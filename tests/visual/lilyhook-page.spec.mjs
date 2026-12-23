import { test, expect } from "@playwright/test";

// The arcade page around Lilyhook Bay: it frames the 3D game, so these check
// that the page's own buttons really reach it.
const tag = { tag: "@game-lilyhook-bay" };

async function open(page) {
  await page.goto("/play/lilyhook-bay/");
  await page.locator("#lb-start").click();
  await expect(page.locator("#lb-cover")).toBeHidden({ timeout: 25000 });
  return page.frameLocator(".lb-view iframe");
}

test("lilyhook-bay: the page fits, and the game waits for Go fishing", tag, async ({ page }) => {
  for (const [width, height] of [[320, 640], [390, 844], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/play/lilyhook-bay/");
    await expect(page.locator(".tb-icon")).toHaveCount(3);
    await expect(page.locator(".lb-view iframe")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    const start = await page.locator("#lb-start").boundingBox();
    expect(start.y + start.height).toBeLessThanOrEqual(height);
  }
});

test("lilyhook-bay: cast from the keyboard, hold behind Pause and panels, then carry on", tag, async ({ page }) => {
  test.slow();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const game = await open(page);
  await page.keyboard.down("Space");
  await expect(game.locator("#meter")).toBeVisible();
  await page.locator("#sp-pause").click();
  await expect(page.locator(".sp-pause-overlay.is-open")).toHaveCount(1);
  const fill = () => game.locator("#meter-fill").evaluate((el) => el.style.width);
  const held = await fill();
  await page.waitForTimeout(400);
  expect(await fill()).toBe(held);
  await page.locator(".sp-pause-resume").click();
  await expect.poll(fill).not.toBe(held);
  await page.keyboard.up("Space");
  await page.keyboard.press("Space"); // completes the cast if the key was let go on the page
  await expect(game.locator("#depth-pill")).toBeVisible({ timeout: 10000 });
  await page.getByRole("button", { name: "Game settings" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".sp-pause-overlay.is-open")).toHaveCount(1); // mid-cast it waits
  expect(errors).toEqual([]);
});

test("lilyhook-bay: sound follows the arcade setting both ways", tag, async ({ page }) => {
  test.slow();
  const game = await open(page);
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("bobberbay_save_v1") || "{}").settings?.sound);
  const muted = () => page.evaluate(() => window.SnackPackAudio.isMuted());
  expect(await muted()).toBe(false); // on for new players
  await page.getByRole("button", { name: "Game settings" }).click();
  await page.locator("#tb-sound").click();
  await page.keyboard.press("Escape");
  await expect.poll(saved).toBe(false);
  await expect(page.locator(".sp-pause-overlay.is-open")).toHaveCount(0); // at the pier it carries on
  await game.locator("#btn-settings").click();
  await game.locator('[data-t="sound"]').click();
  await expect.poll(saved).toBe(true);
  await expect.poll(muted).toBe(false);
  await game.locator('[data-t="sound"]').click();
  await expect.poll(saved).toBe(false);
  await expect.poll(muted).toBe(true);
});

test("lilyhook-bay: progress shows on the page, and a new fish can be shared", tag, async ({ page, context }) => {
  await page.goto("/play/lilyhook-bay/");
  const other = await context.newPage();
  await other.goto("/play/lilyhook-bay/");
  await page.locator("#lb-start").click();
  await expect(page.locator("#lb-cover")).toBeHidden({ timeout: 25000 });
  await other.evaluate(() => {
    const save = JSON.parse(localStorage.getItem("bobberbay_save_v1") || "{}");
    save.guide = { ...save.guide, koi: { n: 1, best: 1 } }; save.pearls = 42; save.casts = 1;
    localStorage.setItem("bobberbay_save_v1", JSON.stringify(save));
  });
  await expect(page.locator("#lb-fish")).toHaveText("1/10");
  await expect(page.locator("#lb-pearls")).toHaveText("42");
  await expect(page.locator("#lb-share")).toContainText("Found 1 of 10 fish");
  await other.reload();
  await expect(other.locator("#lb-start")).toHaveText("Continue fishing");
});

test("lilyhook-bay: full screen fills the window and Escape leaves it", tag, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/play/lilyhook-bay/");
  await page.locator("#lb-full").click();
  const box = await page.locator(".lb-stage").boundingBox();
  expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, 390, 844]);
  await expect(page.locator("#lb-start")).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(page.locator("#lb-full")).toHaveAttribute("aria-pressed", "false");
});
