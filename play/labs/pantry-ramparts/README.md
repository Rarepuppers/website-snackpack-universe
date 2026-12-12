# Pantry Ramparts G1 web prototype

The unlisted three-battle Bakery Hills slice contains Flourmill, Oven Lane
and Bakery Bridge. Gameplay uses a deterministic 30 Hz simulation. Serve
this directory over HTTP and open the root page.

```sh
python3 -m http.server 8736 --bind 127.0.0.1
```

Open [the local game](http://127.0.0.1:8736/), or use `#map` or
`#atlas` to go directly to a map. Build from the six plot buttons, call
a wave early for bonus gold, or let the timer start it. Select Corgi's
Shield Charge or Trebuchet and then a target on the board. An Archer
can change its priority. Barracks can set a rally point within range.
The browser saves the battle at commands, wave boundaries, pause and
backgrounding. It retains earned stars when a checkpoint cannot resume.

```sh
npm test
node dev/sim.mjs routing
```

The bot report includes seeds 11, 29 and 47, build orders, leak timing,
ending hearts and peak counts. Variety, Heroic, Iron and Endless are
outside the G1 slice. Use [the editor](dev/battle-editor.html) to alter
the draft layout and [the gallery](dev/gallery.html) to inspect the
assembled WebGL boards. Development tools are for the review checkout.

For device evidence, add `?perf=20`, play at 2× and record the reported
median and p95 after warm-up and 20 seconds of active battle frames.
The sample also records renderer type, draw calls and triangles.
Use the same replay and settings when comparing phones. Run the
uncoached playtest before marking G1 complete.

The GLBs, atlas, restoration art and original sound cues come from
`apps/tabletop-siege/_incoming/` in the SnackPack Universe monorepo.
`vendor/` and the base GLB parser reuse Snack Karts' Three.js r170
integration. The Three.js license is in `vendor/three-LICENSE.txt`.
