# Bakery review and verification

Serve this directory over HTTP to play. The standalone review HTML also
opens directly in a browser, with its WebGL models, pictures and sound bundled.

```sh
node dev/sim.js
node --test dev/save.test.mjs
node dev/check-assets.mjs --upto m2
node dev/export-preview.mjs /tmp/Oven-to-Order-G2.html
```

The asset checker uses ImageMagick, FFmpeg and FFprobe. Use
`node dev/check-assets.mjs --write` to update the manifest after building assets.

To capture the art sheets and run the browser smoke test, point
`PLAYWRIGHT_HOME` at the website checkout with Playwright installed, then run
the following commands with an existing output directory.

```sh
node dev/gallery.mjs /tmp/oven-proof
node dev/phase1-proof.mjs /tmp/Oven-to-Order-G2.html /tmp/oven-proof
```

Drag on the floor, use arrow keys or tap a station. The lab pause menu opens
the 20-second 30-shopper stress check. Query strings `?bot=casual` and
`?review=shop` are lab-only modes with independent, unsaved game state.
The paid unlock and grown-up check are review screens here. The live web
edition serves the Bakery and its free features.

The lab and gallery carry `noindex`. Keep economy and layout data in
`data/shops.js`. See the SnackPack monorepo for original art, audio and G2
approval notes.
