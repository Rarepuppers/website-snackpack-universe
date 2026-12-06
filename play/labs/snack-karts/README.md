# Snack Karts G1 review

Breakfast Dash is an unlisted, noindex Phase 0 lab. Run locally for review.
The race, six drivers, two camera schemes, both steering controls and M1
assets work without a network connection after bundling. There are no
race items or progression in this phase.

Keyboard: A/D or arrow keys to steer, Space to initiate drift while
turning, Escape to pause. On a phone, slide horizontally with Chase,
or drag toward your intended direction with Fixed. Turn the device to
compare portrait and landscape. Race and Restart use the same grid
and rival seed.

- `?cam=chase` or `?cam=fixed` sets the initial camera.
- `?perf=20` runs the six-kart benchmark after warm-up. The same check is
  available from the Benchmark button. A report prints median and p95
  frame time, visible triangles and draw calls.
- `?fixture=1` exposes the repeatable headless race state to local QA.
- `node dev/sim.mjs` runs determinism, laps, drift and walls checks.
- `node dev/bundle.mjs /absolute/path/Breakfast-Dash-G1.html` creates one
  offline HTML file. Set `SNACK_KARTS_ESBUILD` to an esbuild binary if
  it is not in PATH.

The M1 masters, licences and source hashes are in the monorepo at
`apps/snack-karts/_incoming/m1-2026-12-07/`. This lab copies the checked
runtime exports without modification. The Three.js vendor is r170, the
same file used by Neat Pack. See `vendor/three-LICENSE.txt`.
