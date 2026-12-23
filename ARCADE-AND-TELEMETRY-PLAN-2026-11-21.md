# Arcade and classroom plan · 23 December 2026

[Play](https://www.snackpackuniverse.com/play/) · [Daily](https://www.snackpackuniverse.com/play/daily/) · [December baseline](docs/archive/ARCADE-2026-12-14.md) · [November decisions](docs/archive/ARCADE-2026-11-delivery.md) · [Release notes](docs/RELEASE-NOTES.md)

The December baseline covered 54 games and 30 daily challenges. Keep free play, visible replay controls and optional app suggestions. The December art and gameplay audit is complete. The companion SnackPack repository keeps the 54 decisions in `reports/website-play-review.md`.

## Live catalog and next review

The [main grid](play/index.html) lists 117 games. Its [63-game volume browser](play/brain-games/arcade/index.html) contains 58 shared games and five ports. Count each destination once. Keep Koi-Koi hidden.

[Completed discovery and game rollout](docs/archive/ARCADE-phases-1-3-2026-12-22.md) · [Generation and release checks](tests/arcade/RELEASE.md) · [Arcade privacy](privacy/arcade/index.html)

Review 23 December–5 January after the last day closes. Compare visibility, opens, first moves, completions, repeat starts and app clicks by source and device. Keep historical starts comparable and flag missing coverage. Extend sparse samples before deciding on Canfield, Forty Thieves, Sevens, Mexican Train Dominoes, Durak, Scopa, Hex, Bulls and Cows or Royal Game of Ur.

## Decisions still open

| Sydney review | Question | What to do |
| --- | --- | --- |
| 27 December 2026 at 10 am | Are players reaching the first move and returning for another round? | Exclude the partial 27th. Check 2048 and Klondike first moves, Snacky Worm replay, Golf wins, Minesweeper progress and Spider phone play. Check class links for Snack Typer and Fact Sprint. Fix broken starts, input or saves first. |
| 4 January 2027 at 10 am | Did the earlier December releases improve play? | Compare 14–27 December against 29 November–12 December. Separate classroom, campaign and seasonal traffic where possible. Check organic search separately. Report sample sizes and any missing segments. |
| Same January review | Are the 16 December additions worth expanding? | Use 17–30 December for a full post-release window. Compare Klondike first moves, daily completions and onward clicks. Compare weekly and classic keeper starts, retries and finishes separately. Extend sparse samples. |

Run `node scripts/read-site-events.mjs --from 2026-12-14 --to 2026-12-27` for each date range, then repeat with `--stores`. Use Search Console for queries and Cloudflare for delivery. Report the source time zone. Aggregate events cannot establish next-day retention. A keeper attempt starts on the first in-time dive. Retries are additional attempts in the same mode during that page visit. Weekly and classic rounds have different lengths.

## One look for every game

Accepted 23 December after comparing [My Game Closet](https://mygamecloset.com/) with ours. Match how good it feels, never its code, art or names. [Solitaire](play/solitaire/index.html) is the reference.

**The standard.** Slim title bar with Share, How to play, Table settings and Restart. One control row: plain scores, one button naming the current mode, then Undo, Hint and New game. A board that fills the screen height. Pieces that glide, never blocking input and off for reduced motion. The shared parts are `play/table-bar.js`, `play/table-bar.css`, `play/card-motion.js`, `play/card-faces.js` and `play/big-table.css`. Hearts and Spades add `play/trick-table.js`; Thirteen and Big Two add `play/climb-table.js`.

| Step | Games | Work | Status |
| --- | --- | --- | --- |
| 1 | FreeCell, Solitaire | Everything in the standard | Done |
| 2 | Spider, TriPeaks, Golf | Larger board, full faces and movement added to the bar, row and card backs | Done |
| 3 | Hearts, Spades | Larger table and hands, full faces, card backs, dealing and trick movement added to the bar and row | Done |
| 4 | Pyramid, Thirteen, Big Two, Rummy 500 | Full standard, plus online Thirteen tables and the shared settings | Done |
| 5 | Board and dice, then puzzle and word games on the main layout | Bar and one control row. Table choices only where there is a table | Next |
| 6 | Brain Games pages | Add the same bar to their shared shells once, then rebuild. Agree timing with Codex, who is adding games there | After 5 |
| 7 | Action and soccer games | Title bar only. Keep their pause, full-screen and touch controls | Last |

45 main-layout pages still have the old header. Ship one step at a time with the scoped checks. Hold a step if first moves or finishes fall for the games already changed, and avoid changing 2048 or Klondike's opening again before the 27 December review.

**Worth adopting from the review**

| Idea | Decision |
| --- | --- |
| One settings panel that follows the player | Done with step 4. Faster animations, four-colour suits and large numbers apply to all eleven card games. |
| Illustrated court cards | Yes. Codex batch 3 in the [art brief](CODEX-ASSET-BRIEF-2026-10-17.md). |
| Help me pick, and player counts on game tiles | Yes, small hub change, ready to start. |
| Friends online in most games | Choose one at a time. Hearts or Spades first, only if Thirteen rooms are used at the January read. |
| Take-turns-anytime games, badges, more languages | Not now. Large builds without evidence of demand here. |
| A start screen before each game | No. Our games open ready to play. |
| Matching their 237 games | No. Quality and daily challenges come first. |

Keep what they do not show: daily challenges, a proven winnable Solitaire deal in Draw 1 and Draw 3, and hints.

## Priorities after measurement

1. **Protect first moves.** If starts grow and first moves lag, reproduce the opening on a 320 px phone and check controls and resume prompts. If finishes grow and replay lags, check the result screen before investing in new art.
2. **Polish only where evidence points.** Test a personal move target in Klondike, an optional unscored missed-word practice round in SnackWords or a recovery hint in Water Sort. Pick one at a time. Preserve daily credit and existing saves. Keep English classroom games stable while measuring repeat use.
3. **Keep suggestions optional.** Analyse 2048 and Thirteen separately from Connect 4 and Table Tennis. Count eligible offers, visible offers, dismissals, hides, replay and taps separately from permanent badges. Extend below 100 visible offers per version. Stop any suggestion that interferes with class or gameplay. Preserve exclusions, opt-outs, cooldowns and footer support. Leave the follow-up support experiment off. Verify installs, unlocks and donations independently.
4. **Measure each addition.** Complete the [scorecard](play/NEW-GAME-SCORECARD.md), check existing search visibility and compare each new game against a similarly placed title. Prioritize broken starts, lost saves and replay issues over further expansion.

## Release checks

Use the [art brief](CODEX-ASSET-BRIEF-2026-10-17.md) for new artwork. Keep the app engines and website consumers compatible. Test a complete round, keyboard and phone controls, replay, resume, daily dates and classroom exclusions where applicable. Keep screenshots aligned with reviewed Linux CI output. Recheck Sudoku grades and uniqueness when changing the puzzle bank.
