# Peg Pop Pinball · cabinet review

Listed on the Arcade and linked from the mobile app page. The same files ship inside the iOS and Android app (`apps/peg-pop-pinball/` in the monorepo bundles a pinned commit of this folder). The plan and the Codex art handover live in the monorepo at `apps/peg-pop-pinball/docs/`.

- Play: `/play/labs/peg-pop-pinball/`. Add `?all` to open every stage, `?stage=hh-12` (or `practice`, `daily`) to jump in, `?fps` for a frame counter, `?q=low` to turn off shadows.
- The lab includes Full Game. Normal progression still applies unless you use the all-stages preview. In the app, `window.PegPopHost` carries the save, Full Game ownership, haptics, the privacy link, purchases and clip sharing.
- Models, textures, portraits and audio live in `assets/` and are registered in `assets/manifest.json`. The board can fall back to procedural pieces while loading.

## Content

| World | Stages | Host and power | Gimmicks | Boss |
|---|---|---|---|---|
| Bakery Hills (free) | bh-01…12 | Mabel Crumb · Crumb Split | bumpers, bar pegs, lids, wheels | Clockwork Oven |
| Honey Harbour | hh-01…12 | Captain Comb · Honey Magnet | honey patches (slow), swinging bell | Tide Bell |
| Chilli Ridge | cr-01…12 | Pepper Pete · Cast-Iron Ball | pepper tunnels (warp), toaster vents (launch) | Rat King's Cart |
| Crumb Cellar (after all 3 bosses) | cc-01…06 | world host | everything at once | The Stale Baron |

- Bix’s challenges open after First Batch. Twelve optional campaign replay stamps are split evenly across four worlds. Bakery has three free challenges. The other nine follow the same purchase and gameplay rules as their boards. A first clear makes a stage eligible. The objective and a win on a later play award the stamp.
- Hosts (pick in Hosts & balls): Mabel starts open. Earn a campaign star in the corresponding world to select Comb or Pete. Farmer Dot (Hay Bale) at 24★, Night Owl Nora (Lantern Guide) at 54★, Yolanda Frost (Snowburst) at 84★.
- Balls: Marble, Gumball (12★), Acorn (36★), Jawbreaker (66★), Golden Marble (3★ on every stage). Each changes bounce, weight, flip strength or lid breaking.
- Modes: Daily Board (a remixed board per local day, best score and streak), Endless Rush (Full Game; +3 balls per cleared board, score carries), Practice (endless balls and a mirror switch in Pause).
- Settings: sound, music, haptics, Assist (longer aim line, still baskets), graphics and character tips.
- The finale (last gold peg in slow motion, then the Snack Rush) is recorded with MediaRecorder and can be saved or shared from the result card.

## Challenge checks

Run `node dev/access.mjs` for access and stamp boundaries, then `node dev/sim.mjs --cards --seeds 32` for eligible replays on the twelve boards. The simulation counts qualifying wins. It does not write a save. With PLAYWRIGHT_HOME set to a website checkout containing Playwright, run `node dev/cabinet.mjs <out>` for the three layout sizes, delayed startup, simulated ownership, navigation and saved stamp cases. No store connection is needed.

Run `node dev/sim.mjs --challenge-audit` for the nine post-Bakery cards. Each board gets the six hosts × five balls with Assist off and on, plus twenty random runs. The audit compares live counters to engine events, checks that only qualifying wins stamp a previously cleared board, and rejects duplicates after a save round trip. This is a rules test. The bot does not use the visual aiming guide.

## Files

| File | Role |
|---|---|
| `engine.js` | Pure, deterministic 2D physics at 480 Hz: pegs, flippers, movers (bell, cart), honey, tunnels, vents, powers. |
| `rules.js` | Scoring, balls, flips, nudges, multiplier, free balls, Snack Rush, stars, hosts and powers. |
| `stages.js` | 42 campaign stages, four Encore boards, calibrated star targets, Daily and Endless boards. |
| `encore.js` | Route illustrations and independent local Encore records. |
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

## 1.1 development

The original tables keep their geometry. `murals.js` draws a screen-printed insert once on entry to the later half of each world. `render3d.js` handles counter lighting and the host reaction. `audio.js` synthesizes the pickups, rescue and endings on the effects bus.

`honours.js` ranks physical shot contacts and derives cabinet finishes from the twelve existing challenge stamps. Only the optional `kit.finish` selection persists. No extra points, stamp types or paid gates.

From this directory run `node dev/honours.mjs` for ball identity and save checks and `node dev/encore.mjs <output-directory>` for Chromium screenshots, reward flows and isolated Web Audio checks. Set PLAYWRIGHT_HOME to the website checkout containing Playwright if needed. The browser fixture seeds progress and injects result events to exercise presentation. Use `node dev/sim.mjs --cards --seeds 3` for actual simulated challenge play.

## 1.2 development · Encore

Beat each world’s boss to reveal a replay ticket at the top of its stage list. Oven Return is free. Harbour Chimes, Pepper Express and Cellar Matinee also require Full Game and the original world access. Each board tracks a local high score and a permanent clear separately from campaign stars and stamps. Earlier boss wins qualify immediately.

From this folder run `node dev/sim.mjs --encore-audit` for all equipment combinations, `node dev/encore-routes.mjs` for unpowered routes, `node dev/sim.mjs --encores --seeds 3` for a quick balance sample and `node dev/encore-ui.mjs <out>` for unlock, return, score and illustration checks. The existing `dev/encore.mjs` covers 1.1 cabinet finishes. The layout audit includes campaign and Encore by default.
