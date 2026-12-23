# Shared game art brief · 23 December 2026

Items 1–18 shipped. See the [web art delivery record](docs/archive/ARCADE-ART-2026-11-delivery.md). **Batch 3, the court cards, comes first.** Use batch 2 when a game is scheduled. Follow the [arcade plan](ARCADE-AND-TELEMETRY-PLAN-2026-11-21.md) for measurement.

## Ground rules

1. **Masters go to the canonical tree, never to a consumer copy.** Shared game art
   lives in `shared-assets/game-ui/` (monorepo) and reaches the apps and the website
   through `scripts/build-game-ui-derivatives.ps1`. Never edit
   `apps/*/assets/game-ui/` or `website-snackpack-universe/play/shared-assets/` by
   hand. Arcade tiles and social cards (`play/tiles/`, `play/social/`) are
   website-only and are delivered there directly.
2. **Never overwrite or downscale an existing master.** Add new files; if you
   replace one, keep the old one until the new one is wired and checked.
3. **House style:** the clay/soft-3D look of the existing tiles — rounded square,
   warm palette, soft light from the upper left, a single clear subject, **no text
   or numbers rendered as words**, no logos, no real brands. Reference tiles:
   `play/tiles/solitaire.png`, `golf-solitaire.png`, `mahjong.png`,
   `snakes-and-ladders.png`. Reference social card: `play/social/solitaire.png`.
4. **Exact names and dimensions.** Each item below gives both.
5. **Do not touch** `play/pinball/**`, `tools/pinball/**`, `play/last-bastion/**`,
   or any `social/`/`tiles/` file for those two games — other sessions own them.
6. Card games must be **recognisable by silhouette**: the brief says what the
   identifying shape is. Do not draw a generic card fan for every card game; that
   is the problem with the current Thirteen tile.

---

## Batch 3 — SnackPack court cards

Twelve illustrated jacks, queens and kings for every web card game, then the apps.
By default they show a plain crown or hat panel, and that stays the default. The optional
"SnackPack characters" setting shows cropped portraits (`scripts/build-card-friends.mjs`).
Your courts replace those crops, still under that setting and still off by default.

- **Files:** `shared-assets/game-ui/card-decks/courts/` as `J-S.png`, `Q-S.png`,
  `K-S.png`, then the same for `H`, `D` and `C`. 720×1080, opaque, square corners.
- **Picture:** one SnackPack character per card, head to waist, facing the viewer.
  Jack in a cap, queen in a tiara, king in a full crown. Use the twelve
  characters listed in `scripts/build-card-friends.mjs` and match their reviewed portraits.
- **Leave out** letters, numbers and suit symbols. The page draws the corners.
- **Suits:** one background colour each, so a suit reads at a glance. Spades slate
  blue, hearts coral, diamonds warm gold, clubs leaf green.
- **Small sizes:** the panel can be about 50 px wide. Use a large head, a thick
  outline and few details. Keep the face in the middle 80% of the width.
- **Order:** send the three spades first. Mark approves the style before the other nine.
- Original designs only. Do not copy My Game Closet's or any printed deck's courts.

## Batch 2 — shared masters the apps are missing (do when those games are scheduled)

Carried from the September plan; **none of it has landed**. Generate into
`shared-assets/game-ui/` (masters), never into an app. Match the pack you are adding
to: open two existing files from the same folder and match their size, alpha,
lighting and outline weight.

| # | Pack / files | Size | Why |
| --- | --- | --- | --- |
| G1 | `grid-logic-markers/png/op-plus.png`, `op-minus.png`, `op-times.png`, `op-divide.png`, `wall-block.png`, `rect-corner.png` (+ the same six in `pro-hand-painted/grid-logic-markers/png/`) | match pack (512×512, transparent) | KenKen operators, Akari wall, Shikaku corner — the only marker gaps for Vol 3's puzzles |
| G1b | **Text-free redraws** (keep the old files; add these beside them): `grid-logic-markers/png/island-blank.png`, `cage-corner-blank.png`, `clue-badge-blank.png`; every `word-game-tiles/png/` tile without its letter or number: `tile-correct-blank`, `tile-present-blank`, `tile-absent-blank`, `tile-empty-blank`, `keyboard-key-blank`, `keyboard-correct-blank`, `keyboard-present-blank`, `keyboard-absent-blank`, `clue-number-blank`, `trail-start-blank`, `trail-end-blank` (+ the same in `pro-hand-painted/`) | match pack, transparent | **Highest priority in batch 2.** The current island has a "3" painted in, the cage corner "8+", the clue badge "12", and every word tile an "A"/"Z"/"7", which breaks the no-rendered-text rule and makes them unusable under real clues and letters. This is why Vol 3's Hashi, KenKen, Killer Sudoku and Word Guess still have no art (found 2026-10-17 while wiring Vol 3). |
| G2 | new pack `board-grounds/png/`: `chess-classic.png`, `chess-walnut.png`, `chess-marble.png`, `go-grid-wood.png`, `go-grid-paper.png`, `backgammon-felt.png` | 2048×2048, opaque | chess/draughts/gomoku/backgammon have no board surface art |
| G3 | `mahjong-tiles/png/`: bam/crak/dot 7, 8, 9 (9 files) + `dragon-red.png`, `dragon-green.png`, `dragon-white.png` | match pack | completes the set. **Use the hardened Mahjong generator only.** |
| G4 | `card-decks/backs/`: 3 more **free-tier** backs | match pack | free tier has 3 backs against Pro's 5. The website now draws its own eight with `scripts/build-card-backs.mjs`; the apps still use the old lattice |
| G6 | `strategy-tokens/png/`: a second colourway for reversi, gomoku, morris, connect (2 each) | match pack | lets Vol 1 offer a piece choice |
| G7 | `sokoban/png/`: second crate/wall/floor/goal/player/crate-goal theme | match pack | single theme today |
| G8 | `battleships/png/`: `sunk.png` + 3 distinct hull silhouettes | match pack | no sunk state |

Lowest priority, drop if the batch runs long: a SnackPack-character chess set.

---

## Not for Codex (pipeline work, listed so nobody re-briefs it)

- WebP derivatives of the files the website fetches, and right-sizing sprites to
  their draw size (checker pieces, flappy bird and pipes, card backs, suits,
  tokens). Owned by the derivative pipeline.
- Vol 2's raw backdrop PNGs (`snacky-worm-*`, `brick-breaker-*`,
  `tile-slide-picnic`). They need to enter the pipeline, not be redrawn.
- The September ask to re-render the 1024² table themes at 4K is **deferred**, not
  dropped: nobody has checked whether they look soft at today's render sizes. Do
  that check (screenshot a table game on a 3× phone) before generating anything.

## Check before handing back

- Names and dimensions exactly as above; alpha where the pack is transparent.
- Zero rendered words.
- Each tile viewed at 52 px and 72 px next to its neighbours on `/play/` — it must
  read at that size.
- For batch 2: run `scripts/build-game-ui-derivatives.ps1` for the affected
  targets and `scripts/verify-game-ui-assets.ps1` (it now reports every failing
  target, not just the first).
