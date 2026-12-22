# Arcade and classroom plan · 22 December 2026 · historical record

Archived 22 December 2026. See the [current plan](../../ARCADE-AND-TELEMETRY-PLAN-2026-11-21.md) for open work and release status.

## Approved discovery and game rollout

The [main grid](../../play/index.html) lists 117 games, including all 63 from the [Brain Games collection](../../play/brain-games/arcade/index.html). [Previous plan](ARCADE-before-unification-2026-12-22.md).

1. **Unified discovery implemented, 22 December 2026.** Generate the shared cards with `node scripts/build-brain-arcade.cjs`, then regenerate the arcade schema and game counts. Run `node tests/arcade/unified.cjs` for destinations, search, return navigation and saved lists. See [measurement coverage](../../tests/arcade/RELEASE.md). Review two full weeks before changing placements.
2. **Five existing games ported, 22 December 2026.** Added Ludo and Speed from Vol 2, then Euchre from Vol 1, then Battleships and Bubble Pop (`bubble-shooter`) from Vol 3. Keep Koi-Koi private pending its Android checks. Do not count the hidden playtest.
3. **Both batches implemented, 22 December 2026.** Vol 1 adds Yukon Solitaire and Cribbage. Vol 2 adds Shut the Box and Farkle. Vol 3 adds Ultimate Tic-Tac-Toe and Chinese Checkers. App store releases are separate.
4. **Review before adding more.** After two full weeks per release, compare visibility, opens, first moves, completions, repeat starts and app clicks by traffic source and device. Extend sparse samples. Hold Canfield, Forty Thieves, Sevens, Mexican Train Dominoes, Durak, Scopa, Hex, Bulls and Cows and Royal Game of Ur for that review.

Extend the weekly dashboard with separate collection and combined results. Preserve historical start definitions, exclude duplicate events, and test opt-out. Check category and search results, favorites, Continue, Back and replay from both entry points. Verify direct links and count each playable game once.

Keep the [release checks](../../tests/arcade/RELEASE.md) with the generated games. The combined checks covered all 52 routes, completion and repeat counts, opt-out, search, return navigation, FreeCell saves, card controls and Quick 64. The [Arcade privacy page](../../privacy/arcade/index.html) covers both the catalogue counts and optional feedback. Compare feedback and round counts from the deployment date onward.
