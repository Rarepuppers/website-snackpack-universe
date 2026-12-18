# Peg Pop Pinball · phase 2 content build

Unlisted lab (`noindex`, no hub or sitemap entry). The same files ship inside the iOS and Android app (`apps/peg-pop-pinball/` in the monorepo bundles a pinned commit of this folder). The plan and the Codex art handover live in the monorepo at `apps/peg-pop-pinball/docs/`.

- Play: `/play/labs/peg-pop-pinball/`. Add `?all` to open every stage, `?stage=hh-12` (or `practice`, `daily`) to jump in, `?fps` for a frame counter, `?q=low` to turn off shadows.
- On the web everything is open. In the app, `window.PegPopHost` carries the save, Full Game ownership, haptics, the privacy link, purchases and clip sharing.
- Models, textures and sounds are code-built placeholders. Codex art drops into `assets/` and is listed in `assets/manifest.json`; anything missing falls back to the placeholder, so art can land one piece at a time.

## Content

| World | Stages | Host and power | Gimmicks | Boss |
|---|---|---|---|---|
| Bakery Hills (free) | bh-01…12 | Mabel Crumb · Crumb Split | bumpers, bar pegs, lids, wheels | Clockwork Oven |
| Honey Harbour | hh-01…12 | Captain Comb · Honey Magnet | honey patches (slow), swinging bell | Tide Bell |
| Chilli Ridge | cr-01…12 | Pepper Pete · Cast-Iron Ball | pepper tunnels (warp), toaster vents (launch) | Rat King's Cart |
| Crumb Cellar (after all 3 bosses) | cc-01…06 | world host | everything at once | The Stale Baron |

- Hosts (pick in Hosts & balls): Mabel, Comb and Pete come with their worlds; Farmer Dot (Hay Bale) at 24★, Night Owl Nora (Lantern Guide) at 54★, Yolanda Frost (Snowburst) at 84★.
- Balls: Marble, Gumball (12★), Acorn (36★), Jawbreaker (66★), Golden Marble (3★ on every stage). Each changes bounce, weight, flip strength or lid breaking.
- Modes: Daily Board (a remixed board per local day, best score and streak), Endless Rush (Full Game; +3 balls per cleared board, score carries), Practice (endless balls).
- Settings: sound, music, haptics, Assist (longer aim line, still baskets), graphics.
- The finale (last gold peg in slow motion, then the Snack Rush) is recorded with MediaRecorder and can be saved or shared from the result card.

## Files

| File | Role |
|---|---|
| `engine.js` | Pure, deterministic 2D physics at 480 Hz: pegs, flippers, movers (bell, cart), honey, tunnels, vents, powers. |
| `rules.js` | Scoring, balls, flips, nudges, multiplier, free balls, Snack Rush, stars, hosts and powers. |
| `stages.js` | 42 stages from seeded layout helpers, calibrated star targets, Daily and Endless boards. |
| `render3d.js` | Three.js r170 diorama: per-world theme, placeholder props, gimmick visuals, Codex GLB swaps. |
| `art.js` | Loads `assets/manifest.json` (or the app's embedded bundle) and GLBs through the vendored GLTFLoader. |
| `audio.js` | Synth placeholders with a per-cue sample hook and world music loops. |
| `app.js` | Input, loop, HUD, menus, modes, save (`pp_save_v1`), native bridge, clips. |
| `dev/sim.mjs` | Bots: `--seeds N`, `--bot random`, `--world`, `--ball`, `--host`, `--same`, `--audit`, `--calibrate`, `--soak N`. |
| `dev/shots.mjs` | Plays sample stages (or `--all`, `--stage=a,b`) in Chromium and screenshots menus and play. |

## Balance read (18 Dec)

- Careful bot, 12 seeds a stage: 83–100% wins on every stage, bosses and the cellar leave about 2 balls. Random bot, 8 seeds: 0–63%. Humans sit between.
- Star targets are 0.95 × the careful bot's median winning score (`--calibrate`). Re-run it after any layout change and paste the JSON into `TARGETS` in `stages.js`.
- Soak: 10,320 random/careful games across every stage, ball and host, 0 failures (no escapes, timeouts or soft-locks; longest shot 35 s).
- Fixed on the way: a ball resting on a flipper pivot (bh-09) and a ball wedged between rider pegs on the Rat King's cart (the rescue now pops lit pegs first).
