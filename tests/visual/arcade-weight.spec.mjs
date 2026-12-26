import { test, expect } from "@playwright/test";
import { coldLoad } from "./helpers/cold-load.mjs";

test.use({ serviceWorkers: "block" });

// First-load weight budget.
//
// The eight soccer games used to pull ~9 MB each. Two causes: soccer-assets.js
// loaded both pitch sheets on every page when a game only ever draws one, and
// play/sprites/ was 8 MB of raw PNG with no WebP anywhere. Fixing both took a
// cold crossbar-challenge load from 9,082 KB to ~2,300 KB.
//
const SOCCER = ["crossbar-challenge", "dribble-rush", "free-kick-curl", "goalkeeper-hero",
  "header-hero", "keepy-uppy", "penalty-shootout", "target-shooting-arena"];

// Generous enough not to fail on a new sprite, tight enough to catch a
// regression to loading both pitches (+2.4 MB) or shipping raw PNG (+4 MB).
const BUDGET_KB = 3500;

for (const slug of SOCCER) {
  test(`${slug}: stays inside the first-load budget`, { tag: "@game-" + slug }, async ({ page }) => {
    test.slow();
    const { kb, urls } = await coldLoad(page, slug);
    const pitches = urls.filter(url => /pitch-[a-z]+\.(png|webp)/.test(url)).map(url => url.split('/').pop());
    console.log(`${slug}: ${kb} KB cold, pitches=[${pitches.join(",")}]`);
    expect(pitches.length, "fetches exactly one pitch sheet").toBe(1);
    expect(pitches[0], "the pitch is the WebP, not the PNG fallback").toMatch(/\.webp$/);
    expect(kb, `cold first load is ${kb} KB`).toBeLessThan(BUDGET_KB);
  });
}
