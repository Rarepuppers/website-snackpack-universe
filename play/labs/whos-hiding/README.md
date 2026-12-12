# Who’s Hiding? Seek & Find

Unlisted four-place web game. The standard web entry plays Bakery Hills and the rotating Daily Hunt. The [G3a review](g3a.html) opens all four places with a separate playtest save. It is an unlisted review build and has no store integration. The [G1 review](mockups/) is the approved
layout and sound reference. The live game uses the prototype's rules, seeded
crowd, touch controller and instanced renderer with the Bakery Hills GLB kit.

## Play and verify

Run `python3 -m http.server 8080 --bind 127.0.0.1` from the website root.
Open `http://127.0.0.1:8080/play/labs/whos-hiding/` to play the normal flow,
or `?hunt=4` to open Bakery Hills' busiest authored hunt directly. To
open a specific paid-place hunt for review, use
`g3a.html?place=honey-harbour&hunt=4`, `place=chilli-ridge`, or
`place=snackville` under the review page. Normal reviews start at each
place’s first district and keep the usual progression locks. For a device run,
use `?perf=20&hunt=4&count=600`. Add `&loupe=1` for the loupe run. The
meter reports actual submitted triangles, calls and frame intervals.
`?hunt=2&seed=5` and `?count=150|300|600` are development overrides.

From this directory:

    node dev/sim.mjs
    node dev/check-assets.mjs
    PLAYWRIGHT_HOME=<website checkout with node_modules> node dev/check-hunts.mjs all 10
    PLAYWRIGHT_HOME=<website checkout with node_modules> node dev/check-hunts.mjs daily
    PLAYWRIGHT_HOME=<website checkout with node_modules> node dev/check-hunts.mjs perf-count
    PLAYWRIGHT_HOME=<website checkout with node_modules> node dev/check-hunts.mjs perf

Set `WH_PLACE=honey-harbour`, `WH_PLACE=chilli-ridge` or
`WH_PLACE=snackville` for the regional simulation, scene and Daily/Shuffle
checks. The rotating-seed browser check covers 365 Daily and 50 Shuffle
seeds for its selected place.

The [place editor](dev/place-editor.html) previews crowd and prop changes,
lists target estimates, and downloads draft JSON. The [asset gallery](dev/gallery.html)
renders the model bank using the game shader. The browser checker validates
real target pixels, movement, progression and render budgets.

## Assets and wiring

- `kit3d.js` is the procedural 3D source. Run `node dev/export-bakery-kit.mjs`
  to regenerate the indexed `assets/bakery-kit.glb`. Pass a paid place
  ID to the exporter to regenerate that place’s separate scenery and host
  bank. The common figure bank is shared and the current place is
  the only regional bank loaded at entry. The renderer uses
  vertex colours and the GLB's `_OUTLINE` vec4, where the fourth component
  is the recolour mask. The asset check enforces individual triangle limits,
  body and cast attachment anchors, and the bank size.
- Cast modelling references the canon roster and shared Mabel Crumb reference
  in monorepo `7b6e333bd`. The place look uses the approved G1 concepts
  recorded in monorepo `fc98f1525`. The WebPs and runtime silhouettes are
  distinct assets and ship independently.
- The theme and find cue are original synth assets. Run
  `python3 dev/synth-bakery.py /path/to/existing/output` for WAV masters.
  Browser copies use Ogg Opus and AAC. Site fonts are the existing Fraunces
  and DM Sans assets.
- Keep the shader within 16 vertex slots. It uses 13. After changing mesh
  dimensions update `PROP_DIMS` and `PAD`, then run `all` and `daily`.
- Bakery Hills placements are frozen in `data/authored.js`. Regional anchors
  are in `data/regional-authored.js` and their place briefs in `data/paid-places.js`. A changed anchor fails
  generation so a moved prop or spot cannot silently displace a target.
- The public web edition offers Bakery Hills and the rotating Daily. The native
  app bundles a pinned Git revision, starts offline and provides the Full Game
  unlock and restore through the native bridge. The G1 mockups remain the design
  reference and simulate purchases.
