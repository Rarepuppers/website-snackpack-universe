# Brain Games release

The website serves the tracked files under `play/brain-games/`. Edit the source
under `tests/arcade/`, `tests/table-art/` and the six game directories.
Generate the shared catalog and game rules from the app repository first.
Run `node scripts/build-brain-arcade.cjs` to rebuild the public copy and
commit the source and output together.

The separate web editions of five existing library games live under
`play/brain-games/ports/`. Edit the browser views there. Regenerate the rules,
puzzle packs and fleet art with `node scripts/sync-brain-web-ports.cjs` in the
app checkout. Use `--check` to compare outputs. Keep these editions out of
the 58-game native Arcade list. Page metadata and instructions are in
`scripts/brain-ports.cjs`. Rebuild with the command above, then run
`node scripts/build-arcade-schema.mjs` and `node scripts/build-game-counts.mjs`.

The six shared additions are generated from the companion app checkout with
`node scripts/sync-brain-tables.cjs`. Edit their rule sources in
`shared-game-logic/brain-table/expansion/`, then regenerate both checkouts.
The volume browser includes 58 shared games and five additional web ports.

Website-only tables live in `scripts/web-tables.cjs` and `play/brain-games/ports/`.
They use the same web shell but stay out of the volume catalogue. Run
`node tests/arcade/web-tables.cjs` for Batch 1 and
`node tests/arcade/web-tables-two.cjs` for Batch 2 and
`node tests/arcade/web-tables-three.cjs` for Batch 3,
`node tests/arcade/web-tables-four.cjs` for Batch 4 and
`node tests/arcade/web-tables-five.cjs` for Batch 5.

Eight classics from the shared pages also have their own. Titles, descriptions and
tips are in `scripts/classic-pages.cjs`, and the build writes each page from its
shared source. Run `node tests/arcade/classic-pages.cjs` for the pages, old links
and saves, and `node tests/arcade/president.cjs` for President.

## Before merging

- Run `node tests/arcade/expansion.cjs` for the six new boards. Yukon uses a
  saved endgame for the final move. The other five play through via controls.

- Run `node tests/arcade/ports.cjs` for the five app ports and
  `node tests/arcade/unified.cjs` for all 191 links.

- Run `node scripts/build-brain-arcade.cjs --check` and
  `node tests/arcade/release.cjs` from this repository with Chromium available.
  The latter intercepts requests locally, finishes games and checks restore behavior.
- Run `node tests/arcade/check.cjs` with the three Expo web output folders
  in volume order to verify discovery and return navigation.
- Check the website pull request and ensure the matching app disclosures ship
  before app rollout. After deploying, open the Brain Games by volume link on
  `/play/`, verify the catalog, play a puzzle twice and check return navigation.
  Use the analytics debug buffer for live smoke checks to keep test plays out of totals.
- To withdraw the collection, revert the collection commit and remove its
  generated copies together. Keep privacy disclosures for any active app builds.

## Counts

The normal site host, browser privacy signals, automation exclusions and
`sp.analytics.off` setting apply. Tests collect paths in `SP_EVENTS_DEBUG`.
GoatCounter receives only fixed event paths and labels for this collection.

| Event | Meaning |
| --- | --- |
| `/arcade/<slug>/hub-view` or `catalog-view` | At least half a card visible once per page on Play or the volume browser. |
| `/arcade/<slug>/grid-open` | Main grid selection, also included in the historic hub count. |
| `/arcade/<slug>/start` | First player move in a Brain Game, including the first move after finishing. |
| `/arcade/<slug>/replay-start` | Start after a previous completion on this browser. |
| `/arcade/<slug>/app-info`, `store-play`, `store-apple` | App details and direct store taps counted separately. |
| `/arcade/<slug>/discover` | A player selects a title from the collection. |
| `/arcade/<slug>/complete` | A board or match reaches its end, including a loss or draw. |
| `/arcade/<slug>/repeat` | A completion after an earlier completion of the same title in that browser. |

Direct links can complete without a discovery. Reloads and restoring a finished
game do not count. Clearing browser storage resets the repeat flag.
Repeats are a subset of completions. Report repeat share as repeats divided by
completions, leaving it blank for zero completions. These events cannot identify
unique players or measure day-to-day retention. Search text stays in the tab.
