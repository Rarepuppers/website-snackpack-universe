# Peg Pop Pinball · phase 0 prototype

Unlisted lab (`noindex`, no hub or sitemap entry). It exists to answer one question before any art is made: **is aim-then-flip fun enough that Mark wants another shot after 20 minutes on the Pixel?** The plan lives in the monorepo at `apps/peg-pop-pinball/docs/PLAN.md`.

- Play: `/play/labs/peg-pop-pinball/`. Add `?all` to unlock every stage, `?stage=bh-03` to jump in, `?fps` for a frame counter, and `?q=low` to turn off shadows.
- Six Bakery Hills stages: First Batch, Cookie Rings, Soda Pop (bumpers), Rolling Pin Run (bar pegs), Jar Lids (two-hit lids) and the Clockwork Oven boss (gold pegs inside an oven whose door opens on a beat).
- Models are code-built placeholders. Codex GLBs and a baked lightmap replace `render3d.js` parts later. The engine never sees the renderer.

## Files

| File | Role |
|---|---|
| `engine.js` | Pure, deterministic 2D physics at 480 Hz. Collision, friction and flippers are adapted from the shipped arcade pinball engine. |
| `rules.js` | Scoring, balls, 3 flips per ball, 2 nudges, multiplier, free balls, Snack Rush, stars. |
| `stages.js` | Stage data from small seeded layout helpers. Later the same data drives the Blender layout script. |
| `render3d.js` | Three.js r170 tabletop diorama. |
| `app.js` | Two-phase input, loop, HUD, menus, local progress (`pp_progress_v1`). |
| `audio.js` | Synth placeholders (pentatonic chain climb) and haptics (vibrate, or the RN bridge). |
| `dev/sim.mjs` | Balance bots: `node dev/sim.mjs [--bot random] [--seeds 20] [--same]`. |
| `dev/shots.mjs` | Plays every stage in Chromium and saves screenshots. Fails on page errors or a stage that never ends. |

## Balance read (18 Dec, 20 seeds a stage)

The careful bot uses the aim guide and lookahead, so it is an upper band. The random bot sets the lower band.

| Stage | Careful win | Careful 3★ | Random win | 2★ target |
|---|---|---|---|---|
| 1 First Batch | 100% | 100% | 40% | 12,000 |
| 2 Cookie Rings | 95% | 40% | 30% | 10,500 |
| 3 Soda Pop | 100% | 20% | 30% | 11,500 |
| 4 Rolling Pin Run | 100% | 45% | 30% | 9,500 |
| 5 Jar Lids | 100% | 45% | 25% | 10,500 |
| 6 Clockwork Oven | 65% | 30% | 55% | 11,500 |

The bots found and fixed three soft-locks: a ball parked where an inlane guide met a flipper base (two shapes of it), and a flat oven roof that held a ball forever. With the anti-stall pop and the rescue nudge, no stage runs past about 1 minute of bot time.

## Gate (Mark)

1. Play 20 minutes on the Pixel 9 Pro XL and the iPhone 12. Do you want another shot?
2. Read `?fps` on both. The target is 60 fps on iPhone 12 and 120 on the Pixel with shadows on.
3. Verdict on the flips-per-ball limit (3), the swipe-up nudge, and the Snack Rush baskets.
