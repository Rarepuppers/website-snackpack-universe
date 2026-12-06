# Bakery prototype

Serve this directory over HTTP to play. The standalone review export opens
directly in a browser, including its sound and models.

```sh
node dev/sim.js
node dev/check-assets.mjs --upto m1
node dev/export-preview.mjs /tmp/Oven-to-Order-G1.html
```

The asset checker uses FFmpeg and FFprobe. To regenerate the PNG gallery and
run the browser smoke check, point `PLAYWRIGHT_HOME` at the website checkout
with Playwright installed and pass an existing output directory to the scripts.

```sh
node dev/gallery.mjs /tmp/oven-proof
node dev/smoke.mjs /tmp/Oven-to-Order-G1.html /tmp/oven-proof
```

Drag on the floor, use the arrow keys, or tap a station label. The pause menu
opens a 20-second stress check with 30 shoppers and a 40-loaf stack.
Use `?bot=casual` to watch the simulated run and
`?manager=char_manager_alt1` or `?manager=char_manager_alt2` to try the other
managers. The lab and gallery are unlisted and carry `noindex`.

Keep playable balances and positions in `data/shops.js`. Blender sources, WAV
masters and the M1 art report are in the SnackPack monorepo. Rebuild the manifest
with `node dev/check-assets.mjs --write` after rebuilding runtime assets.
