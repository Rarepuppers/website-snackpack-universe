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

**The standard.** Slim title bar with Share, How to play, Table settings and Restart. One control row: plain scores, one button naming the current mode, then Undo, Hint and New game. A board that fills the screen height. Pieces that glide, never blocking input and off for reduced motion. The shared parts are `play/table-bar.js`, `play/table-bar.css`, `play/card-motion.js`, `play/card-faces.js` and `play/big-table.css`. The optional characters are in `play/card-friends.css`. Hearts and Spades add `play/trick-table.js`; Thirteen and Big Two add `play/climb-table.js`.

| Step | Games | Work | Status |
| --- | --- | --- | --- |
| 1 | FreeCell, Solitaire | Everything in the standard | Done |
| 2 | Spider, TriPeaks, Golf | Larger board, full faces and movement added to the bar, row and card backs | Done |
| 3 | Hearts, Spades | Larger table and hands, full faces, card backs, dealing and trick movement added to the bar and row | Done |
| 4 | Pyramid, Thirteen, Big Two, Rummy 500 | Full standard, plus online Thirteen tables and the shared settings | Done |
| 5a | Chess, Checkers, Reversi, Connect 4, Backgammon, Snakes & Ladders, Dice Score | Same bar and control row, without table and card choices. Boards fit the screen and pieces glide (`play/big-board.css`, `play/board-motion.js`) | Done |
| 5b | Block Puzzle, Chess Puzzles, Crossword, Kakuro, Killer Sudoku, Mahjong, Memory Match, Minesweeper, Picross, SnackWords, Sokoban, Sudoku, Water Sort and Word Search | Same toolbar and one control row. Boards fill the first screen, with number pads and pieces beside them on wide screens. Restart brings back the same puzzle. Left out: 2048, which waits for the 27 December review | Done 23 December |
| 6 | Brain Games pages | Add the same bar to their shared shells once, then rebuild. Agree timing with Codex, who is adding games there | Next, once timing is agreed |
| 7 | Pinball, Asteroid Destroyer, Brick Breaker, Cascade, Flappy Snacky, Snacky Worm, Table Tennis, the eight soccer games, Flag Frenzy, Fact Sprint and Snack Typer | Same title bar, plain scores and one row of controls. Their pause, full-screen and touch controls are unchanged. Opening a panel holds the game | Done 23 December |

2048 is the only main-layout game still on the old header. Ship one step at a time with the scoped checks. Hold a step if first moves or finishes fall for the games already changed, and avoid changing 2048 or Klondike's opening again before the 27 December review.

**Thirteen follow-up — accepted 23 December**

Compared by playing [their Thirteen](https://mygamecloset.com/thirteen) at desktop and phone size. Ours already has more to play: online tables, eight lessons, eight challenges, a daily deal, a three-deal series and two rule sets. Theirs explains each moment better. Do this before step 5, because Thirteen is our strongest search game.

T1 to T6 and the name were built on 23 December.

| # | Change | Decision | Done when |
| --- | --- | --- | --- |
| T1 | Rename "Show legal move" to Hint and suggest a good play instead of the first legal match | Done | It suggests what the Sharp computer would play, including passing to save strong cards. That avoids breaking pairs, triples and fours. It does not weigh up breaking a run |
| T2 | Play button names the selection, such as "Play 3-card run". An invalid selection says why | Done | Every play type and the common mistakes have a label or reason |
| T3 | Say "Nothing beats this" and highlight Pass when there is no legal reply | Done | Shown without pressing Hint, solo and online. Never passes for the player. Lessons and challenges leave it out, because spotting it is part of the exercise |
| T4 | Announce chops and passes beside the player who made them | Done | Readable at Fast speed and by screen readers |
| T5 | Move the three-deal series into the options panel | Done | Chosen beside level and rules. Old saves still open |
| T6 | SnackPack characters, as a Table setting that is **off by default** in all eleven card games | Done | Twelve friends on the jacks, queens and kings. Foxy-Lox, Hop-Tart and Nutmeg replace the computer names. Pictures download only when it is on. Online players keep their own names |
| T7 | Two or three players against the computer | Hold | Changes the deal, the opening rule and computer balance. Reconsider if players ask |
| T8 | Best of 5, custom matches, start screen, music, novelty tables | Reject | The series covers matches. The rest adds choices before play without evidence of demand |
| T9 | Their pile in the corner, single-row phone hand | Reject | Our pile is central and our two rows show more of each card |

**The name.** Done. Tiến Lên is a visible second name, not the lead. Heading "Thirteen (13) · Tiến Lên", title bar "Thirteen · Tiến Lên", hub tile "Thirteen (Tiến Lên)". Keep the page title and address: the title already has the name, and changing it would spoil the search comparison. Keep the plain spelling "Tien Len" in the text, since that is what people type. Between 21 November and 20 December, searches naming Tien Len brought at least 14 of the page's 96 clicks. "13" and "thirteen" searches bring more views.

**Update, 23 December.** Card movement is on main for ten app games: Solitaire, FreeCell, Hearts, Spades, TriPeaks, Gin Rummy, Golf Solitaire, Rummy 500, Spider and Pyramid. App Thirteen has T1, T3 and named chops. Mark asked for this ahead of the order below. Nothing is in a store build. Four-colour suits, faster animations and a phone check remain. The website's card games also have a win celebration; matching it in the apps comes later.

**Brain Games apps.** Accept the feel, reject a straight copy. The website is HTML and the apps are React Native, so movement must be rebuilt. The apps already have the lit tables and card backs. Vol 2 Thirteen already has movement, lessons, challenges, speed and Suggest. From reading the code, not from playing on a phone:

| Order | Volume | Work |
| --- | --- | --- |
| 1 | All | One shared card movement part and one card settings group: four-colour suits, large numbers, faster animations. Vols 2 and 3 already store large numbers |
| 2 | Vol 1 | Dealing and card movement in Hearts, Spades, TriPeaks and Gin Rummy. Solitaire and FreeCell have some; bring them to the same feel |
| 3 | Vol 2 | Rummy 500 and Golf Solitaire. Add T1–T4 to Thirteen |
| 4 | Vol 3 | Pyramid, then Spider |

Reject for the apps: the website title bar, Share and the wide-screen layout. Start only after Release 1 is public and items 12–14 of the [accepted app plan](https://github.com/Rarepuppers/snackpack-universe/blob/main/reports/brain-games-polish-plan-2026-12-23.md) are done, and after the 6 January website read. Keep it out of the bug-fix release. Check saves, reduced motion and speed on an older phone, then ask Mark before any store submission.

**Worth adopting from the review**

| Idea | Decision |
| --- | --- |
| One settings panel that follows the player | Done with step 4. Faster animations, four-colour suits and large numbers apply to all eleven card games. |
| Illustrated court cards | Done with existing portraits, under the optional SnackPack characters setting. Purpose-drawn courts are Codex batch 3 in the [art brief](CODEX-ASSET-BRIEF-2026-10-17.md). |
| Help me pick, and player counts on game tiles | Done 23 December 2026. |
| Backgrounds in Tables, Themes and Plain colours, shared by every game | Done 23 December 2026, in our own art. 2048 joins after its 27 December review, with sound on by default. |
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
