# Arcade release checks

On Windows and macOS use the website checkout, Node 24, npm ci and the Chromium version in the lockfile. Run `node scripts/visual-scope.mjs changed` before staging changes. This compares the working tree with HEAD and includes untracked files. Run `node --test workers/arcade-rooms/test/*.test.mjs` for account or results changes. Use `node scripts/visual-scope.test.mjs` and `node scripts/check-game-scopes.mjs` to verify selection.

- Changes to the profile run the dashboard and real guest journey. Account code adds events, records, funnel and football checks. Known account modules also run the database suite. Test-only server changes require no browser.
- The shared football controller covers all eleven games. Mixed changes use the union, with one execution per test. Unknown cross-site changes still request all checks.
- Keep account deletion, privacy boundaries, result validation, offline behaviour, game rules and responsive interactions. Exercise each distinct failure mode once. Add new cases for new behaviours, not each file touched.
- Sunday and manual checks retain the comprehensive suites and full simulations. Run the relevant family locally after changes. During investigation, rerun the failing test before repeating its group. Reuse unchanged evidence. Confirm the Pages release separately from slower regression monitoring.
- CI caches the lockfile-matched Chromium shell. A real launch probes runner dependencies and falls back to installing them if absent. Do not cache sessions, user profiles or test output.

## Selection baseline

For the Profile 2.0 file list (709b372a1), Playwright listed 865 cases before classification and 308 after. The additional guest case applies to both. The old browser groups took 422 and 425 seconds in parallel. The Brain Games job took 826 seconds including 281 seconds for Chromium. That job is no longer selected for this file list. These are historical timings and selection counts, not a promised duration.

On the first full run after the change (a7b6fd110), browser setup took 6–7 seconds in the three updated jobs. Both browser groups, the account and integrity checks and the Brain Games job passed. The longest general browser group took 604 seconds, so the biggest routine saving is selecting fewer tests. A change to test infrastructure itself intentionally triggers broad coverage.

## Personal records coverage

| Family | Titles | Record source |
| --- | ---: | --- |
| Brain Games | 149 | 97 ports and 52 classic, table and puzzle games call the finish handler with the actual game ID, including titles sharing a URL. |
| Game Night | 65 | Signed-in server results, with a separate private result for eligible single-player local rounds. |
| Other games | 71 | Game-specific completion handlers, including 15 puzzle-kit games, football, fishing trips and completed Last Bastion runs. |
| Atlas Quest | 1 | Existing synced daily and outline summaries. Deleting the cloud save removes the records. |

Use the catalogue as the inventory. The database test in phase8 exercises every title and checks isolation, duplicate protection and the three-board boundary. The existing Brain Games release journey verifies real saved guest records, including reloads and exclusion of shared seats. The profile suite covers guest control, search, signed-in statistics and opt-in. For a cross-catalogue release also check that every game shell loads the account API with a test session. Do not write test results to production.

For new games, emit one summary at the actual finish. Pass only supported numbers, never the guesses, text, hands or answers. Use canonical library IDs. Record outcomes only when the game can attribute a win, draw or loss. Some ports expose only a terminal message, so verify the verdict mapping in play/brain-games/ports/game.js if their end copy changes. Make generated source changes in tests/*-pilots or tests/arcade as appropriate and verify with `node scripts/build-brain-arcade.cjs --check`. A guest can disable or clear device records independently of game saves.

Cloud records keep lifetime totals, up to 30 daily summaries and eight round references. The dashboard reads private data in a single database batch. Online streaks use the selected period capped at 30 days. The three voluntary weekly boards read only eligible server-scored matches. Never accept browser summaries for weekly placement.
