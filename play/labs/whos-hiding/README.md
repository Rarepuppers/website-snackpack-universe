# Who’s Hiding? Seek & Find

Unlisted Bakery Hills web playtest. The [G1 review](mockups/) is the approved
layout and sound reference. The live game uses the prototype's rules, seeded
crowd, touch controller and instanced renderer with the Bakery Hills GLB kit.

## Play and verify

Run `python3 -m http.server 8080 --bind 127.0.0.1` from the website root.
Open `http://127.0.0.1:8080/play/labs/whos-hiding/` to play the normal flow,
or `?hunt=4` to open the busiest authored hunt directly. For a device run,
use `?perf=20&hunt=4&count=600`. Add `&loupe=1` for the loupe run. The
meter reports actual submitted triangles, calls and frame intervals.
`?hunt=2&seed=5` and `?count=150|300|600` are development overrides.

From this directory:

    node dev/sim.mjs
    node dev/check-assets.mjs
    PLAYWRIGHT_HOME=<website checkout with node_modules> node dev/check-hunts.mjs all 10
    PLAYWRIGHT_HOME=<website checkout with node_modules> node dev/check-hunts.mjs daily
    PLAYWRIGHT_HOME=<website checkout with node_modules> node dev/check-hunts.mjs perf

The [place editor](dev/place-editor.html) previews crowd and prop changes,
lists target estimates, and downloads draft JSON. The [asset gallery](dev/gallery.html)
renders the model bank using the game shader. The browser checker validates
real target pixels, movement, progression and render budgets.

## Assets and wiring

- `kit3d.js` is the procedural 3D source. Run `node dev/export-bakery-kit.mjs`
  to regenerate the indexed `assets/bakery-kit.glb`. The renderer uses
  vertex colours and the GLB's `_OUTLINE` vec4, where the fourth component
  is the recolour mask. The asset check enforces individual triangle limits,
  body and cast attachment anchors, and the bank size.
- Cast modelling references the canon roster and shared Mabel Crumb reference
  in monorepo `7b6e333bd`. The place look uses the approved G1 concepts
  recorded in monorepo `5b88d798e`. The WebPs and runtime silhouettes are
  distinct assets and ship independently.
- The theme and find cue are original synth assets. Run
  `python3 dev/synth-bakery.py /path/to/existing/output` for WAV masters.
  Browser copies use Ogg Opus and AAC. Site fonts are the existing Fraunces
  and DM Sans assets.
- Keep the shader within 16 vertex slots. It uses 13. After changing mesh
  dimensions update `PROP_DIMS` and `PAD`, then run `all` and `daily`.
- The authored placements live in `data/authored.js`. A changed anchor fails
  generation so a moved prop or spot cannot silently displace a target.
- The web build is free-only. Purchase and restore UI can be reviewed in G1
  mockups. A future native build will need the asset loader wired to its
  bundled-resource path.
