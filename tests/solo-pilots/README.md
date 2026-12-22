# Private solo puzzles

Open index.html locally. The previews stay under tests, outside the public arcade.
Each volume has thirteen private solo routes in development or when exported locally with
EXPO_PUBLIC_TABLE_PILOTS=1. The public lineup and store listings stay unchanged.

| Volume | Route | Boards |
| --- | --- | --- |
| 1 | /game/cross-sums | 24 unique dice selections |
| 2 | /game/mirror-maze | 24 reflected beams |
| 3 | /game/last-bite | 24 winning positions against the computer |
| 1 | /game/magic-square | 24 magic squares |
| 2 | /game/domino-hunt | 24 domino tilings |
| 3 | /game/lily-leap | 24 pond crossings |
| 1 | /game/coin-lines | 24 unique coin layouts |
| 2 | /game/paint-trail | 24 sliding paint paths |
| 3 | /game/pawn-rescue | 24 pawn captures |
| 1 | /game/gem-turn | 24 gem rotations |
| 2 | /game/seven-drop | 24 gravity puzzles |
| 3 | /game/crown-relay | 24 chess relays |
| 1 | /game/skyline | 24 unique skyline puzzles |
| 2 | /game/sum-trail | 24 unique dice paths |
| 3 | /game/rook-posts | 24 rook coverage puzzles |
| 1 | /game/treasure-map | 24 unique flag layouts |
| 2 | /game/river-run | 24 alternating river paths |
| 3 | /game/knight-swap | 24 one-vacancy knight exchanges |
| 1 | /game/crossout | 24 sightline matching puzzles |
| 2 | /game/dice-latin | 24 unique Latin squares |
| 3 | /game/crate-tilt | 24 tilt puzzles with shortest routes |
| 1 | /game/gem-shift | 24 reversible row and column scrambles |
| 2 | /game/pipe-garden | 24 rotating pipe networks |
| 3 | /game/capture-chess | 24 mixed-piece capture puzzles |
| 1 | /game/disc-sweep | 24 Reversi puzzles with minimum placement budgets |
| 2 | /game/dice-tens | 24 trays of adjacent dice that sum to ten per chain |
| 3 | /game/kings-escape | 24 king routes past knights and walls |
| 1 | /game/ice-glide | 24 ice mazes with shortest routes |
| 2 | /game/pearl-pairs | 24 reverse-built matching trays |
| 3 | /game/knight-watch | 24 minimum-knight coverage puzzles |
| 1 | /game/color-flood | 24 connected regions with a verified move budget |
| 2 | /game/dice-jump | 24 exact-distance routes to the crown |
| 3 | /game/rook-sweep | 24 captures-only rook puzzles |
| 1 | /game/marble-sweep | 24 gravity puzzles using three coloured stones |
| 2 | /game/number-trail | 24 full-grid paths with numbered checkpoints |
| 3 | /game/queens-garden | 24 unique queen placements with trees |
| 1 | /game/peg-solitaire | 24 reverse-built marble layouts |
| 2 | /game/lantern-flip | 24 lantern grids |
| 3 | /game/knights-tour | 24 knight paths, including full 5×5, 6×6 and 7×7 tours |

Ice Glide finds a shortest route from the current square. Pearl Pairs searches
for a complete continuation within a fixed search budget. Knight Watch checks
whether the remaining knights can cover every unguarded crown.

Each board saves independently. A hint follows one known solution in Peg Solitaire, Knight’s Tour, Marble Sweep, Number Trail, Color Flood, Dice Jump and Rook Sweep. Undo can bring a player back to that route. Lantern Flip hints
account for any combination of previous flips. Other valid solutions also win.
Queen’s Garden accepts queens in any order. Each board has one solution.
The game builder emits a shared SoloBoard and soloEngine in each app. The
individual routes supply only the pack, game key and bundled pieces.

## Development

The source lives in shared-game-logic/brain-table/solo in the parent repository.
Run the following from this directory with the website nested beside apps.
Omit --check to regenerate the shared catalog or the game files after editing.
Keep the seed and board order stable for existing saves. Version the storage
keys if replacing a pack. The builder uses Tile Slide adjacency, chess offsets,
and the delivered marble, bulb, pawn, tree, queen and knight artwork from the three app bundles.

```sh
node ../../../scripts/sync-brain-tables.cjs --check
node ../../../shared-game-logic/brain-table/solo/build.cjs --check
node check.cjs
SOLO_GAMES=cross-sums,mirror-maze,last-bite node browser.cjs
node browser.cjs
node browser.cjs /path/to/volume1-export /path/to/volume2-export /path/to/volume3-export
node ../table-art/verify.cjs
```

The browser suite exercises every board through rendered controls at 390 pixels,
then checks touch, hints, undo, replay, navigation and layout on smaller screens.
The Expo runs use offline web exports and synthetic onboarding data.

Crossout and River Run search for a continuation within a limited number of states.
Undo can recover a previous position when no continuation is found. Dice Latin and
Treasure Map have unique solutions. Treasure Map hints identify misplaced flags
before suggesting a new flag. Crate Tilt and Knight Swap search breadth first
for a shortest route from the current position.

Cross Sums counts valid selections before accepting a board. Mirror Maze
searches the reachable mirror orientations for a shortest solution. Last Bite
starts from a winning position. The computer plays a winning reply when
available and otherwise takes the first safe block in reading order. The
test suite checks these outcomes with an independent row-length model.
