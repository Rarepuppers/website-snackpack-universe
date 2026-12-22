# Arcade and classroom plan · 22 December 2026

[Play](https://www.snackpackuniverse.com/play/) · [Daily](https://www.snackpackuniverse.com/play/daily/) · [December baseline](docs/archive/ARCADE-2026-12-14.md) · [November decisions](docs/archive/ARCADE-2026-11-delivery.md) · [Release notes](docs/RELEASE-NOTES.md)

The December baseline covered 54 games and 30 daily challenges. Keep free play, visible replay controls and optional app suggestions. The December art and gameplay audit is complete. The companion SnackPack repository keeps the 54 decisions in `reports/website-play-review.md`.

## Approved discovery and game rollout

The [main grid](play/index.html) contains 54 tiles. The separate [Brain Games collection](play/brain-games/arcade/index.html) lists 52 games, including Dominoes and Mancala. The 52 label describes that collection alone. [Previous plan](docs/archive/ARCADE-before-unification-2026-12-22.md).

1. **Unify discovery first.** Reconcile the 106 listings by stable IDs, aliases, rules and playable URLs before advertising a total. Search both collections, retain category filters and add player-count and strategy filters. Keep Thirteen and 2048 prominent. Preserve landing pages, favorites, recent play, saved games and return context. Keep raw search text in the tab. Show optional app links only for the right volume and available platform.
2. **Port existing games.** Start with Ludo and Speed from Vol 2, then Euchre from Vol 1, then Battleships and Bubble Pop (`bubble-shooter`) from Vol 3. Keep Koi-Koi private pending its Android checks. Do not count the hidden playtest.
3. **Build six games with shared rules and assets.** Start with Shut the Box, Farkle and Yukon Solitaire. Follow with Cribbage, Ultimate Tic-Tac-Toe and Chinese Checkers. Target 117 listings or 118 with Koi-Koi, subject to reconciliation. These are projections.
4. **Review before adding more.** After two full weeks per release, compare visibility, opens, first moves, completions, repeat starts and app clicks by traffic source and device. Extend sparse samples. Hold Canfield, Forty Thieves, Sevens, Mexican Train Dominoes, Durak, Scopa, Hex, Bulls and Cows and Royal Game of Ur for that review.

Extend the weekly dashboard with separate collection and combined results. Preserve historical start definitions, exclude duplicate events, and test opt-out. Check category and search results, favorites, Continue, Back and replay from both entry points. Verify direct links and count each playable game once.

Keep the [release checks](tests/arcade/RELEASE.md) with the generated games. The combined checks covered all 52 routes, completion and repeat counts, opt-out, search, return navigation, FreeCell saves, card controls and Quick 64. The [Arcade privacy page](privacy/arcade/index.html) covers both the catalogue counts and optional feedback. Compare feedback and round counts from the deployment date onward.

## Decisions still open

| Sydney review | Question | What to do |
| --- | --- | --- |
| 27 December 2026 at 10 am | Are players reaching the first move and returning for another round? | Exclude the partial 27th. Check 2048 and Klondike first moves, Snacky Worm replay, Golf wins, Minesweeper progress and Spider phone play. Check class links for Snack Typer and Fact Sprint. Fix broken starts, input or saves first. |
| 4 January 2027 at 10 am | Did the earlier December releases improve play? | Compare 14–27 December against 29 November–12 December. Separate classroom, campaign and seasonal traffic where possible. Check organic search separately. Report sample sizes and any missing segments. |
| Same January review | Are the 16 December additions worth expanding? | Use 17–30 December for a full post-release window. Compare Klondike first moves, daily completions and onward clicks. Compare weekly and classic keeper starts, retries and finishes separately. Extend sparse samples. |

Run `node scripts/read-site-events.mjs --from 2026-12-14 --to 2026-12-27` for each date range, then repeat with `--stores`. Use Search Console for queries and Cloudflare for delivery. Report the source time zone. Aggregate events cannot establish next-day retention. A keeper attempt starts on the first in-time dive. Retries are additional attempts in the same mode during that page visit. Weekly and classic rounds have different lengths.

## Priorities after measurement

1. **Protect first moves.** If starts grow and first moves lag, reproduce the opening on a 320 px phone and check controls and resume prompts. If finishes grow and replay lags, check the result screen before investing in new art.
2. **Polish only where evidence points.** Test a personal move target in Klondike, an optional unscored missed-word practice round in SnackWords or a recovery hint in Water Sort. Pick one at a time. Preserve daily credit and existing saves. Keep English classroom games stable while measuring repeat use.
3. **Keep suggestions optional.** Analyse 2048 and Thirteen separately from Connect 4 and Table Tennis. Count eligible offers, visible offers, dismissals, hides, replay and taps separately from permanent badges. Extend below 100 visible offers per version. Stop any suggestion that interferes with class or gameplay. Preserve exclusions, opt-outs, cooldowns and footer support. Leave the follow-up support experiment off. Verify installs, unlocks and donations independently.
4. **Measure each addition.** Complete the [scorecard](play/NEW-GAME-SCORECARD.md), check existing search visibility and compare each new game against a similarly placed title. Prioritize broken starts, lost saves and replay issues over further expansion.

## Release checks

Use the [art brief](CODEX-ASSET-BRIEF-2026-10-17.md) for new artwork. Keep the app engines and website consumers compatible. Test a complete round, keyboard and phone controls, replay, resume, daily dates and classroom exclusions where applicable. Keep screenshots aligned with reviewed Linux CI output. Recheck Sudoku grades and uniqueness when changing the puzzle bank.
