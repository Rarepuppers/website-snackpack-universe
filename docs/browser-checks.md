# Browser checks

Run commands from the website root with the locked dependencies and Playwright Chromium installed.

- During edits, use `npm run test:changed` to run general browser tests for staged, unstaged and untracked files against HEAD. A clean tree or standalone support, app privacy or Snackverse copy skips Playwright. Use `npm run test:changed -- --list` to preview. After committing, use the revision comparison below.
- Preview selection with `git diff --name-only --no-renames origin/main...HEAD | node scripts/visual-scope.mjs classify origin/main HEAD`. Use the merge base as the first revision when the base has moved.
- Use the printed mode with `node scripts/visual-scope.mjs game-thirteen --list` or omit `--list` to run it. Multiple modes combine with commas. Skip the browser step for `none`.
- Run all general checks with `node scripts/visual-scope.mjs all`. The weekly and manual Check website jobs split that suite across two runners and run the arcade release checks alongside them. Dedicated workflows cover Last Bastion and game labs. Use `npm run review:last-bastion` for the dense layout evidence.
- Run `node scripts/check-game-faq.mjs` and `node scripts/visual-scope.test.mjs` for the static claims and selection checks. CI always checks the selector and runs the FAQ check for arcade inputs. Site-wide link and markup checks still run on every website workflow. To preview optional integrity checks, pipe the same file list into `node scripts/visual-scope.mjs integrity`. Weekly, manual and missing-base runs keep all checks.

## What runs for each page

The local changed command and GitHub Actions use the same selector. `scripts/page-scope.mjs` matches page references in browser specs and lists extra suites for journeys that build URLs dynamically. Update those mappings when adding a dynamic journey. Combined changes run each matching spec once. A spec may exercise several related pages.

- A product page or guide runs the specs that reference it. Pages without a matching browser journey keep site integrity checks in CI.
- A story runs matching journeys plus reader checks that choose books from manifests. The shelf, collections, printables, characters and teacher pages have separate selections.
- An arcade hub change includes the tile generator and search journey. A screenshot baseline selects the corresponding surface. Shared code or unknown paths can still trigger the full suite.
- Last Bastion has dedicated CI jobs. Desktop-only edits skip the web build and browser journeys. The local changed command covers general browser and Brain Games checks only.

## Updating on macOS

The website has its own Git checkout. From the parent SnackPack repository, with the website on `main`, run `git -C website-snackpack-universe pull --ff-only`. Then change into `website-snackpack-universe`. For a fresh install or after a dependency update, run `npm ci` and `npx playwright install chromium`.

Use the scope runner below for focused checks. The `npm run test:visual` command runs the full general suite.

## Website-only Brain Games

For games listed in `scripts/more-games.cjs`, edits confined to `play/brain-games/ports/<id>.js`, game pages, table art and `tests/arcade/rules/<id>.mjs` run the affected games' rules and Chromium journeys. The selector follows imports so consumers of a changed game are included. Generated pages and table art also run the generator check. Shared Brain Games edits run the release suite (`node scripts/visual-scope.mjs brain`). Site integrity still runs in CI.

Use `npm run test:changed` before committing or `node scripts/visual-scope.mjs ports-hus` to check Hus directly. Join multiple game IDs with `+`, for example `ports-hus+nim`. A game-specific regression file exports a default function that the rules runner calls after that game's simulations.

## Game changes

Use the directory name under `play/`, for example `node scripts/visual-scope.mjs game-checkers` or `node scripts/visual-scope.mjs game-2048,game-sudoku`. A combined run includes the union of both sets and runs shared cases once. Header, mobile, layout and offer checks visit the selected pages. Keyboard bindings, store analytics and daily links run for applicable games. Mixed site and game changes keep the broader selection. Full checks still visit every applicable page.

Run `node scripts/check-game-scopes.mjs` to check all game selections against the Playwright inventory. This needs the locked dependencies but does not launch Chromium.

Run `node scripts/check-thirteen-practice.mjs` to verify all authored practice solutions directly against the engine. CI runs these in the integrity job. The phone and laptop layout checks also verify the header while scrolling.

Run `node scripts/check-thirteen-difficulty.mjs` for the seeded opponent simulation when editing the engine or difficulty settings in `play/thirteen/index.html`. CI runs it independently for Thirteen page changes and full checks. Changes confined to artwork or the room client do not rerun the simulation.

Last Bastion keeps its own browser journeys and layout checks for web changes, scheduled runs and manual runs. Changes limited to its desktop directory, Markdown or development unit test files still run the dedicated build and test job.

Lilyhook Bay uses `game-lilyhook-bay` for its page and embedded runtime under `play/labs/lilyhook-bay/`. The lab's development tools remain separate.

## Timing browser checks

Wait for an observable result such as a saved move, controller poll or rendered game scene. Use `waitForPaint(page)` after load for font and layout measurements. For timer-driven games, install the Playwright clock before navigation and use `page.clock.runFor(ms)` to execute the intervening frames and timers. Keep real elapsed time for performance samples, input holds and observation windows where the test would otherwise miss delayed failures.

## Adding coverage

Dedicated specs that mention the game slug run in full. In shared specs that use tags, tag each case that exercises a game with `{ tag: "@game-checkers" }`, an array of relevant tags or `"@game-" + slug` for parameterized tests. Use `@game-all` for checks that loop over every selected game. Untagged cases in these shared specs remain in broader runs. If a new spec uses indirect routes or generated data, add it to the shared selection or include the relevant slug in the spec. Add a selection assertion for each new dependency. Add new game slugs only after checking their cross-game dependencies. Shared changes and unknown paths default to the full suite.

The SEO shortcut compares both Git revisions. It only applies to listing titles and descriptions in the HTML head. Changes to visible copy, structured data or functionality follow normal path selection. Only superseded runs for the same pull request cancel. Direct pushes each retain their own changed files.
