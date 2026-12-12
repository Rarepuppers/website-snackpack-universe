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

## Phase 3 review

```sh
node dev/campaign.mjs
node dev/slices.mjs
node dev/check-assets.mjs --upto m3
node dev/check-assets.mjs --upto m4
node dev/export-preview.mjs /tmp/Oven-to-Order-Review.html --review-shops
node dev/phase3-proof.mjs /tmp/Oven-to-Order-Review.html /tmp/oven-proof
node dev/gallery.mjs /tmp/oven-proof --phase3
```

The review export opens all three independent shop saves. On the map,
**Preview built shop** plays a pre-stocked layout. **Return to saved
shift** restores the original session. The public lab defaults to the
Bakery. The three-shop lab uses `?phase3=1`; native and public distribution
are handled in a later phase.

Compare the Bakery baseline and tune using the archived G2 HTML and the
unedited Bakery tune plus the Phase 3 HTML.

```sh
node dev/phase3-compare.mjs /tmp/Oven-to-Order-G2.html /tmp/Bakery-tuned.html \
  /tmp/Oven-to-Order-Review.html /tmp/oven-proof
```

The Depot test uses a full floor with repeated loaded dispatches. Desktop
frame timings do not replace the 60 Hz Pixel and native WebView runs.

## Visitor and special-order checks

Run from this game directory in the nested website checkout. After
regenerating the app bundle, use an existing output folder for screenshots.

```sh
node --test dev/*.test.mjs
node dev/slices.mjs
node dev/campaign.mjs
node dev/service-proof.mjs ../../../../apps/oven-to-order/game.generated.android.html /tmp/oven-proof
```

The last check boots packaged Android HTML in Chromium with local test
saves. It exercises a request, deposits, a special payout, crew priority,
the Shift guide, an offline receipt and the nine-star map. It cannot
verify native WebView performance or billing. The three-shop review export
also offers built-shop previews with starter ingredients. Preview work is
discarded on return to the saved shift.
