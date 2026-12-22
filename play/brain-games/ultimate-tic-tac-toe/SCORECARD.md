# Ultimate Tic-Tac-Toe · release scorecard

22 December 2026 · Brain Games Vol 3

- Send your rival to the next small board. The browser and app use the same original implementation and title. This familiar format is an offline option without ads or sign-in. No independent search volume was measured.
- Use the shared table rules in `shared-game-logic/brain-table/expansion/ultimate-tic-tac-toe.ts` from the app repository. Regenerate both editions when the rules change. The game needs no server or scheduled daily deal.
- The shelf uses the actual game board rendered with shared assets. No separate social illustration was commissioned.
- Keep legal moves reachable by keyboard and touch. Check phone widths, saved state and replay in `tests/arcade/expansion.cjs`. Compare views, starts, finishes and repeat starts for two full weeks before changing placement.

## Rules

Win three small boards in a line. Each move sends the next player to the board matching the square just chosen. If that board is won or drawn, play in any open board. Bright squares show legal moves. A drawn board belongs to neither player.
