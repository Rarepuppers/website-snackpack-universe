# Farkle · release scorecard

22 December 2026 · Brain Games Vol 2

- Keep scoring dice or bank before a bust. The browser and app use the same original implementation and title. This familiar format is an offline option without ads or sign-in. No independent search volume was measured.
- Use the shared table rules in `shared-game-logic/brain-table/expansion/farkle.ts` from the app repository. Regenerate both editions when the rules change. The game needs no server or scheduled daily deal.
- The shelf uses the actual game board rendered with shared assets. No separate social illustration was commissioned.
- Keep legal moves reachable by keyboard and touch. Check phone widths, saved state and replay in `tests/arcade/expansion.cjs`. Compare views, starts, finishes and repeat starts for two full weeks before changing placement.

## Rules

Race to 10,000. Select scoring dice and bank or roll the rest. Each roll scores separately. Ones score 100 and fives 50. Triples score 100 times the face, except three ones score 1,000. Four, five and six of a kind earn 1,000, 2,000 and 3,000. A straight or three pairs earns 1,500, two triples earn 2,500. Keep all six to roll six again. A roll with no score loses this turn. Your rival has one last turn to catch up. Ties start another round.
