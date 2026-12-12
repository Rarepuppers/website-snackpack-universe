# Who’s Hiding? G1 review

Open the [unlisted review](https://www.snackpackuniverse.com/play/labs/whos-hiding/mockups/)
on the website. To review a local checkout, run
`python3 -m http.server 8080 --bind 127.0.0.1` from the website root, then
open `http://127.0.0.1:8080/play/labs/whos-hiding/mockups/`.
Open `?screen=kit` for the palette, audio and shortcuts to result and store
states. The playable HUD imports the existing prototype’s renderer,
crowd, picker and rules. It uses Bakery Hills scenery throughout, including the
sample Daily Hunt shown as Honey Harbour. Progress and entitlement reset on page
reload. Store, purchase and Restore Purchases flows are simulations.

## Design and assets

- Cream paper, dark spruce for primary actions, honey for the Daily Hunt and
  aubergine for locks and contrast. Fraunces for titles, DM Sans for controls,
  44 CSS px minimum touch controls, and labelled status with icons or shape.
- The four place-card WebPs are illustration concepts made using built-in
  ImageGen. Original PNGs and prompts are in the
  monorepo’s `apps/whos-hiding/_incoming/archive/m0-concepts-2026-12-11/`.
- The Sticker Book references existing Snack Haul customer portraits at
  website commit `3df47106`.
- The 17-second Harvest Fair theme and the find cue are original synth sketches.
  Run `python3 assets/synth-preview.py /path/to/existing/output` for WAV masters.
  Ogg Opus and AAC copies are included in the preview.
