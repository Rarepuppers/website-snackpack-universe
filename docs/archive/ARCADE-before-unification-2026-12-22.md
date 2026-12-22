Archived 22 December 2026 · [Current plan](../../ARCADE-AND-TELEMETRY-PLAN-2026-11-21.md)

# Arcade and classroom plan · 22 December 2026

[Play](https://www.snackpackuniverse.com/play/) · [Daily](https://www.snackpackuniverse.com/play/daily/) · [December baseline](../../docs/archive/ARCADE-2026-12-14.md) · [November decisions](../../docs/archive/ARCADE-2026-11-delivery.md) · [Release notes](../../docs/RELEASE-NOTES.md)

The December baseline covered 54 games and 30 daily challenges. Keep free play, visible replay controls and optional app suggestions. The December art and gameplay audit is complete. The companion SnackPack repository keeps the 54 decisions in `reports/website-play-review.md`.

## 22 December integration

The [Arcade](../../play/index.html) links to the [52-game catalogue](../../play/brain-games/arcade/index.html) alongside the 2048 and Thirteen app links. The catalogue overlaps the original Arcade. Count its entries separately. Search text stays in the tab and the return link carries only filters and a return flag.

Keep the [release checks](../../tests/arcade/RELEASE.md) with the generated games. The combined checks covered all 52 routes, completion and repeat counts, opt-out, search, return navigation, FreeCell saves, card controls and Quick 64. The [Arcade privacy page](../../privacy/arcade/index.html) covers both the catalogue counts and optional feedback. Compare feedback and round counts from the deployment date onward.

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
4. **Choose one expansion.** Compare independent name searches and board or card replay before listing Dominoes. The Vol. 1 pilot is offline. Prefer Mancala if short two-player demand is stronger. Check existing solitaire indexing before adding variants. Complete the [scorecard](../../play/NEW-GAME-SCORECARD.md), then compare a launch with a similarly placed title for two full weeks.

## Release checks

Use the [art brief](../../CODEX-ASSET-BRIEF-2026-10-17.md) for new artwork. Keep the app engines and website consumers compatible. Test a complete round, keyboard and phone controls, replay, resume, daily dates and classroom exclusions where applicable. Keep screenshots aligned with reviewed Linux CI output. Recheck Sudoku grades and uniqueness when changing the puzzle bank.
