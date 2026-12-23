# Browser checks

Run commands from the website root with the locked dependencies and Playwright Chromium installed.

- Preview selection with `git diff --name-only --no-renames origin/main...HEAD | node scripts/visual-scope.mjs classify origin/main HEAD`. Use the merge base as the first revision when the base has moved.
- Use the printed mode with `node scripts/visual-scope.mjs game-thirteen --list` or omit `--list` to run it. Multiple modes combine with commas. Skip the browser step for `none`.
- Run all general checks with `node scripts/visual-scope.mjs all`. The weekly and manual Check website jobs split that suite across two runners. Dedicated workflows cover Last Bastion and game labs. Use `npm run review:last-bastion` for the dense layout evidence.
- Run `node scripts/check-game-faq.mjs` and `node scripts/visual-scope.test.mjs` for the static claims and selection checks. CI runs both in the integrity job.

## Thirteen and Klondike Solitaire

For isolated changes, use game-thirteen, game-solitaire or game-thirteen,game-solitaire with the runner above. A combined run visits both games and runs shared cases once. Mixed site or other game changes keep the broader selection.

In shared specs with game tags, label each case that actually exercises these games with `@game-thirteen` or `@game-solitaire`. The runner includes untagged dedicated files in full. Daily links, store badges and keyboard checks still sweep every applicable game on full runs. Run `node scripts/check-card-scopes.mjs` to verify selection against Playwright’s actual test list.

Run `node scripts/check-thirteen-difficulty.mjs` for the seeded opponent simulation when editing the engine or difficulty settings in `play/thirteen/index.html`. CI runs it independently for Thirteen page changes and full checks. Changes confined to artwork or the room client do not rerun the simulation.

## Adding coverage

Game scopes include the mobile, header, layout, daily and offer checks plus files mentioning the game slug. If a new spec uses indirect routes or generated data, add it to the shared selection or include the relevant slug in the spec. Add a selection assertion for each new dependency. Add new game slugs only after checking their cross-game dependencies. Shared changes and unknown paths default to the full suite.

The SEO shortcut compares both Git revisions. It only applies to listing titles and descriptions in the HTML head. Changes to visible copy, structured data or functionality follow normal path selection. Only superseded runs for the same pull request cancel. Direct pushes each retain their own changed files.
