# Shut the Box · release scorecard

22 December 2026 · Brain Games Vol 2

- Roll dice and close every numbered tile. The browser and app use the same original implementation and title. This familiar format is an offline option without ads or sign-in. No independent search volume was measured.
- Use the shared table rules in `shared-game-logic/brain-table/expansion/shut-the-box.ts` from the app repository. Regenerate both editions when the rules change. The game needs no server or scheduled daily deal.
- The shelf uses the actual game board rendered with shared assets. No separate social illustration was commissioned.
- Keep legal moves reachable by keyboard and touch. Check phone widths, saved state and replay in `tests/arcade/expansion.cjs`. Compare views, starts, finishes and repeat starts for two full weeks before changing placement.

## Rules

Roll two dice. Close one or more open tiles whose numbers add to the roll. When the open tiles total six or less, you can choose one die. A blocked roll ends the game. Score as little as possible, or close all nine tiles for a perfect zero.
