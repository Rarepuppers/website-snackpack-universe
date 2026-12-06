# Snack Karts Cup 1 review

Kitchen Counter Cup is the unlisted free web edition. It uses Chase
steering and a portrait play area. The four tracks are Breakfast Dash,
Sink Spiral, Toaster Alley and Stovetop Circuit. The review build has
five race items, a Daily Time Trial restricted to Cup 1, physical kart contact, both M1 karts, and the M2 kitchen
art and sound. Drive through a glowing tin to collect its item. The kerbs
define the playable road, with scenery beyond them.

Select **Start Cup** for the opening guide, four races and a podium.
Results save between races. **Resume Cup** opens the next race and
**Practice** starts the selected track without changing cup progress.
On a touch screen, slide left or right, hold the turn to drift and lift
to boost. Tap to use the held item. Two-button steering and steering
assists are available in the menu. A/D or arrow keys steer on desktop,
Space drifts while turning, F fires and Escape pauses.

- `node dev/contacts.mjs` checks direct contact, wall clamping and pickup behaviour.
- `node dev/sim.mjs` runs the Phase 1 checks. Pass one or more mode names
  for focused checks. The ghost mode writes the cup's fixed developer
  benchmarks and replay trajectories for later Time Trial integration.
- `node dev/bundle.mjs /absolute/path/Kitchen-Counter-Cup-G2.html` packages
  one offline file. Set `SNACK_KARTS_ESBUILD` when esbuild is outside PATH.
- `?perf=20&track=stovetop-circuit` runs the 20-second benchmark after warm-up
  using the expert bot. The race HUD displays the result.
- The Three.js vendor is r170 under its MIT licence. M1 and M2 authorship,
  editable sources and per-asset hashes are in the app's monorepo incoming
  folders.

The native build reads a separate content directory during compilation. The
public lab contains no paid track geometry, ghost data, or paid meshes.
