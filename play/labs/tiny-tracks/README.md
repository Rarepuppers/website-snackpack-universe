# Tiny Tracks · Honey Harbour lab

Unlisted labs page: <https://www.snackpackuniverse.com/play/labs/tiny-tracks/>
(noindex, not in the sitemap). The plan, asset list and Codex handover are in the
monorepo at `apps/tiny-tracks/docs/`.

## Files

| File | What it is |
|---|---|
| `engine.js` | Pure game logic, the same in the browser (`window.TT`) and Node:<ul><li>grid and pieces (straight, curve, ramp, bridge);</li><li>`tracePath` and `buildPath` (spline samples);</li><li>`simulate`, a fixed 60 Hz run whose cargo limits decide spills and derails;</li><li>`stars`;</li><li>`solve`, which walks every route the tray allows.</li></ul> |
| `levels.js` | 12 Honey Harbour levels as text maps plus start, dock, tray, cargo, par, host and order text |
| `render.js` | Three.js r170 `Diorama`:<ul><li>code-built island blocks, track ribbons, props, station, dock, train and cargo;</li><li>a water shader from a CPU distance field;</li><li>a post pass with tilt-shift, ACES and vignette.</li></ul>Baked terrain, birch kit and animated harbour props load by default. |
| `app.js` | UI and flow: tray, tap/drag/rotate/long-press, lever, hints, result sheet, level select, saves (`tinytracks.v1`) |
| `audio.js` | Gesture-gated Web Audio, samples and synthesized fallback |
| `vendor/` | three r170, `GLTFLoader`, `BufferGeometryUtils` |

## Map characters

| Character | Meaning |
|---|---|
| `0` to `3` | land at that height (one step = 0.4 units) |
| `~` | water |
| `#` | rock |
| `T` / `t` | tree (low / high) |
| `H` / `h` | house |
| space | void |

## URL flags

| Flag | Effect |
|---|---|
| `?all=1` | unlock every level |
| `?level=N` | open level N |
| `&solve=1` | load the par solution |
| `&run=1` | start the train |
| `&t=secs` | jump the run to this many seconds in |
| `&ui=0` | hide the UI, for clean shots |
| `&yaw=` / `&tilt=` | set the camera angle |

`window.TTDebug` exposes `load`, `fill`, `go`, `stepTo`, `state` and `view`.

## Dev tools (Node, no install needed except Playwright for shots)

```bash
node dev/levels.cjs            # solver: every level solvable at its par, one par layout (exit 1 if not)
node dev/levels.cjs hh-6 -v    # draw the solution
node dev/learner.cjs 2000      # random-but-sensible player must rarely get every crate home late on
node dev/generate.cjs <slot> [count] [seed]   # candidate levels kept only if the solver passes them
node dev/export-lookdev.cjs hh-12 out.json 5.4  # level + par track + train pose for Blender
PLAYWRIGHT_HOME=<website checkout> node dev/shots.mjs <outDir>   # 8-frame screenshot board, fails on console errors
```

A local static server rooted at the website checkout is enough, for example
`npx http-server . -p 4211 -c-1`.

## Honey Harbour review (B1)

Open the lab normally for Day. Use `?level=8&solve=1` or level 12 for a
completed layout. Append `&mood=gold` for Golden Hour, `&kit=0` for the
older ribbons alone or `&baked=0` for the procedural island and ribbons.
Both versions use the same camera. The GLBs contain scenery only.
Each level loads one lightmap. The kit and island can fail independently.

Run `node dev/board-audit.mjs` for route counts and projected row lengths
at default zoom. Pass extra level JSON files as arguments for local trials.
The script fails if a projected cell centre selects a different cell. It
doesn't measure finger accuracy. Width and height omit the outer sea.
`dev/harbour.json` defines piers as [kind, x, row, width, optional height].
Regenerate bakes and shore maps together after changing layouts or piers.
Use Node 22.12 or newer for PNG generation and the module audit.

From this directory run `node dev/shore.cjs` to regenerate the distance maps,
then `node dev/check-assets.mjs` with the website Playwright and Chromium installed.
Set PLAYWRIGHT_HOME to a website checkout if using a sparse tree. The checker
starts its own loopback server and tests asset limits, both moods, rapid level
changes and a missing texture. Its sampled draw totals include all passes.
Measure fps on the Pixel separately. Keep future kit files under `assets/kit/`
and standalone props under `assets/props/`.

The monorepo's `apps/tiny-tracks/art-pipeline/README.md` covers the Blender
masters. The decoder module and MIT license in vendor come from meshoptimizer
0.25.0. Recopy them from that npm package when updating the encoder.

## Birch kit

Every piece uses a common 256² palette. The station and dock retain the original
group pivots. The procedural meshes stay playable until the kit is ready
and remain in place if loading fails. The kit has no effect on simulation.

