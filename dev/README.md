# Local game playtests

Run `node scripts/serve-static.mjs` from the website root. The server listens on loopback. Use a separate port from other local game sessions if you want a fresh browser profile for saves. GitHub Pages excludes this directory through `_config.yml`. These builds have no arcade listings, store purchases or release pins of their own.

| Build | Local entry | Source |
| --- | --- | --- |
| Pantry Ramparts | [Play the campaign](http://127.0.0.1:4173/dev/pantry-ramparts/) | PRs #172 to #175 and the later fixes in tag `pantry-ramparts-source-1.0.1-11`. The original three-battle demo remains at `29371755:play/labs/pantry-ramparts`. |
| Snack Haul | [Long Haul and Downhill](http://127.0.0.1:4173/dev/snack-haul-dash/?full=1) | `bc424553`. Choose Long Haul and Downhill to try Downhill Dash, Runaway Rig or Snack Speedway. This version predates the current career and uses a separate save key. |
| Snack Stacker | [Survival](http://127.0.0.1:4173/dev/rush-survival/dev/rush-survival.html?dev=1&rush=1&prototype=survival), [Gift Basket](http://127.0.0.1:4173/dev/rush-survival/dev/rush-survival.html?dev=1&rush=1&prototype=basket), [Cyclone](http://127.0.0.1:4173/dev/rush-survival/dev/rush-survival.html?dev=1&rush=1&prototype=cyclone) | PR #98 at `2aa53fcc`. Both flags are required. Each variant keeps separate records. |

The Pantry Ramparts preview simulates the full-game unlock. Native builds use their own pinned source and overlay. Keep the experimental driving physics and Rush variants separate from the shipping games while playtests are pending.

## Checks from the website root

```sh
node dev/pantry-ramparts/dev/check-assets.mjs
node dev/pantry-ramparts/dev/sim.mjs all
node dev/rush-survival/dev/check-rush-survival.mjs
node dev/snack-haul-dash/dev/sim.js downhill
node dev/snack-haul-dash/dev/sim.js speedway
node dev/snack-haul-dash/dev/cargo-tailgate-check.cjs
```

In the portfolio checkout, `node dev/snack-haul-dash/dev/check-assets.mjs` also verifies the sibling app's icons and store art.
