# Bubble Pop web scorecard

22 December 2026 · [Play Bubble Pop](/play/brain-games/bubble-shooter/)

- Ship the existing Vol 3 game under its app name. No independent search volume was measured. The reason to add this familiar format is continuity with the offline library. No competitor files or branding are used.
- Reuse the app engine under `components/games/bubble-shooter`. Run `node tests/arcade/ports.cjs` after refreshing it. Aiming uses field-relative coordinates and keyboard controls. Shapes distinguish colours. Tests check touch, saved shots, a loss and a three-bubble clear.
- App geometry, wall rebounds and tile art with browser-rendered bubbles. Use the existing app icon for the grid. No separate social illustration was commissioned for this collection release.
- The shared web shell keeps saves on the device. Play is free with no ads or sign-in. The port follows the existing game modes without a new daily schedule.
- Compare visible tiles, opens, first moves, completions and repeat starts across two full weeks. Keep both catalog placements separate when comparing open rates.