- The native WebView draws edge to edge. It sends its four `--host-*` insets at
  startup and on rotation. Hunt controls use the larger of the browser and host
  insets. Native menus also use these values to keep controls clear of cutouts
  and system gestures while the artwork fills the display.

## Storybook playtest

Open [Bakery Hills Harvest Fair](storybook/),
[Honey Harbour Lighthouse](storybook/honey-harbour.html),
[Bakery Hills Grand Hunt](storybook/bakery-hills-grand.html), or
[Honey Harbour Grand Hunt](storybook/honey-harbour-grand.html). Pick a chapter
from Places. Each chapter keeps its own progress and links back to the
3D campaign. Visit Storybook online first for the standard chapters.
Open Grand Hunt once online before returning to its artwork offline.

Drag to pan, pinch to zoom, or hold and move a finger for a close look.
The Loupe button centres the magnifier for keyboard and touch players.
Each Grand Hunt has 17 finds. Tap Fit page to see the whole panorama.
The golden snack and three scene reactions are optional in each hunt.

From this directory, run `node dev/check-storybook.cjs` to check touch,
targets, bonuses, offline saves, replay and 3D music rotation. Set
`PLAYWRIGHT_HOME` to a website checkout with Playwright if this checkout
has no dependencies installed.

## Village Green pond pilot

Open [the review hunt](g3a.html?pond=1&hunt=1) in landscape. The
review-only switch applies to the authored 300-figure Bakery Hills
opener. It uses a separate local save, `whoshiding_pond_review_v1`.
Reload the same URL to resume. Pause and restart the hunt to replay.
The regular web entry and native builds keep the original pond.

With first-time players, watch for an unprompted scenery tap before
giving a clue. For directed QA, pan left to the duck behind the striped
stall, tap the water, then the shiny spoon. Check the pie near the
bandstand. The duck counts once as an existing secret and the spoon
never affects scoring. Repeat muted with Reduce Motion and the tray
on the left. Run `node dev/check-hunts.mjs pond` for the browser checks.

## Jetty pilot and density checks

Open [the Jetty review](g3a.html?place=honey-harbour&hunt=1&jetty=1).
The gull and chip experiment uses `whoshiding_jetty_review_v1` and
the same restart and resume controls as Village Green. Tap the gull,
then find where the chip landed. Only the gull earns a secret. The
pilot is limited to the first authored Jetty hunt on the review page.

Run `node dev/check-hunts.mjs jetty` for the interaction and
`node dev/check-hunts.mjs density` for all four districts of one place.
Set WH_PLACE to each place ID to repeat the density check. It measures
projected centres in the opening viewport before UI occlusion, nearest
neighbour distances across the district, visible target pixels, draw
calls and triangles. The 24 px spacing statistic is descriptive. The
24 px minimum target dimension applies only at maximum zoom.

### Art comparison

Use fresh review saves for the [Village Green fair](g3a.html?art=1&hunt=1),
[parade and mail](g3a.html?art=1&place=snackville&hunt=3),
[tall gift](g3a.html?art=1&place=snackville&hunt=4) and
[Harbour Grand opening](storybook/honey-harbour-grand.html?art=1).
Remove the art parameter to compare ordinary play. The 3D trials use
the authored seed and district size. Keep the figure assignments in
`data/art-review.js` aligned with the authored casts if anchors change.

Run `node dev/check-hunts.mjs art` for phone and tablet captures, taps,
visibility, draw budgets and both illustrated card orders. On macOS,
`WH_METAL=1` opts into Metal instead of software rendering. The previous
shared model bank and its generator are in Git at `7bbdf3f5`.

### Completing a place

The next open district displays the host’s request. After a campaign clear,
**Keep exploring** returns to that scene and camera for the golden snack and
scenery. **Results** returns to the same score. The original time and hint
count stay fixed. Leaving the results ends the visit. Bonus progress saves
immediately without creating a new resume slot. Practice, Daily, Shuffle
and Storybook keep their own rules.

Clear all four districts in a place to open its host postcard from the
final result or its Sticker Book tab. The four best scores determine
ownership, including for existing saves. No extra stars are required.
Run `node dev/check-hunts.mjs journey` with `WH_PLACE` set to each place
to verify the last tap, bonus, camera, scores, postcard and return route.
