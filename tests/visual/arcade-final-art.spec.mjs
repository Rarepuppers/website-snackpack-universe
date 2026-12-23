import { test, expect } from "@playwright/test";

const games = [
  "backgammon", "cascade", "hearts", "spades", "rummy-500",
  "table-tennis", "asteroid-destroyer", "snacky-worm", "keepy-uppy",
  "target-shooting-arena", "free-kick-curl", "crossbar-challenge", "dribble-rush", "header-hero",
];
const selectors = [".bg-board", ".cs-layout", ".tc-table", ".tc-table", "#rm-hand", ...games.slice(5).map(() => ".game-stage canvas")];

for (const [i, selector] of selectors.entries()) {
  const slug = games[i];
  // Only the target game sets up distinct left and right edge shots.
  // For the others, measure the active board at both phone widths in one session.
  const edgeShots = slug === "target-shooting-arena";
  for (const width of edgeShots ? [320, 390, 1280] : [320, 1280]) {
    test(slug + " board at " + width, { tag: "@game-" + slug }, async ({page}) => {
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.setViewportSize({width, height: 900});
      if (i >= 5) {
        await page.clock.install({time: new Date("2026-12-16T12:00:00Z")});
        await page.clock.pauseAt(new Date("2026-12-16T12:00:02Z"));
      }
      await page.goto("/play/" + slug + "/");
      const board = page.locator(selector).first();
      await expect(board).toBeVisible();
      if (slug === "backgammon") {
        await page.locator("#bg-roll").click();
        await expect(page.locator(".bg-die.is-playable").first()).toBeVisible();
        await expect(page.locator(".bg-count").first()).toHaveText("5");
      }
      if (slug === "cascade") {
        await page.locator("#cs-hold").click();
        await expect(page.locator("#cs-hold")).toBeDisabled();
        for (const id of ["#cs-hold-cells", "#cs-next"]) {
          const blocks = await page.locator(id + " .cs-next-cell").evaluateAll(list =>
            list.filter(b => b.style.background !== "transparent").length);
          expect(blocks).toBe(4);
        }
      }
      if (slug === "hearts") {
        for (const n of [0, 4, 8]) await page.locator("#hc-hand button").nth(n).click();
        await page.locator("#hc-pass").click();
        const lead = page.locator(".hc-lead");
        await expect(lead.or(page.locator("#hc-hand button:enabled").first()).first()).toBeVisible();
        if (!(await lead.count())) await page.locator("#hc-hand button:enabled").first().click();
        await expect(lead.locator(".card-suit-icon--club")).toBeVisible();
      }
      if (slug === "spades") await expect(page.locator(".sp-trump")).toBeVisible();
      if (slug === "rummy-500") await expect(board.locator("button:disabled").first()).toHaveCSS("opacity", "1");
      if (i >= 5) {
        if (slug === "target-shooting-arena" && width !== 1280) {
          // Exercise the hardest places to separate the target from the goal frame.
          await page.evaluate(right => {
            const original = Math.random;
            const values = [right ? .999 : 0, 0];
            try {
              Math.random = () => values.shift() ?? .5;
              document.querySelector("#ts-new").click();
            } finally { Math.random = original; }
          }, width === 390);
        }
        const start = {
          "table-tennis": "#tt-start", "asteroid-destroyer": "#as-start",
          "keepy-uppy": "#ku-kick", "dribble-rush": "#dr-canvas",
          "free-kick-curl": "#fk-shoot", "crossbar-challenge": "#cb-shoot",
        }[slug];
        if (slug === "crossbar-challenge") await page.locator("#cb-power").fill("94");
        if (start) await page.locator(start).click();
        if (slug === "snacky-worm") await page.keyboard.press("ArrowRight");
        const elapsed = {"target-shooting-arena": 32,"free-kick-curl": 475, "header-hero": 1550, "crossbar-challenge": 810,
          "keepy-uppy": 115, "dribble-rush": 1500, "table-tennis": 1200};
        const pixels = () => board.evaluate(canvas => canvas.toDataURL());
        const before = await pixels();
        await page.clock.runFor(elapsed[slug] || 320);
        if (slug !== "target-shooting-arena") expect((await pixels()) !== before).toBe(true);
        if (slug === "crossbar-challenge") await expect(page.locator("#cb-status")).toContainText(/hit|clipped/i);
      }
      for (const size of width === 320 && !edgeShots ? [320, 390] : [width]) {
        if (size !== width) await page.setViewportSize({width: size, height: 900});
        await expect(board).toBeVisible();
        const box = await board.boundingBox();
        if (slug === "table-tennis" || slug === "asteroid-destroyer") {
          expect(Math.abs(box.width - box.height * 390 / 680)).toBeLessThan(1);
        }
        expect(box.x).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width).toBeLessThanOrEqual(size + 1);
      }
      expect(errors).toEqual([]);
    });
  }
}