The asset checker tests all rotations after decoding, checks position and
upward normals at both channels, verifies all 12 par routes, exercises ghost
and locked materials, and tests a missing kit. Rebuild the six public models
and atlas with the monorepo art-pipeline README. Keep additional regions private.

## Batch C · rolling stock

The stock loader in `train.js` lists the free models and order portraits.
Engine, wheel sets, rods and loads each have their own pivot. One axle mesh
is instanced per car. Cargo loss uses the simulator event and swaps to the
broken load for the tumble. A failed stock request leaves procedural vehicles
in place. A load that finishes mid-run takes effect at reset.

Use `?level=8&solve=1` and Go to watch the train. Append `&train=0&follow=0`
for the B1 train and build camera. The camera stays wide for reduced motion
and when starting with manual zoom. Reset restores the build view. The
controls still allow orbit and zoom during the run.

Every five best stars from the free region add a rider up to 25 stars.
The active passenger cycles by level among unlocked riders. At 30 stars
the engine turns gold. Unlocks are derived from the existing save. No extra
entitlements, purchases or change to simulation. Keep the Moonbeam paint,
lantern carriage, pottery and lanterns in the monorepo until native content
assembly. Rebuild using the monorepo art pipeline README.

The asset checker also exercises wheel linkage, the first five rider
milestones and gold threshold, reduced motion, a real spill on level 8,
reset, portraits, stock failure and the public model allowlist.

## D · Map and controls

The harbour map opens at the next available unplayed order. Scroll between
islands or use Start, Continue or Replay. A delivered order opens the next
stop. The last delivery returns to the map. Titles reopen the host card.
During a run, 2× speeds up playback of the recorded simulation and the
camera button returns to the full board. Settings pauses playback. Follow
train persists with the lab save and respects reduced motion.

`ui.js` defines 24-unit SVG paths, the route and positions on the 1080×2400
harbour plate. Fraunces and Figtree are local Latin variable fonts with
licenses under `assets/fonts/`. No app ticket or paid regions ship here.
The website Codex links to its own Tiny Tracks section. Keep this lab
unlisted and out of the sitemap.

From this directory, `node dev/check-assets.mjs` includes the 320×568
interaction test in `dev/check-ui.mjs`. Use `PLAYWRIGHT_HOME` for a separate
Playwright installation. At the site root run both `node scripts/check-contrast.mjs`
and `node scripts/check-contrast.mjs play/labs/tiny-tracks/style.css`.

## Batch 2 · Shared rules

Only the twelve free orders are bundled here. The engine accepts optional
span, fixture and tunnel data. Ground and rail heights are independent.
The same connection search drives the solver and learner. Search limits
produce an inconclusive result without a suggested par.

Run `node dev/check-routes.cjs` for synthetic connection cases. An optional
path to an earlier CommonJS engine also compares free solutions and
recorded frames. The level checker, learner and export script can read
additional definitions from an absolute JSON path in TT_LEVELS. Keep
app inputs and generated exports outside this checkout. The board audit
accepts an additional JSON array path on its command line.

## B2 · Optional scenery

A host can supply map and portrait paths and a callback for each newly
loaded bake through TT_REGION. Water defaults to neutral. The picker
skips covered track. The public page supplies no extra definitions or
assets. Keep the default shore generation command unchanged.

For offline authoring only, run the absolute path to dev/shore.cjs from
a separate private directory containing an assets directory. Pass a
levels JSON file and a pier list keyed by level ID as the two arguments.
The script writes models.json and the shore textures relative to that
working directory.

## Batch E · Honey Harbour artwork

[App page hero](press/hero-panorama-1600.webp) · 1600 × 900 WebP.
Plank Bridge, mid-run with both wagons. Use this on the future app page
with the title set in HTML. Keep the subject centred in narrower crops.
The image lives outside the game asset directory so it adds no runtime
requests. The lab stays unlisted. Keep the other two regions private.

## Batch F · Honey Harbour sound

Start a level to unlock audio. Sound mutes everything. Music controls the
score independently while sound is on. Both settings persist. The two
76.8-second Harbour arrangements share a start time and fade across the same
beat. Wheel speed follows the train, with a separate bridge recording.
Settings quiets the wheels. Hiding the page suspends its context.

The free lab ships the original shared effects and Harbour music only, in
Ogg Opus. The app resolves the same logical names to local data URLs.
The other regions and iOS encodes stay private. The original instrument
code, WAV masters and source notes live in the monorepo. All cues are
original. Keep the procedural effects available if a sample fails to decode.

[Honey Harbour before and after](dev/harbour-comparison.jpg) shows the
320 × 568 board in the packaged shell. The skiff and buoy share the water
pass for contact shading. Reduced Motion freezes the surface and toys.
