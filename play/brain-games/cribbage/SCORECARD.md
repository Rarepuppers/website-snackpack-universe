# Cribbage · release scorecard

22 December 2026 · Brain Games Vol 1

- Peg to 121 and count your crib. The browser and app use the same original implementation and title. This familiar format is an offline option without ads or sign-in. No independent search volume was measured.
- Use the shared table rules in `shared-game-logic/brain-table/expansion/cribbage.ts` from the app repository. Regenerate both editions when the rules change. The game needs no server or scheduled daily deal.
- The shelf uses the actual game board rendered with shared assets. No separate social illustration was commissioned.
- Keep legal moves reachable by keyboard and touch. Check phone widths, saved state and replay in `tests/arcade/expansion.cjs`. Compare views, starts, finishes and repeat starts for two full weeks before changing placement.

## Rules

Discard two cards to the dealer’s crib. A jack starter earns the dealer two points. Take turns playing up to 31. Face cards count ten and aces one. Say Go if blocked. Score two for 15 or 31, pairs for two, triples for six and four alike for twelve. Runs earn their length. Last card earns one unless it makes 31. Count each hand with the starter, then the crib. Score all fifteens, pairs and longest runs with duplicates. A four-card flush scores four, five with the starter. A crib flush needs five. A jack matching the starter suit earns one. First to 121 wins.
