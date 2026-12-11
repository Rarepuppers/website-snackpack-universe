# Who's Hiding? Seek & Find: phase 0 prototype

Unlisted lab page. Placeholder art by design. Plan of record and Codex
handover: `apps/whos-hiding/docs/PLAN.md` in the monorepo.

| File | Owns |
|---|---|
| `engine.js` | Hunt rules: tray, finds, wrong taps, hints, stars, save. Time is passed in |
| `crowd.js` | Place + hunt + seed + count in, figures and targets out. Always the same result |
| `fairness.js` | Cover estimate, uniqueness, spread and difficulty. No GPU needed |
| `pick.js` | Which figure a tap means |
| `kit3d.js` | **Placeholder meshes. Codex replaces these** |
| `render3d.js` | Camera, toon shader, instancing, id picture, loupe, portraits |
| `app.js`, `style.css` | Screens, touch, placeholder sound, save |
| `data/` | Kit catalogue, cast, place, hunts |

## Run

    node dev/sim.mjs
    PLAYWRIGHT_HOME=<website checkout with node_modules> node dev/check-hunts.mjs all 20
    PLAYWRIGHT_HOME=... node dev/check-hunts.mjs daily     # 365 days, about 6 minutes

Use `?perf=20&hunt=4&count=600` to measure hunt 4 frame times on a phone.
The frame meter reports the hunt and figure count. With no valid hunt
selected, it uses hunt 2. Run `node dev/check-hunts.mjs perf` to check the
benchmark in Chromium.

Other page options: `?hunt=2&seed=5`, `?count=150|300|600`, and
`?lines=0` (no ink outlines).

## Wiring for Codex

- **Meshes.** Keep the ids in `data/kit.js`. A part is one geometry with its
  origin at the figure's feet, so bodies, hats and held items share one matrix.
  Attributes: `position`, `normal`, `color`, and a vec4 `oNormal` (smooth outline
  direction, then the colour mask in `w`: 0 painted, 1 shirt, 2 legs, 3 skin, 4 hair).
- **Never exceed 16 vertex attribute slots** (13 used). Phones guarantee no more.
- **Taps and finds animate in the shader** through `aState`, so a figure never
  leaves its instance set.
- **After changing any mesh or prop size,** update `PROP_DIMS` and `PAD`, then
  run `check-hunts.mjs all` and `daily`. The estimate must stay pessimistic.
- **Places are JS modules,** because `fetch` fails over `file://` in the app.
- **App bridge:** `app.js` posts `save` and `haptic` messages. Native restore,
  purchase, back and pause are still to wire.
