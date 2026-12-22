# Chinese Checkers · release scorecard

22 December 2026 · Brain Games Vol 3

- Hop ten marbles across the star. The browser and app use the same original implementation and title. This familiar format is an offline option without ads or sign-in. No independent search volume was measured.
- Use the shared table rules in `shared-game-logic/brain-table/expansion/chinese-checkers.ts` from the app repository. Regenerate both editions when the rules change. The game needs no server or scheduled daily deal.
- The shelf uses the actual game board rendered with shared assets. No separate social illustration was commissioned.
- Keep legal moves reachable by keyboard and touch. Check phone widths, saved state and replay in `tests/arcade/expansion.cjs`. Compare views, starts, finishes and repeat starts for two full weeks before changing placement.

## Rules

Blue starts at the bottom and races to the top. Coral travels the other way. Choose a marble, then any lit landing. Take one adjacent step or hop over adjacent marbles into empty holes. Linked hops are shown as a single move. Nobody is captured. Fill the opposite triangle first.
