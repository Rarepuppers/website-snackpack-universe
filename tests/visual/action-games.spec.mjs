import { waitForPaint } from "./helpers/paint.mjs";
import { test, expect } from "@playwright/test";

// Action, soccer and timed games: the shared title bar, with every panel
// holding the game until the player is ready.
const click = (selector) => (page) => page.locator(selector).first().click();
const GAMES = {
  "asteroid-destroyer": { start: click("#as-start"), moving: true },
  "brick-breaker": { start: click("#bb-start"), moving: true },
  cascade: { start: (page) => page.keyboard.press("Space"), moving: true },
  "flappy-snacky": { start: click("#fl-canvas"), moving: true },
  pinball: { start: click('[data-mode="classic"]'), moving: true },
  "snacky-worm": { start: (page) => page.keyboard.press("ArrowRight"), moving: true },
  "table-tennis": { start: click("#tt-start"), moving: true },
  "target-shooting-arena": { start: click("#ts-shoot") },
  "crossbar-challenge": { start: click("#cb-shoot") },
  "dribble-rush": { start: click("#dr-canvas"), moving: true },
  "free-kick-curl": { start: click("#fk-shoot") },
  "goalkeeper-hero": { start: click('#gk-pad [data-dir="L"]') },
  "header-hero": { start: click("#hh-head") },
  "keepy-uppy": { start: click("#ku-kick"), moving: true },
  "penalty-shootout": { start: click('.pk-pad [data-dir="L"], [data-dir="L"]') },
  // The clock only runs while a question is open.
  "soccer-trivia-sprint": { start: async (page) => { await click(".trivia-options button")(page); await click("#trivia-next")(page); } },
  "flag-frenzy": { noRestart: true },
  "math-facts": { start: (page) => page.keyboard.press("9"), noPause: true },
  typing: { start: async (page) => { await page.locator("#ty-text").click(); await page.keyboard.press(await page.locator("#ty-chars .cur, #ty-chars .now, #ty-chars span").first().textContent() || "a"); }, noPause: true }
};

for (const [slug, game] of Object.entries(GAMES)) {
  const tag = { tag: "@game-" + slug };

  test(slug + ": the title bar fits and its panels work", tag, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    for (const [width, height] of [[1280, 800], [390, 844], [320, 640]]) {
      await page.setViewportSize({ width, height });
      await page.goto("/play/" + slug + "/");
      await expect(page.locator(".tb-icon")).toHaveCount(game.noRestart ? 3 : 4);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), slug + " at " + width).toBe(0);
      const boxes = await page.locator(".tb-icon").evaluateAll(icons => icons.map(icon => {
        const { height, right } = icon.getBoundingClientRect();
        return { height, right };
      }));
      for (const box of boxes) {
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.right).toBeLessThanOrEqual(width);
      }
    }
    await expect(page.locator("[data-sp-audio-toggle]")).toHaveCount(0);
    await page.getByRole("button", { name: "How to play" }).click();
    await expect(page.locator("#tb-help li").first()).toBeVisible();
    await expect(page.locator("#how-to-play")).toHaveCount(1);
    await page.keyboard.press("Escape");
    // Nothing was under way, so nothing is left paused.
    await expect(page.locator(".sp-pause-overlay.is-open")).toHaveCount(0);
    await page.getByRole("button", { name: "Game settings" }).click();
    const sound = page.locator("#tb-sound"), before = await sound.getAttribute("aria-checked");
    await sound.focus();
    await page.keyboard.press("Space");
    await expect(sound, "Space belongs to the panel").not.toHaveAttribute("aria-checked", before);
    expect(errors).toEqual([]);
  });

  if (game.start) test(slug + ": a panel holds the game, and Restart starts again", tag, async ({ page }) => {
    await page.clock.install();
    await page.goto("/play/" + slug + "/");
    await waitForPaint(page);
    await game.start(page);
    const overlay = page.locator(".sp-pause-overlay.is-open");
    if (game.moving) await expect(page.locator("#sp-pause")).toBeEnabled();
    await page.getByRole("button", { name: "Game settings" }).click();
    if (!game.noPause) {
      // A shot in the air lands first, then the game holds.
      await expect(overlay).toHaveCount(1, { timeout: 9000 });
      const picture = () => page.evaluate(() => [...document.querySelectorAll(".game-stage canvas")].map((c) => c.toDataURL()).join("") + document.querySelector(".game-readout").textContent);
      if (slug !== "pinball") {
        const still = await picture();
        await page.clock.runFor(700);
        expect(await picture(), "nothing moves behind the panel").toBe(still);
      }
      await page.keyboard.press("p");
      await expect(overlay, "P is not a game key in a panel").toHaveCount(1);
    }
    await page.keyboard.press("Escape");
    await expect(page.locator("#tb-settings")).toBeHidden();
    if (!game.noPause) {
      await expect(overlay, "the player chooses when to carry on").toHaveCount(1);
      await expect(page.locator(".sp-pause-resume")).toBeFocused();
    }
    const restart = page.getByRole("button", { name: "Restart game" });
    await restart.click();
    await expect(page.locator("#tb-restart")).toBeVisible();
    await page.getByRole("button", { name: "Keep playing" }).click();
    await restart.click();
    await page.locator("#tb-restart [data-restart]").click();
    await expect(page.locator("#tb-restart")).toBeHidden();
    await expect(overlay).toHaveCount(0);
    const score = page.locator("#mf-score, [id$='-score'], #pk-you, #tt-sl").first();
    if (await score.count()) await expect(score).toHaveText(/^0/);
  });
}

test("math-facts: the sprint clock stops while a panel is open", { tag: "@game-math-facts" }, async ({ page }) => {
  await page.clock.install();
  await page.goto("/play/math-facts/");
  await page.locator('[data-mode="sprint"]').click();
  await page.keyboard.press("9");
  await page.getByRole("button", { name: "Game settings" }).click();
  const clock = page.locator("#mf-clock"), before = await clock.textContent();
  await page.clock.runFor(2300);
  await expect(clock).toHaveText(before);
  await page.keyboard.press("Escape");
  await expect(clock).not.toHaveText(before, { timeout: 4000 });
});

test("flappy-snacky: Space flaps again after a tap on the title bar", { tag: "@game-flappy-snacky" }, async ({ page }) => {
  await page.goto("/play/flappy-snacky/");
  await page.getByRole("button", { name: "How to play" }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Space");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  // The menu line goes once Space starts a flight, however long that flight lasts.
  await expect(page.locator("#fl-status")).not.toContainText("to start flying");
});
