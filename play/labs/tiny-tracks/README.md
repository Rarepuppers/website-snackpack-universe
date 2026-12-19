# Tiny Tracks · phase 0 prototype

Unlisted labs page: <https://www.snackpackuniverse.com/play/labs/tiny-tracks/>
(noindex, not in the sitemap). The plan, asset list and Codex handover are in the
monorepo at `apps/tiny-tracks/docs/`.

## Files

| File | What it is |
|---|---|
| `engine.js` | Pure game logic, the same in the browser (`window.TT`) and Node:<ul><li>grid and pieces (straight, curve, ramp, bridge);</li><li>`tracePath` and `buildPath` (spline samples);</li><li>`simulate`, a fixed 60 Hz run whose cargo limits decide spills and derails;</li><li>`stars`;</li><li>`solve`, which walks every route the tray allows.</li></ul> |
| `levels.js` | 12 Honey Harbour levels as text maps plus start, dock, tray, cargo, par, host and order text |
| `render.js` | Three.js r170 `Diorama`:<ul><li>code-built island blocks, track ribbons, props, station, dock, train and cargo;</li><li>a water shader from a CPU distance field;</li><li>a post pass with tilt-shift, ACES and vignette.</li></ul>**The art replaces the code-built meshes here.** |
| `app.js` | UI and flow: tray, tap/drag/rotate/long-press, lever, hints, result sheet, level select, saves (`tinytracks.v1`) |
| `audio.js` | Synthesised Web Audio placeholders |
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

## Batch L review

Try `?level=8&solve=1&baked=1` or level 12. Append `&mood=gold` for Golden
Hour. Omit the baked flag for the original. This is a preview. No new levels,
rules or save format. The opt-in renderer batches rigid toy parts and draws
birch ends procedurally. Only the terrain and scatter come from GLBs.
Unlisted levels and failed loads retain procedural terrain.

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

## Batch A track preview

Append `&kit=1` to the L review links to compare the birch track on the same
terrain. The kit can also run independently on the other Honey Harbour levels.
Every piece uses a common 256² palette. The station and dock retain the original
group pivots. The procedural meshes stay playable until the preview is ready
and remain in place if loading fails. The kit has no effect on simulation.

The asset checker tests all rotations after decoding, checks position and
upward normals at both channels, verifies all 12 par routes, exercises ghost
and locked materials, and tests a missing kit. Rebuild the six public models
and atlas with the monorepo art-pipeline README. Keep additional regions private.
