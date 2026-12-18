# Last Bastion · Current plan

Updated 18 December 2026. [Play the live browser release](https://www.snackpackuniverse.com/play/last-bastion/) · [Release notes](RELEASE-NOTES.md) · [Archive](archive/README.md)

The three-act campaign and revised Quick Drop share one active work list. Keep Daily and existing Expedition saves on their own encounter rules.

## Vanguard · December 2026

[Previous balance and playtest evidence](archive/previous-plans/FRONTIER-2026-12-18.md) · [Field codex](last-bastion-codex.html)

| Phase | Delivered in this release |
| --- | --- |
| 1 · Visibility | Medium red enemy glow by default. Pause and choose Combat Settings → Projectiles & Effects to preview four glow strengths, five colours, four friendly shot opacity levels and two warning modes. The glow has no collision. |
| 2 · Weapons | 72 entries, including 69 draftable weapons. The 22 new variants share firing families. Matching tiers merge free. Tune becomes available after waves 1, 3, 5 and 7 or twice as many earned levels. Tier multipliers are 1, 1.45, 2.05, 2.65 and 3.3 before set and perk bonuses. Tier V adds one of seven transformations. Active positions 5–7 contribute 58%, 47% and 36% of base output. |
| 3 · Training and stock | Four training offers while stock permits, a class or elite option every fifth pick, 90 talents, 160 items and 20 kits including eight paired kits. Matching shop stock samples all eligible weapons. Shop previews show set activations and mount costs. Late Quick Drop XP increases by 44% from wave four. |
| 4 · Rewards | 72 relics and 36 artifacts. Field elite caches can offer a relic alongside two items. Mini-boss caches still offer relics and an upgrade when eligible. Boss vaults offer three artifacts. |
| 5 · Encounters | Quick Drop gains 16 specialist variants from wave three. See Field guide → Threats. They share scuttler XP, drops and bestiary credit. Forecast lines lock before firing. Waves 6–9 schedule 132, 160, 192 and 244 arrivals. |
| 6–8 · Art and campaign | Blender generated the ship, station models, eight deck frames, eight sector wall families and recessed machinery. A new 2172 × 724 valley painting spans the route. The map uses separate route and model layers. The 4096 × 2048 deck atlas loads only in selected HD battles with effects above Low. |
| 9–11 · Characters and combat | Five animated Vanguard armour rigs, 16 animated enemy variants, alternate boss bodies and phase-dependent volleys. Select Classic under Display for the previous suit art. Existing boss identities keep their core behaviour. New weapon sounds use synthesis. |
| 12 · Performance | Native combat resolution by default, with optional 1080p and 540p caps. Map and menu resolution stay independent. Shared glow texture and reusable sprites. |
| 13–14 · Verification and delivery | 1,890 automated tests and 87 browser tests passed, along with the 33 combat adapter checks and the comparison of 26 generated outputs. Verify public cache, field guide counts and generated assets against the release before reporting availability. |

### Balance and performance evidence

The cautious Veteran policy played seeds 1–100 per class. Unchanged classes reuse the same inputs. Wins were Marine 33, Medic 33, Tactician 32, Scout 37 and Assault 37. The simulation buys automatically and does not use the second kit. These are simulated outcomes. Of 415 runs entering wave five, 348 filled the rack. All 195 final-wave entrants had full racks and 173 had a legendary weapon. Average level at that point was 16.58.

In Chromium software rendering with 56 enemies at the 95th percentile, three 960 × 540 trials returned 18.7, 18.0 and 18.0 ms at p95. Native 1080p and 4K trials returned 27.9 and 94.1 ms. At a 540p combat cap those windows measured 18.5 and 19.6 ms. After specialist integration, three 960 × 540 trials measured 19.9, 18.7 and 18.6 ms at p95. The slowest sampled burst after 20 simultaneous defeats reached 34.4 ms. Benchmark again on physical GPUs. Do not infer a native 4K frame rate from a browser window size.

### Next playtest and remaining design options

1. Try a ten-wave Quick Drop. Inspect a weapon with **I**, check set bonuses, compare empty-slot benefits and lock a matching item. Record the first legendary upgrade and any unaffordable wave.
2. Verify warning colours against the arctic and hive floors. Compare the default suit with Classic. Check whether the first mini-boss forces movement without trapping slower heroes.
3. Check hardware controllers, low-end GPUs and real signed-in account sync on two devices. Record player decisions and frame pacing separately.
4. Consider weapon-specific legendary effects beyond the seven shared transformations, bespoke scenery for each arena, more individual weapon bodies, boss music, additional pilots and endless mode after playtest evidence. The current panorama is a single image and the new rigs use shared animation cycles.

### Reproducing the release

From `dev`, run `node scripts/quick-drop-audit.mjs 100` with `LB_WAVE_ENTRIES=1` for equipment at wave entry. Run `node scripts/sync-field-codex.mjs` after changing items. Use Blender 4.5 with `--background --factory-startup --python-exit-code 1 --python scripts/render-vanguard.py`, then repeat with `-- brood` appended for specialist frames. The original valley painting is preserved separately from the published WebP. Rebuild with `npm run build` and bump the release cache when shipping.

## First playtest

1. On desktop, start a fresh Expedition as Marine. Existing Expeditions keep their original routes. Finish an existing run before testing the new map if you want to preserve it.
2. Press **M** for the overview. Compare an escort, patrol and timed recovery. Gold lines show where the highlighted choice leads next. Check **I** for Comms and **C** to recenter. Confirm twice to travel.
3. At the first fork after a fight, record health, scrap and what makes one route more appealing. Check the next depot, the shop price and whether an upgrade is affordable.
4. After clearing a stop, return to the menu and resume. Check the route, equipment and resources. Play through the gate or record what ended the run.
5. Send the map seed, class, threat tier, sector, browser, controls and a screenshot for any issue. Include what you expected and what happened. Never include a sign-in token or a save containing personal data.

## Open work in priority order

| Priority | Decision and evidence |
| --- | --- |
| 1 · Progress and saves | Reproduce any blocked route, missed reward or duplicate purchase first. Check guest import, sign-in, cross-device resume and conflicting saves with two test devices. Preserve both copies until the player chooses. |
| 2 · First session | Observe five new players. Aim for four to explain the objective, select a route, use a shop and identify a permanent reward unaided. Record where players hesitate or leave. |
| 3 · Class and route balance | Compare Marine, Scout and Tactician on the same seeds before changing stats. Record equipment, health, repairs, time, level and cause of death. Check the transition into sector three and low-combat routes. |
| 4 · Presentation and controls | Check physical controller navigation, sound levels, remaps, reduced motion, text fit and wall visibility. Check frame pacing on real hardware at 960 × 540, Full HD, 4K, ultrawide and handheld sizes. Replace art where players misread a hazard or boundary. |
| 5 · Retention | After two weeks, compare visits, starts, first and fifth waves, results and returns with the previous period. Include sample sizes and separate Quick Drop from Expedition where data permits. |
| Later · Desktop | Package and smoke-test the current build before any desktop release. Verify offline saves, focus, display switching, Steam integration and controller behaviour on target hardware. See the [desktop guide](desktop/README.md) and [QA guide](QA-READINESS.md). |

## Evidence for the next balance pass

- The 10,000-seed route test passed. Standard projections across 1,000 maps put boss entry at levels 10–17. On 529 maps the difference between paths exceeded four levels. These estimates omit the value of free gear and player decisions.
- In a 30-seed Standard sample using automated movement and shop purchases, Scout won five runs and Tactician one. This is a reason to watch those classes closely. It does not establish player win rates.
- A repeat test across five classes, three tiers, three seeds and two shopping policies finished all 90 runs after the outstanding-cache fix. The automated policy skips peaceful events.
- Live Google sync on two devices, listening checks, observed player behaviour and hardware acceptance remain open. The [release record](archive/previous-plans/RELAUNCH.md) preserves earlier decisions and test procedures.

## Reproduction

From `play/last-bastion/dev` run `npm test`, `npm run build:check`, `node scripts/project-campaign.mjs` and `node scripts/simulate-route.mjs`. From the website root run `npx playwright test --config playwright.last-bastion.config.mjs`. Use an isolated test profile for seeded review URLs. Keep the original generator for unversioned saves and version 2 for existing convoy charts.
