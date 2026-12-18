# Last Bastion · Current plan

Updated 18 December 2026. [Play the live browser release](https://www.snackpackuniverse.com/play/last-bastion/) · [Release notes](RELEASE-NOTES.md) · [Archive](archive/README.md)

The three-act campaign and revised Quick Drop share one active work list. Keep Daily and existing Expedition saves on their own encounter rules.

## Frontier content release · 18 December

- **Armoury.** Five positions, two equipment draws alongside weapons and a kit, with existing lock and module rules. Field stock can draw every one of the 100 passive items and 12 kits. Medic starts with a second slot, others unlock it after four earned levels. Use F, left bumper or the on-screen kit button. Primary stays on the configured kit key.
- **Builds.** 50 weapon entries include 47 in the common pool, one signature, one unique and one transformation weapon. Sixteen additional weapons use existing firing families, new illustrated tiles, varied projectile effects and synthesised cues. Sets grant +5% at two and +12% at four (three on Medic), with family-specific effects. 55 training definitions include 15 class choices. Relics now number 40 and artifacts 25.
- **Encounters.** Quick Drop rotates seven mini-bosses, three final bosses and seven elite identities. Ten modifiers change combat within existing species. Alternate bosses have a second attack that accelerates as health drops. They share the original sprite and core AI. The base catalogue still has 20 regular enemies and eight supporting types. The two common scuttlers take 515–521 of 978 scheduled positions across 42 seeds, previously 713. Wave sizes and timing are unchanged.
- **Discovery.** Press I and open Field guide. Discovery flags merge with account progress. Practice does not record them. Damage thresholds of 250, 1,000 and 2,500 per weapon in a run unlock mastery marks when the armoury records the build. Four seed-based objectives award cosmetic patches. The [codex](last-bastion-codex.html) includes searchable shop items. Regenerate that section with `node scripts/sync-field-codex.mjs` from dev after changing items.
- **Upgrade retention.** Weapon bonuses now survive shop purchases, locks, equipment changes and Expedition build restoration. Supply depots protect an occupied primary kit slot. Quick Drop class tuning accounts for retained bonuses.
- **Validation.** 1,869 automated tests, 26 generated outputs checked. Final class tuning samples (200 cautious Veteran runs each, matching seeds, reusing unchanged classes) yielded 48 Marine, 47 Medic, 43 Assault, 59 Scout and 55 Tactician wins. The bot buys and trains automatically and does not assess choice quality or the secondary slot. With 56 live enemies at p95 the three frame p95s were 18.1, 17.6 and 17.6 ms. Browser checks covered shop purchases, family activation, inspection, desktop and narrow layouts and the 100-item codex.

### Arcade and save checks · 18 December

Daily Picks now stack when enlarged text needs more room. Verified at 320, 375, 390, 720, 768 and 1280 pixels at 100% and 200% text size. All 15 Arcade checks passed. Five Last Bastion checks passed covering simulated controller purchases and Back, guest progress, competing saves, Expedition resume and landscape controls. Physical controller and live cross-device checks remain open.

### Next playtest

Check kit timing, rare and cursed gear, alternate boss telegraphs, controller inputs and account sync between physical devices. Check balance with human builds before further stat changes. New species with original character art, independent boss animation and music sets, additional pilots and endless mode are future content. This release expands existing enemy identities with variants.

## Field armoury · 18 December

Quick Drop has nine breaks. Choose a talent with each earned skill point, save points for later, buy or lock stock, manage reserve gear and deploy. Press I during combat to inspect the rack. Select an occupied tile at a break to tune, merge, prioritise compatible weapons, store or sell. Tier II and III use 1.65× and 2.6× damage. Positions five through seven use 45%, 35% and 25% output. Two open mounts can contribute a class bonus.

| Class | Mounts | Open mount | Free training / shop refreshes | Retrain interval |
|---|---:|---|---|---:|
| Marine | 5 | +3% fire rate | 2 / 2 | 3 |
| Scout | 4 | +3% movement | 3 / 1 | 3 |
| Medic | 3 | +5% healing | 3 / 1 | 2 |
| Assault | 7 | +3% fire rate | 1 / 3 | 4 |
| Tactician | 5 | +4% recharge | 2 / 2 | 3 |

1. Equipment and combat use the existing weapons and illustrated tiles. Fast attacks suppress the radial shadow. The kit, ultimate and evade bindings remain available.
2. Quick Drop replaces alternating rewards with stock, services and training. Base prices rise at breaks 4 and 7. Earned points, free redraws, a single locked offer and up to two retrain credits carry forward. Retraining changes one choice. Reserve guns are inactive.
3. New convoy campaigns use the armoury after fights and stock at liberation, mini-boss, column 1 and pre-boss stops. Specialist items follow the location profile. Existing saved builds without a field record keep the old rules. Campaign state persists at node boundaries. Quick Drop remains a single session. Daily uses the new rules for date keys from 19 December. Quick Drop can be compared with its old rules using the armoury=legacy query parameter.
4. Test with node scripts/quick-drop-audit.mjs 200 in dev. Same 200 seeds per hero, Veteran and cautious policy. Prior build 216/1000 wins. First field pass 208/1000 masked a 5–96 class spread. After class tuning the combined runs gave Marine 39, Medic 43, Assault 46, Scout 43 and Tactician 42, or 213/1000. Reused matching runs for unchanged heroes. Additional 40 seeds per class gave 41/200 fill-first and 43/200 merge-first. These are simulated outcomes, not human difficulty measurements.
5. Chromium at 960 × 540, same wave 9 test below. Frame p95 18.5, 18.3 and 18.0 ms. Peak sample p95 56 live enemies. 1,861 tests passed including 12 new equipment and recovery tests. All 28 published build files matched the source.

### Playtest priorities

Check real break duration, weapon purchases and cap clarity, full-rack swaps, first boss pressure, controller navigation, narrow touch targets and signed-in cross-device campaign recovery. The report shows cumulative damage by weapon type. Compare individual builds and timings before changing drop rates. Keep account testing separate from local build restoration.

## Crowded waves · 18 December

Quick Drop now builds each tiled floor once and releases it on stage change or retry. The Hive and Core also combine decals and colour washes with the floor. Other decks keep their original tinting. HUD text only repaints when the displayed colours or font size change. Enemy counts, collision, rewards and controls are unchanged.

Chromium at 960 × 540 with software rendering, seed 31415, three 300-frame trials per build. Start wave 9 with 48 scuttlers and trigger 20 simultaneous defeats at frame 120. Health was boosted and XP choices suppressed for repeatability. Both builds had 47 median and 56 p95 live enemies.

| Measurement | Before | After |
| --- | --- | --- |
| Scene objects at sample end | 1,504–1,507 | 471–474 |
| Renderer p95, ms | 1.4 / 1.4 / 1.4 | 1.1 / 1.0 / 1.0 |
| Frame interval p95, ms | 18.1 / 17.8 / 17.7 | 18.3 / 17.7 / 17.7 |
| Frame interval p99, ms | 25.6 / 18.7 / 18.0 | 22.2 / 18.2 / 18.2 |

Two cycles through waves 4, 7 and 10 retained only the active floor. Restart released it. Check frame pacing on integrated graphics and handhelds during wave 9, including the first burst of kills and interaction prompts. Keep the 18 ms p95 target open until it holds across devices. The earlier 150-frame samples used a different workload.

## Quick Drop · 18 December follow-up

1. **Accepted all three additions.** Onyx is an Asian Marine with long straight black hair, Sol is a Latina Marine and Ion is a ceramic-faced android. All three share the existing right-side composition and portrait selector. Fourteen backgrounds including Classic rotate with immediate-repeat protection in the same tab. Check reload, offline fallback and portrait framing. Cosmetics leave loadouts and saves unchanged.
2. **Combat.** After 13 seconds the Crusher takes progressively more damage, reaching five times damage at 29 seconds. Assault and Scout received separate Quick Drop adjustments. Daily and Expedition retain their balance. On the same 30 seeds per class the cautious bot won 9 Marine, 7 Medic, 9 Assault, 5 Scout and 8 Tactician runs. All 150 ended. Among the 38 wins, median wave 5 combat time was 23.1 seconds and wave 10 was 49.2 seconds. Keep human feedback separate, especially Medic and Tactician clear times.
3. **Frame pacing.** Multiple fixed ticks share a single rendered snapshot preserving every event. Swarms skip repeated specialist scans and distant neighbours skip separation work. Three 150-frame Chromium samples on wave 9 with 45 injected enemies measured median 16.6–16.7 ms, p95 18.9–26.1 ms and p99 28.7–30.8 ms. Keep the 18 ms p95 target open. Profile CPU and GPU separately on physical devices before raising density again.
4. **Hosted verification.** The previous combined job exceeded 15 minutes during game journeys. The site screenshots and game journeys now run independently, keeping all tests and separate failure artifacts.

## Earlier baseline · 17 December playtest

- **Accepted and implemented** — remove ordinary kill pauses, repair the two blocked charges, show the Veteran or Vanguard opening draft, increase spawn pressure and adjust XP and scrap. The outer yard starts at 32 × 18 m. Expect new zones on waves 4, 7 and 10. Check that the character, gear and currency carry through.
- **Accepted and implemented** — small translucent pickup names, full details on inspect, character arrows and optional Marine portraits. Ten new title illustrations rotate alongside the original. Portraits are cosmetic. Keep class silhouettes and ability art distinct. Retain Phaser 4.
- **Check next** — time to first earned choice, wave 4 and 5 deaths, late-game projectile readability, boss telegraphs and shop affordability. Report class, seed, weapon loadout, wave, device and frame pacing. Compare intended 18–28 second Crusher and 45–75 second Eater fights against human runs. Check frame p95 on real hardware against 18 ms.

### Reproduction and limits

From dev, run `node scripts/quick-drop-audit.mjs 30`. The cautious policy uses Veteran, 50 ms steps, automatic fire, loot collection and the same circling policy for every class. All 150 runs reached a result. Victories out of 30 were Marine 8, Medic 9, Assault 13, Scout 6 and Tactician 5. The 41 winning runs had median wave 5 combat time of 36.55 s and wave 10 time of 50.4 s. These numbers describe the bot. Player win rates and account conflict handling need separate verification.

Local Chromium at 960 × 540 with 45 injected scuttlers on wave 9 gave median 16.7 ms, p95 19.3 ms and p99 28.4 ms over 150 frames. A scripted burst of 20 defeats had five nearby frames between 15.8 and 17.5 ms. The machine uses software rendering. Keep higher crowd limits deferred until hardware measurements are available.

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
