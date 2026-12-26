import { test, expect } from "@playwright/test";
import { coldLoad } from "./helpers/cold-load.mjs";

test.use({ serviceWorkers: "block" });

// Shared game art reaches the site through the derivative pipeline
// (scripts/build-game-ui-derivatives.ps1 in the monorepo), which delivers a
// .webp beside every PNG in play/shared-assets/game-ui. Pages ask for the WebP
// (CSS image-set, or arcade-assets.js with a PNG retry) and keep the PNG only
// as a fallback. Before that, flappy-snacky pulled 3.6 MB on a cold load —
// two 1.25 MB background PNGs and 512 px bird frames drawn at 68 px — and
// checkers fetched two ~290 KB piece PNGs.
//
const GAMES = ["flappy-snacky", "checkers", "reversi", "connect-4", "solitaire", "spider-solitaire",
  "tripeaks", "pyramid", "golf-solitaire", "freecell", "thirteen", "memory-match", "minesweeper",
  "picross", "snakes-and-ladders"];

for (const slug of GAMES) {
  test(`${slug}: shared art is fetched as WebP`, { tag: "@game-" + slug }, async ({ page }) => {
    test.slow();
    const { kb, urls } = await coldLoad(page, slug, true);
    const pngs = urls.filter(url => /\/shared-assets\/game-ui\/(?!pinball\/).*\.png$/.test(url));
    console.log(`${slug}: ${kb} KB cold`);
    expect(pngs, "shared-art PNGs fetched by a WebP-capable browser").toEqual([]);
    if (slug === "flappy-snacky") expect(kb, `flappy-snacky cold first load is ${kb} KB`).toBeLessThan(1000);
  });
}
