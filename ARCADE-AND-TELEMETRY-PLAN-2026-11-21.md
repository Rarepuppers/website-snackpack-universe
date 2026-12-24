# Arcade and classroom plan · 24 December 2026

[Play](https://www.snackpackuniverse.com/play/) · [Daily](https://www.snackpackuniverse.com/play/daily/) · [December baseline](docs/archive/ARCADE-2026-12-14.md) · [November decisions](docs/archive/ARCADE-2026-11-delivery.md) · [Release notes](docs/RELEASE-NOTES.md)

The December baseline covered 54 games and 30 daily challenges. Keep free play, visible replay controls and optional app suggestions. The December art and gameplay audit is complete. The companion SnackPack repository keeps the 54 decisions in `reports/website-play-review.md`.

## Live catalog and next review

The [main grid](play/index.html) lists 185 games. Its [volume browser](play/brain-games/arcade/index.html) holds the shared games and ports. Count each destination once. Koi-Koi is public on the web. Its app version stays hidden until its own playtest passes.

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

The website part is finished: 52 games share the toolbar, settings, larger boards and movement. Card games also have a win celebration. [Full record](docs/archive/ARCADE-ONE-LOOK-2026-12-23.md) · [Release notes](docs/RELEASE-NOTES.md)

**The standard for new or changed games.** Slim title bar with Share, How to play, settings and Restart. One control row: plain scores, one button naming the current mode, then Undo, Hint and New game. A board that fills the screen height. Pieces that glide, never blocking input and off for reduced motion. Match how good [My Game Closet](https://mygamecloset.com/) feels, never its code, art or names. [Solitaire](play/solitaire/index.html) is the reference.

**Still open**

| When | Work |
| --- | --- |
| After the 27 December review | Give 2048 the shared toolbar, backgrounds, tip line and sound on by default. It is the only main-layout game on the old header |
| Once timing is agreed with Codex | Add the toolbar to the shared Brain Games shells, then rebuild those pages |
| 6 January | Compare first moves, finishes and tip counts before and after these changes. Hold further changes if first moves or finishes fell |
| When the court cards arrive | Swap them in under the optional SnackPack characters setting ([batch 3](CODEX-ASSET-BRIEF-2026-10-17.md)) |
| Only if Thirteen rooms are used at the January read | Friends online in Hearts or Spades |
| Only once tips are regular | Let Stripe confirm a tip to a signed-in profile so that player is never asked again. Needs a privacy page update |

**More games.** Finished 24 December. Play now has 185 games, after adding the traditional ones from their list. [Full record](docs/archive/MORE-GAMES-2026-12-24.md) · [What shipped](docs/RELEASE-NOTES.md) · [Scorecard](play/brain-games/MORE-GAMES-SCORECARD.md)

- **7 January:** read starts, finishes and repeat play for the new games. Report them apart from the 54 older games, because they all arrived on 24 December. Add no more games before this read.
- Keep the page but drop the tile of any new game that nobody starts. Fix a game people start but do not finish.
- Decide on Codex's six finished games: Briscola, 15 Puzzle, Fox and Geese, Word Ladder, Aces Up and Pig. They are on the unreleased local branch `codex/web-tables-four`.
- Not built: Carrom, Swoop, Double Solitaire, casino and betting games, party games that need a group, modern branded games and their own invented games.

## Priorities after measurement

1. **Protect first moves.** If starts grow and first moves lag, reproduce the opening on a 320 px phone and check controls and resume prompts. If finishes grow and replay lags, check the result screen before investing in new art.
2. **Polish only where evidence points.** Test a personal move target in Klondike, an optional unscored missed-word practice round in SnackWords or a recovery hint in Water Sort. Pick one at a time. Preserve daily credit and existing saves. Keep English classroom games stable while measuring repeat use.
3. **Keep suggestions optional.** Analyse 2048 and Thirteen separately from Connect 4 and Table Tennis. Count eligible offers, visible offers, dismissals, hides, replay and taps separately from permanent badges. Extend below 100 visible offers per version. Stop any suggestion that interferes with class or gameplay. Preserve exclusions, opt-outs, cooldowns and footer support. Leave the follow-up support experiment off. Verify installs, unlocks and donations independently.
4. **Measure each addition.** Complete the [scorecard](play/NEW-GAME-SCORECARD.md), check existing search visibility and compare each new game against a similarly placed title. Prioritize broken starts, lost saves and replay issues over further expansion.

## Release checks

Use the [art brief](CODEX-ASSET-BRIEF-2026-10-17.md) for new artwork. Keep the app engines and website consumers compatible. Test a complete round, keyboard and phone controls, replay, resume, daily dates and classroom exclusions where applicable. Keep screenshots aligned with reviewed Linux CI output. Recheck Sudoku grades and uniqueness when changing the puzzle bank.
