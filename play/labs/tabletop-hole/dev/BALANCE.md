# Speed and power-up balance

Made by `dev/balance.cjs`, so don't edit this file by hand. A test fails if it stops matching the game.

## How to change a value

1. Edit `BALANCE` near the top of `engine.js`.
2. Run `node dev/balance.cjs --write` to update these tables.
3. Run `node --test dev/*.cjs`. It checks that all 36 tables are still winnable and not too easy.

Speeds are in table units a second at full tilt or full drag. A regular table is 12 units long. Android and iPhone share one set of values, so changing one changes both.

## Starting hole: top speed

| Map | Android | iPhone and iPad | Time to cross, end to end |
| --- | --- | --- | --- |
| Regular table (12 long) | 2.38 | 2.38 | 5.1 s |
| Large map (22 long) | 3.14 | 3.14 | 7.0 s |
| World finale and Eat It All (38 long) | 5.43 | 5.43 | 7.0 s |

The large-map and finale rows use a starting-size hole. In play, the hole has usually grown by then.

## Top speed as the hole grows

| Size-ups | Hole width | Regular table | Large map | World finale and Eat It All | Regular table with Chilli |
| --- | --- | --- | --- | --- | --- |
| 0 | 0.50 | 2.38 | 3.14 | 5.43 | 3.80 |
| 1 | 0.60 | 2.45 | 3.14 | 5.43 | 3.92 |
| 2 | 0.72 | 2.54 | 3.14 | 5.43 | 4.06 |
| 3 | 0.86 | 2.65 | 3.14 | 5.43 | 4.24 |
| 4 | 1.04 | 2.78 | 3.14 | 5.43 | 4.44 |
| 5 | 1.24 | 2.93 | 3.14 | 5.43 | 4.69 |
| 6 | 1.49 | 3.12 | 3.14 | 5.43 | 4.99 |
| 7 | 1.79 | 3.34 | 3.34 | 5.43 | 5.35 |
| 8 | 2.15 | 3.61 | 3.61 | 5.43 | 5.78 |
| 9 | 2.58 | 3.93 | 3.93 | 5.43 | 6.30 |
| 10 | 3.10 | 4.32 | 4.32 | 5.43 | 6.92 |
| 11 | 3.72 | 4.79 | 4.79 | 5.43 | 7.66 |
| 12 | 4.46 | 5.34 | 5.34 | 5.43 | 8.55 |
| 13 | 5.35 | 6.01 | 6.01 | 6.01 | 9.62 |
| 14 | 6.42 | 6.81 | 6.81 | 6.81 | 10.90 |

- **Own speed** = `speed` (2) + `speedPerR` (1.5) × hole radius. There's no acceleration.
- **Big-map boost:** crossing any map takes at most `crossTime` (7 s). It builds up over `crossEase` (1.1 s) after a zoom-out, and ends once the hole's own speed is higher.
- **Each size-up** makes the hole `tierGrow` (1.2×) wider.

## Power-ups

| Power-up | What it does | Amount | Lasts | Tables with one | Change it with |
| --- | --- | --- | --- | --- | --- |
| Chilli | Hole moves faster | 1.6× speed | 5 s | Chilli Ridge 10 | `chilliSpeed`, `chilliTime` |
| Whisk | Pulls food from further away | 2× pull distance | 6 s | Bakery Hills 4, Honey Harbour 1, Chilli Ridge 2 | `whiskReach`, `powerTime` |
| Shrink Syrup | Swallows food that's too big | Up to 1.35× the usual size | 6 s | Honey Harbour 3, Chilli Ridge 2 | `syrupFit`, `powerTime` |
| Snack Frenzy | Pulls food harder and from further away | 1.35× pull | 4 s, plus 0.25 s a bite, up to 6 s | All | `frenzyPull`, `frenzyTime`, `frenzyExtend`, `frenzyMax` |

- Only one of Chilli, Whisk and Shrink Syrup works at a time. Eating another replaces it.
- Chilli multiplies the big-map boost too.
- Frenzy starts after 6 good-sized bites in 2.5 s, or when the Golden Croissant is eaten. Change it with `frenzyCount` and `frenzyWindow`.

## Slowdowns and knocks

| Hazard | What it does | Amount | Lasts | Change it with |
| --- | --- | --- | --- | --- |
| Honey | Hole moves slower | 0.52× speed | While in it, until the hole is big enough to clear it | `honeySpeed` |
| Toy crab | Hole moves slower | 0.65× speed | 1 s a bump | `crabSpeed`, `crabTime` |
| Toy truck | Knocks the hole back | 0.46 units | Instant | `truckBump` |

## Steering

These are the same on Android and iPhone. Tilt is in `tilt.js` (its curve is in `app.js`), and touch is in `app.js`.

| Setting | Tilt | Touch |
| --- | --- | --- |
| Full speed at | About 19° (`range`) | 48 px drag (`R`) |
| Dead zone | 12% | 8% |
| Response curve | 1.2 | 1.1 |
| Smoothing | 28% every 33 ms (`response`) | None |

## Tables that zoom out

The boost applies to places at least 17 units long, until the hole outgrows it.

| Table | Places, width × length |
| --- | --- |
| The Wedding Bake | 6 × 6 → 9 × 14 |
| The Big Bake | 6 × 8 → 9 × 14 |
| Bakery Hills in Miniature | 8 × 12 → 16 × 22 → 26 × 38 |
| Pier Sweep | 6 × 8 → 13.4 × 22 |
| Last Van at the Lighthouse | 6 × 8 → 13.4 × 22 → 26 × 38 |
| Last Cart Out | 6 × 8 → 16 × 22 |
| The Ridge Monster Run | 6 × 8 → 16 × 22 → 26 × 38 |
| Eat It All | 6 × 6 → 9 × 14 → 16 × 22 → 26 × 38 |
