import { test, expect } from "@playwright/test";

for (const [width, height] of [[320, 568], [390, 844], [1280, 800]]) {
  test("soccer-trivia-sprint: results and replay at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/play/soccer-trivia-sprint/");
    const art = page.locator(".trivia-ticket img");
    const answers = page.locator("#trivia-options button");
    await expect(art).toHaveCount(0);
    for (let i = 0; i < 12; i++) {
      await answers.nth(i % 4).click();
      await page.locator("#trivia-next").click();
    }
    await expect(art).toBeVisible();
    await art.evaluate(img => img.decode());
    const correct = await page.locator(".trivia-dot.correct, .trivia-dot.fast").count();
    const fast = await page.locator(".trivia-dot.fast").count();
    await expect(page.locator(".trivia-summary")).toHaveText(correct + " of 12 correct, " + fast + " fast");
    const replay = page.getByRole("button", { name: "Play again", exact: true });
    await expect(replay).toBeInViewport({ ratio: 1 });
    await expect(art).toBeInViewport({ ratio: 1 });
    expect(await art.evaluate(img => {
      const box = img.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.top + 5) === img;
    })).toBe(true);
    await replay.click();
    await expect(art).toHaveCount(0);
    await expect(page.locator("#trivia-round")).toHaveText("1/12");
    await expect(page.locator("#trivia-score")).toHaveText("0");
    await expect(answers.first()).toBeFocused();
    await expect(page.locator("#trivia-hint")).toBeEnabled();
  });
}
