import { waitForPaint } from "./helpers/paint.mjs";
import { test, expect } from "@playwright/test";

const surfaces = [
  { slug: "hub", path: "/play/", target: "#games" },
  { slug: "2048", path: "/play/2048/", target: ".game-stage" },
  { slug: "sudoku", path: "/play/sudoku/", target: "#su-board" },
  { slug: "solitaire", path: "/play/solitaire/", target: ".game-stage" },
  { slug: "water-sort", path: "/play/water-sort/?daily=2026-08-29", target: ".game-stage" },
  { slug: "stats", path: "/play/stats/", target: "main" }
];
const themes = ["cream", "dark", "light"];
const viewports = { desktop: { width: 1280, height: 900 }, mobile: { width: 390, height: 844 } };

for (const surface of surfaces) for (const theme of themes) for (const [viewportName, viewport] of Object.entries(viewports)) {
  test(`${surface.slug} · ${theme} · ${viewportName}`, { tag: "@game-" + surface.slug }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(({ selectedTheme }) => {
      localStorage.clear();
      localStorage.setItem("snackpack.theme.v1", selectedTheme);
      localStorage.setItem("snackpack.seasonal-appearance.v1", "classic");
      let seed = 123456789;
      Math.random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
      Date.now = () => Date.UTC(2026, 7, 29, 2, 0, 0);
    }, { selectedTheme: theme });
    await page.goto(surface.path, { waitUntil: "load" });
    await waitForPaint(page);
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}.topbar{position:static!important}" });
    // Chromium only paints fixed backgrounds inside the viewport during a
    // tall element capture. Scroll the wash for hub captures so offscreen
    // cards retain their actual themed background instead of screenshot white.
    if (surface.slug === "hub") {
      await page.addStyleTag({ content: "body{background-attachment:scroll!important}" });
      await page.locator("#games .game-grid img").evaluateAll(images =>
        Promise.all(images.map(img => { img.loading = "eager"; return img.decode(); })));
    }
    await expect(page.locator(surface.target).first()).toBeVisible();
    await expect(page.locator(surface.target).first()).toHaveScreenshot(`${surface.slug}-${theme}-${viewportName}.png`, {
      // Linux and Windows rasterize the small Sudoku numerals differently;
      // layout and colours remain exact, while a 5% glyph allowance avoids
      // making antialiasing itself the regression target.
      maxDiffPixelRatio: surface.slug === "sudoku" && viewportName === "mobile" ? 0.05 : 0.025
    });
  });
}
