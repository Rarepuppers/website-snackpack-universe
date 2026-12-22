# Dominoes · private playtest

[Open the local game](index.html) in a browser. Keep this folder under tests, excluded by the website’s Jekyll configuration. It has no public listing, tracking, sign-in, ads, download prompt or daily challenge. Ordinary rematches are the first question to test.

## What to try

Play one hand against the CPU, then select First to 50 and start a new match. Draw uses the boneyard. Block skips drawing. Both use seven tiles per seat from a double-six set, with Casual, Standard and Sharp opponents. Try all three locally. App access rules stay unchanged.

Look for the highlighted open ends. Play a tile matching either end. A choice of ends stays with the player. Check that cancelling restores focus, that the chain reads left to right on each row, and that a blocked hand explains the points. Reload during a CPU turn and between hands. Browser storage availability varies for local files. A completed game clears the save.

## Reproduction

The Vol 1 TypeScript engine is the source of truth. From this directory in the nested website checkout, use Node 24+ and the website’s installed Playwright.

- Run `node build.mjs --check` to check the generated browser rules. Run `node build.mjs` to refresh after changing the app engine.
- Run `node check.mjs` for 1,200 seeded pilot matches, explicit tie and zero-score cases and 96 more matches covering app settings including four seats and double-nine.
- Run `node browser.cjs ../..` for single hands and races at 320, 390 and 1200 pixels, including keyboard actions, resume, replay, damaged saves and unavailable storage.

## Before public listing

The December review found no matching non-brand queries in the sampled Search Console rows. Demand remains unknown. Compare independent name searches, competition and naming conflicts with Mancala before choosing public wording. Reuse SnackPack felt and Vol 1 artwork. A 144 × 144 tile, 1200 × 630 social image, arcade shell and public analytics integration remain release work. Keep the app engine drift check in the release checks.

Compare against Backgammon with equivalent placement for two full weeks after an approved release. Separate classroom and campaign traffic. Compare opens per exposure, first human plays per open, first finishes per start, and actual rematches per finish. Extend sparse samples. Check long chains, focus and CPU pacing with players on real phones before deciding whether to expand.
