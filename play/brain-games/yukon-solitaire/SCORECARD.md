# Yukon Solitaire · release scorecard

22 December 2026 · Brain Games Vol 1

- Move loose stacks and uncover every card. The browser and app use the same original implementation and title. This familiar format is an offline option without ads or sign-in. No independent search volume was measured.
- Use the shared table rules in `shared-game-logic/brain-table/expansion/yukon-solitaire.ts` from the app repository. Regenerate both editions when the rules change. The game needs no server or scheduled daily deal.
- The shelf uses the actual game board rendered with shared assets. No separate social illustration was commissioned.
- Keep legal moves reachable by keyboard and touch. Check phone widths, saved state and replay in `tests/arcade/expansion.cjs`. Compare views, starts, finishes and repeat starts for two full weeks before changing placement.

## Rules

Select any face-up card. All cards below it travel with it, even when unordered. Tap a highlighted column to build down by alternating colour. Only kings fill empty columns. Move exposed aces to their suits and build up to kings. Tap a selected card again to send it to its suit. Hint picks out a useful move. Undo lets you try another line. Random deals can get stuck.
