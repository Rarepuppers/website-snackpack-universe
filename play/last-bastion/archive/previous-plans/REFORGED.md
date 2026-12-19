# Last Bastion · Reforged

## Reforged production plan

Keep Phaser 4, combat geometry, guest and account saves, Daily rules, Expedition routes, controller input and accessibility options. Preserve the original Ascendancy assets as the fallback. Use original Blender models and illustrated icons.

- [x] Build the vertical slice. Marauder AR, Scattergun, Bulwark Rotary Cannon, Plasma Saber, Cryo Lance, Tesla Coil, Grenade Tube and Sentry Stake each need standard and legendary art. Pair them with Scuttler, Ravager, Brute, Spitter, Corrupted Sniper, Exploder, Hunter Drone and Brood Warden. Include two environments, effects, icons and inspection. Test crowded combat in 1080p and 4K windows before expanding.
- [x] Finish weapon bodies, tier markings, mechanical movement and elemental attacks across 72 entries.
- [x] Remodel the biological, mechanical and infected cast. Refine silhouettes, wind-ups, impacts, recovery and death.
- [x] Give bosses individual details and phase transitions.
- [x] Improve muzzle flashes, projectiles, elemental impacts, explosions and disintegration.
- [x] Author modular floors, transitions, boundaries, cover, wreckage, animated scenery and lighting for Outer Colony, Military Stronghold, Frozen Relay, Industrial Foundry, Research Complex, Toxic Wasteland, Alien Hive and The Last Bastion.
- [x] Illustrate equipment, items, perks, relics, artifacts, kits, enemy and character portraits.
- [x] Improve pilot armour, movement and ability animation.
- [x] Revise the Armoury, shop, inventory, inspection and Field Guide.
- [x] Finish lighting, atmosphere, graphics options, accessibility and performance checks. Update notes, merge and verify deployment.

### Reforged delivery record

**19 December 2026 · Playtest build** · [Game](https://www.snackpackuniverse.com/play/last-bastion/) · [Release notes](../../RELEASE-NOTES.md)

- Reviewed the eight-weapon sample, inspection, Legends and two sectors before expanding. The initial crowded test exposed missing specialist sheets. The corrected scene loaded their actual models in 1920×1080 and 3840×2160 windows with 63 enemies spawned.
- The new Blender renders contain 576 weapon poses, 2,048 enemy frames and 60 pilot frames. The browser checked every cell for visible pixels. Ten siege rows use 64 frames each, with 32 for each of the other 44 contacts. Boss markers change at 68% and 35% health. Dedicated elite variants retain their existing art.
- All eight floor families use four variants, edge lighting, transition strips and seeded wear. Quick Drop uses four of the families. Other themes appear in Expedition and review routes. Cover retains its existing sprites and hitboxes, with new ground shadows and debris. Lamps animate at the perimeter. These are procedural Phaser tiles.
- The Armoury uses the same Blender art as combat. Field Guide portraits use model frames. Illustrated vector emblems share motifs across item families and use rarity colours. The guide adds Bestiary and Perks after Legends to preserve the existing navigation order. Checked the ten common equipment shapes and all four inspection poses after correcting overlapping controls.
- The low effects path uses the original compact contact sheet. New impact bursts share a pool capped at twelve. No save schema, equipment rules or simulation balance changes.
- Local checks passed. 1,969 unit tests, 26 published outputs matching source, 90 smoke routes, 462 local references with none missing and 87 browser journeys including Daily, Expedition, save recovery and controller navigation. Verified all eight sectors, low effects, four inspection poses, the Tier V transformation, 72 Legends and a 246-file local service worker cache.
- Headless Chromium on the 63-enemy fixture measured 23.33 ms p95 at native 1080p and 81.65 ms at native 4K. With the 540p combat cap both windows measured 16.67 ms. Native 4K remains a performance risk. Check on a physical GPU and controller during playtesting. Authenticated production account sync was not exercised with real player data.
- Published game commit `99f8bf73` on main. [Pages deployment](https://github.com/Rarepuppers/website-snackpack-universe/actions/runs/50458563916) succeeded. A fresh public Chromium session confirmed the pilot, weapon and specialist sheets, 72 Legends and 246 cached files. Scout practice opened in 2.64 seconds and Quick Drop in 3.33 seconds on one guest run each. The release identifier is `2026-12-19-reforged-1`.

- GitHub passed game, desktop, integrity and visual checks. Its first browser run timed out during two cold starts. Scout passed on retry while the linked-save start event still exceeded five seconds. The two journeys now wait for combat readiness before asserting the practice control and single start event. The original assertion timeouts remain in place.

### Reproduction

From `play/last-bastion/dev`, run Blender 4.5 in background mode with `--factory-startup --python-exit-code 1 -P` and each of `scripts/render-reforged.py`, `scripts/render-reforged-cast.py` and `scripts/render-reforged-pilots.py`. The first two accept `-- sample` for isolated production review. Run both again without that argument before building because the sample replaces full sheets locally.

Run `npm run build`, `npm run verify`, `node scripts/check-ascendancy.mjs`, `node scripts/check-reforged.mjs --sectors`, then repeat the last command with `--cap` for the 540p setting. Run `node scripts/check-ascendancy-cache.mjs` locally and with `--live` after deployment. From the website root run `npx playwright test --config playwright.last-bastion.config.mjs`.
