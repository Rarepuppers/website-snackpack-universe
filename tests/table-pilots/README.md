# SnackPack private table pilots

Open [the table](index.html) locally. The three tabs and the [Dominoes table](../dominoes-pilot/index.html) have independent browser saves. A new game replaces only the active tab's save. Local file storage depends on the browser. This directory is excluded from Pages under tests. No hub entries, tracking calls, store links or daily scores are included.

| Pilot | Source of truth | First check |
| --- | --- | --- |
| Dominoes | Brain Games Vol 1, dominoes | Try both open ends, a blocked hand, a draw and an interrupted match. |
| Gin Rummy | Brain Games Vol 1, gin-rummy | Take the discard and verify that it stays locked for this turn. Compare the proposed discard with the resulting deadwood. Try a knock, gin and an undercut. |
| Mancala | Brain Games Vol 1, mancala and shared/searchBudget | Preview bottom pit 3 for an extra turn. Cancel, play it and check the score. Test both players on one device. |
| Dots & Boxes | Brain Games Vol 3, dots-and-boxes | Try both sizes against the CPU or another player. Tap beside a junction, confirm the gold line, close two boxes at once, then check the next turn and replay. |

## Local checks

From this folder in the nested website checkout, use Node 24+ and the site's Playwright installation.

- Run `node build.mjs` to regenerate rules.js from the app engines after edits. Use `node build.mjs --check` to detect drift.
- Run `node check.mjs` for seeded scoring, legality, conservation, save reconstruction and termination tests.
- Run `node browser.cjs` for full games, reload and replay at 320, 390 and 1200 pixels. An optional existing output directory receives screenshots.
- In the sibling dominoes-pilot folder run `node build.mjs --check && node check.mjs && node browser.cjs ../..` for the separate Dominoes engine and interface.
- Run `node apps.cjs /path/to/vol1-export /path/to/vol3-export` for all four Expo previews. Each export must contain index.html. The test serves only local files to private Chromium contexts and uses synthetic profiles. It shortens the Gin CPU pauses. Set `GAME` to `dominoes`, `gin-rummy`, `mancala` or `dots-and-boxes` to isolate a single game.

Vol 1 uses its existing Gin Rummy and Mancala entries. The same-device Mancala option skips solo win records. Vol 3 opens at `/game/dots-and-boxes` in development, or in a local Expo web preview built with `EXPO_PUBLIC_TABLE_PILOTS=1`. Leave the flag unset in distribution builds. The prototype has an isolated save and no catalogue or achievement entry.

## Before release

Check physical phone gestures, landscape and text scaling. Compare each pilot independently, with Gin Rummy beside Rummy 500, Mancala beside other two-player games, and Dots & Boxes beside strategy games. Complete the arcade scorecard, name research, art, privacy review and real-player testing before any public listing. Keep app lineup counts unchanged until catalogue integration is approved.
