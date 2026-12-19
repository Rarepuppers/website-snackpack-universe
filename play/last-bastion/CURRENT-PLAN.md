# Last Bastion · Exodus

Humanity's terraforming network has fallen to the Brood. The Fallen still answer old orders, the Foundry manufactures their replacements and the Ascended are joining flesh and machinery. The Vanguard must deliver the last civilian fleet through eight sectors. The lives, defences and evidence recovered along the way determine what survives.

## Accepted production order

Start with a playable Outer Colony rescue, horde, champion, inventory, boss and persistent reward. Verify the entire handoff before expanding. Retain Phaser 4, the ten-wave game, Daily seeds, Expedition checkpoints, guest saves, account separation, keyboard, controller and accessibility settings.

1. Establish factions, pilot histories, evacuation goals and six possible endings.
2. Version campaign progress separately inside the active save. Test recovery and compatibility.
3. Add a 20-wave operation, advance warnings, horde pressure and boss waves.
4. Add named champions, enhanced elites, faction mechanics and rewards.
5. Build a branching eight-sector chart with combat, services, hidden and extraction nodes.
6. Add inventory comparisons, set bonuses, builds and favourites.
7. Expand event choices, recurring survivors and consequences across sectors.
8. Add headquarters, research, boss cores, pilot mastery and records.
9. Deliver sector objectives, encounters and a final siege.
10. Resolve evacuation, reclamation, sacrifice, transformation, survival or the true ending.
11. Add six threat levels, Endless, New Game+, Boss Rush, Weekly, Ironman, Custom and Apex.
12. Integrate original art, cinematic presentation, sound, animation and lighting.
13. Test balance, accessibility, saves and browser journeys.
14. Publish, verify the game and cache, and check the lastbastion shortcut to the existing origin.

## Implementation and evidence

[Enter the command deck](https://www.snackpackuniverse.com/play/last-bastion/?exodus=1) · [Release notes](RELEASE-NOTES.md)

**Sample first.** An accelerated Outer Colony browser run queued 53 enemies, loaded Varkos with life drain, cleared the Brood Warden and awarded three research and a core. Reopening the page between battles preserved the rescued families, rifle and scrap. Expansion started after that test. Later tuning changed rewards and the champion rotation.

**Phases 1–2.** The evacuation follows the Vanguard through the fall of the colony network. The Brood adapt, the Fallen follow their last orders, the Foundry automates the invasion and the Ascended combine flesh with machines. The five pilots each have a background in the barracks. An optional, separately versioned fleet record belongs to the active version 17 guest or linked profile. Existing Expedition and Daily fields are retained. In-flight standard encounters resume at their starting checkpoint. Ironman records launch before leaving the bridge.

**Phases 3–5.** Long Drop uses 20 encounters and previews seven at a time. The ten-wave game remains available. Eight campaign sectors use three fights each after the signal. Choose a timed Horde or an alternate objective, then a champion or another ranked contact and a guardian. The destination order stays fixed. Branches change objectives, pressure and rewards within each sector. The chart uses existing Phaser combat and hitboxes. The extra combat ranks use enhanced elite and boss mechanics.

**Phases 6–8.** Inventory compares mounted and reserve equipment, damage, gear, kits, relics and artifacts. Each active same-element pair family grants 12% damage. The field panel handles equipping. There are 48 additional distress stories in eight regional groups, with six recurring specialist roles. They share a decision format. The original 39 Expedition events and 15 shrines remain separate. Salvage, batteries, mutations, medical support and future stops respond to decisions. Six HQ projects and three pilot specialities persist. Fleet marks are scoped to Exodus to keep the original unlock economy intact.

**Phases 9–11.** Outer Colony, Military Stronghold, Frozen Relay, Industrial Foundry, Research Complex, Toxic Wasteland, Alien Hive and The Last Bastion end at the Brood Warden, Siege Crusher, Storm Regent, Foundry Sovereign, Abomination Prime, Plague Mother, Choir and Bastion Eater. The archive lists the six endings. Reactor detonation takes priority over transformation, then the cure, restored defences, evacuation and last stand. Nine operations include Campaign and the eight variations in the accepted plan. Weekly rotates on Monday UTC. Campaign records track all 30 pilot and threat combinations.

**Phase 12.** Six Blender rigs provide 48 new frames, including the Plague Mother and five named champions. Original vector markings, moving ships, model portraits, existing environmental art, short synthesised cues and an animated epilogue share the Reforged presentation. The epilogues use in-engine graphics and text. Reduced motion suppresses the flight sequences.

**Phase 13.** The same four simulation seeds for each of five pilots reached the end in 14 of 20 Recruit runs after tuning, up from seven. Final completions by pilot were Marine 3, Medic 4, Scout 1, Assault 4 and Tactician 2. Treat this small automated sample as a balancing signal. Scout needs human playtesting. The browser campaign check accelerates combat to verify scene handoff, progression and rewards. Normal simulation runs use the cautious policy. No real account was used for the tests.

**Release checks.** All 1,976 unit tests passed with three workers and all 87 browser journeys passed. The accelerated campaign completed 24 fights and the true ending. Reload, HQ, specialities, Long Drop, Custom and Ironman interruption were exercised. The local cache check counted 253 files and 72 Legends. All 463 local asset references resolved. Hardware controllers and signed-in sync still need hands-on checks.

**Phase 14.** Porkbun rule for the exact Last Bastion host returns a permanent redirect to the existing public game. The destination returned HTTP 200 through Cloudflare. The wildcard, apex and other games were left untouched. The release cache is `2026-12-19-exodus-1`.

### Reproduction

Run `npm run build`, `npm run verify`, `node scripts/check-exodus.mjs --full`, `node scripts/audit-exodus.mjs 4` and `node scripts/check-ascendancy-cache.mjs` from `dev`. Use `--live` on the cache check after deployment. Rebuild the additional art from `dev` with Blender 4.5 and `-b --factory-startup --python-exit-code 1 -P scripts/render-exodus.py`. The website browser suite uses `npx playwright test --config playwright.last-bastion.config.mjs` from the website root.

## Previous release

### Last Bastion · Reforged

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

**19 December 2026 · Playtest build** · [Game](https://www.snackpackuniverse.com/play/last-bastion/) · [Release notes](RELEASE-NOTES.md)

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

## Ascendancy baseline

**19 December 2026 · Ascendancy playtest candidate.** [Open Last Bastion](https://www.snackpackuniverse.com/play/last-bastion/). The checklist separates implemented work from outstanding production and device checks.

[Release notes](RELEASE-NOTES.md) · [Vanguard baseline and test commands](archive/previous-plans/VANGUARD.md) · [Archive](archive/README.md) · [QA guide](QA-READINESS.md)

Use this as the single active plan. Record implementation, test results, deviations and outstanding checks as each phase progresses. Treat the catalogue below as design targets. Confirm availability in actual combat, shops and saves before marking work complete.

Preserve guest and SnackPack progress, Daily rules, existing Expedition routes, controller input and reduced motion. Keep the previous release's balance results for comparison. Verify physical devices and signed-in sync separately from automated tests. Desktop distribution remains a separate release.

## Delivery checklist

### Implementation and verification · 19 December 2026

- **Phases 1–4.** Phaser 4 uses stable weapon IDs for the 72 entries in [Ascendancy](dev/src/game/content/Ascendancy.ts). Blender produced 144 transparent equipment renders. The Field Armoury and combat ring share those frames. Tune and Merge still use existing tier gates. Event Horizon stays outside normal stock. Rank III Drone Controller grants Valkyrie under field rules. The Marine starts with the Service Rifle in the current hero catalogue. Assault starts with Marauder AR. Both evolve.
- **Phases 5–7.** The 38 base contacts and 16 variants have 32 poses each, with 64 instead for the ten siege entries. The lower-effects atlas has eight poses per contact. Dedicated elite overrides remain in use. Boss wind-ups, damage-dependent timing, death poses, introductions and a phase-dependent score are wired to combat. The original encounter logic, reward tables and specialist distribution remain largely unchanged.
- **Phases 8–10.** The simulation limits queued secondary pulses to 48 and queued fragments to 24, admits up to eight of each per step and limits each pulse to eight targets. Secondaries cannot retrigger signatures. Same-ID copies share hit counters and cooldowns, including with a lower-tier copy. The guide records legendary discoveries, direct kills, best damage per encounter, highest tier and Quick Drop victories. Specialist totals persist after recorded encounters. Guest and account reconciliation use the existing save with optional records and per-field maxima. Cloud conflicts have automated coverage.
- **Phases 11–12.** All six atlases decoded in Chromium. A pixel check caught cropped portrait sheets and passed after reframing all 2,624 cells. A browser test tuned the starting rifle to Last Authority, checked the comparison and 1/72 guide entry, then resumed the run. The local worker installed `last-bastion-2026-12-19-ascendancy-1` and cached the game bundles and art. The release verification command passed 1,969 tests across 326 files, published bundle comparison, 90 smoke routes and offline boot with 453 local references and zero missing files. All 87 Chromium journeys passed, including Expedition recovery, guest saves, conflicting cloud records, keyboard input and simulated gamepads. The seven-legend stress tests used 150, 250 and 400 simulated enemies. These measure simulation limits separately from graphics performance.

### Balance and rendering evidence

[Veteran audit output](performance-reports/ascendancy-veteran.json) covers seeds 1–1,000 for each pilot. The first observed legendary was at median wave 9 for every class. At wave 10, 1,890 of 2,140 entrants had at least one legendary (88.3%). The largest class win-rate gap was 4.1 percentage points.

| Pilot | Wins out of 1,000 | Wave 10 entries | With a legendary |
|---|---:|---:|---:|
| Marine | 391 | 403 | 397 |
| Medic | 395 | 398 | 165 |
| Assault | 407 | 430 | 423 |
| Scout | 366 | 524 | 524 |
| Tactician | 366 | 385 | 381 |

The automated shop policy produced much lower legendary ownership for Medic. Check whether humans see the same pattern before changing costs. Retained Vanguard tier multipliers, XP and scrap rates for this playtest. No claim of a per-weapon 35–60% damage increase. First acquisition misses the wave 6–8 target. Compare the earlier [Vanguard sample](archive/previous-plans/VANGUARD.md) with care because it used only 100 seeds per class.

At the 540p combat cap, headless Chromium measured 16.67 ms and 18.35 ms at p95 in 1080p and 4K windows on the 56-enemy density route. Earlier native samples measured 35.0 and 106.7 ms during concurrent simulations before the atlas fix. Those native results need isolated GPU validation. Preserve the display options and try the combat cap on slower machines.

### Reproduce and follow up

From `dev`, run `npm run verify`, `node scripts/check-ascendancy.mjs`, `node scripts/check-ascendancy-cache.mjs` and `node scripts/ascendancy-audit.mjs 1000`. Use the website Playwright browser directory. The cache check takes `--live` for the hosted site. From the website root run `npx playwright test --config playwright.last-bastion.config.mjs`. Render from `dev` using Blender 4.5 with `--background --factory-startup --python-exit-code 1 --python scripts/render-ascendancy.py`, then `scripts/render-contacts.py` with and without `-- compact`. Run `npm run build` after asset changes.

**Remaining differences from the design targets.** Several signatures use timed area damage, shared projectile patterns or status bonuses in place of fully independent entities. Examples include timed spores, the plasma aftershock and the frost blast. The in-game previews describe these changes. The tests exercise restored firing for all 71 rack weapons and the separate drone path, with focused damage and guard checks. They do not independently prove every conditional effect. The models share modular parts, intermediate tiers share a base body, and the animated equipment preview uses a common recoil loop. The eight family interactions use simplified bonuses. Bespoke audio for every action, separate weapon and monster volume sliders, individual elite animation sets, full boss encounter and reward revisions, and per-weapon DPS tuning remain open. Test real signed-in sync across devices, physical controllers and low-end GPUs separately. No desktop release is included.


### Phase 1 — Technical and content foundations

**Priority: Critical**

- [x] Audit all 72 weapon entries.
- [x] Audit all 38 enemy definitions and 16 specialist variants.
- [x] Establish unique art and animation manifests.
- [x] Replace the seven shared legendary outcomes with a weapon-specific evolution registry.
- [x] Separate evolution behaviour from display names.
- [x] Establish shared effect and animation tooling.
- [x] Preserve existing saves and inventory.
- [x] Establish baseline combat and performance benchmarks.
- [x] Create automatic checks for missing artwork, animations and evolutions.

**Completion requirement:** Every weapon and enemy has a defined production specification and validated content identity.

### Phase 2 — Representative production sample

Build a complete high-quality sample before mass-producing assets.

#### First eight weapons

- [ ] Marauder AR
- [ ] Scattergun
- [ ] Bulwark Rotary Cannon
- [ ] Plasma Saber
- [ ] Cryo Lance
- [ ] Tesla Coil
- [ ] Grenade Tube
- [ ] Sentry Stake

#### First eight enemies

- [ ] Scuttler
- [ ] Ravager
- [ ] Brute
- [ ] Spitter
- [ ] Corrupted Sniper
- [ ] Exploder
- [ ] Hunter Drone
- [ ] Brood Warden

Complete their artwork, animation, effects, audio and applicable legendary evolutions.

Validate at 1080p and 4K during actual crowded gameplay.

**Completion requirement:** Establish a consistent production standard that can scale to the entire catalogue.

### Phase 3 — Legendary evolution implementation

- [ ] Implement the individual evolution mechanics.
- [x] Add Tier V transformation presentation.
- [x] Implement preview information.
- [x] Integrate duplicate merging and Tune upgrades.
- [ ] Implement effect ownership and damage attribution.
- [x] Add recursion, summon and projectile limits.
- [x] Validate save recovery.
- [ ] Test every eligible weapon independently.

### Phase 4 — Complete weapon production

Produce the remaining weapon artwork in coordinated batches.

| Batch | Content |
|---|---|
| A | Ballistic and military |
| B | Energy and electrical |
| C | Explosive and heavy |
| D | Thermal |
| E | Cryogenic |
| F | Toxic and biological |
| G | Melee and orbital |
| H | Engineering and support |

Each batch includes standard artwork, evolved artwork, attack animations, projectiles, impacts and audio.

### Phase 5 — Standard enemy production

- [ ] Remodel standard biological enemies.
- [ ] Remodel mechanical enemies.
- [ ] Improve corrupted marine artwork.
- [x] Implement movement, attack and death clips.
- [ ] Align collision areas with visible bodies.
- [x] Improve enemy directional movement.
- [ ] Verify readability in crowded waves.

### Phase 6 — Specialist enemy production

- [ ] Complete all 16 specialist redesigns.
- [ ] Implement individual attack preparations.
- [ ] Create dedicated projectile effects.
- [ ] Improve movement and behavioural distinction.
- [x] Add individual bestiary tracking.
- [ ] Rebalance encounter composition.

### Phase 7 — Elite and boss production

- [ ] Complete individual boss models.
- [ ] Implement phase-specific animations.
- [ ] Improve movement and attack combinations.
- [ ] Add visual damage states.
- [x] Implement boss introductions and deaths.
- [ ] Improve boss rewards.
- [x] Integrate boss audio and music.

### Phase 8 — Combat effects and sound

- [ ] Complete damage-specific death effects.
- [ ] Improve impact and explosion artwork.
- [x] Implement legendary audio.
- [ ] Establish audio prioritisation.
- [x] Improve dangerous projectile readability.
- [x] Add configurable effects intensity.
- [ ] Optimise crowded combat.

### Phase 9 — Build diversity and balance

- [ ] Implement improved family bonuses.
- [ ] Introduce eight cross-family interactions.
- [ ] Rebalance tier multipliers.
- [x] Review shop prices.
- [x] Review XP and scrap.
- [x] Review legendary acquisition timing.
- [x] Test all five characters.
- [ ] Identify dominant and ineffective builds.
- [ ] Rebalance monsters and bosses against evolved weapons.

### Phase 10 — Armoury, shop and collections

- [ ] Complete weapon inspection.
- [ ] Add animated demonstrations.
- [ ] Improve equipment comparison.
- [x] Add legendary collection tracking.
- [x] Expand the enemy bestiary.
- [x] Add discovery statistics.
- [x] Integrate account-backed progress.
- [x] Preserve guest play and existing saves.

### Phase 11 — Performance and visual quality

- [x] Generate efficient texture atlases.
- [x] Introduce sector-based loading.
- [ ] Optimise particle and projectile pooling.
- [ ] Establish graphics presets.
- [ ] Test animation quality at multiple resolutions.
- [ ] Benchmark mass kills.
- [x] Benchmark maximum legendary combinations.
- [ ] Verify reduced-motion and reduced-effects settings.

### Phase 12 — Final testing and release

- [x] Run the existing regression suites.
- [x] Add individual evolution tests.
- [x] Run at least 1,000 simulated runs per character.
- [x] Test Quick Drop and Expedition.
- [x] Test Daily compatibility.
- [x] Test existing saves.
- [ ] Test account synchronization.
- [x] Test keyboard and controller interaction (simulated pad, hardware pending).
- [x] Review production asset loading.
- [x] Update the active plan and archive superseded documentation.
- [ ] Commit, merge, deploy and verify the hosted release.

---

## 1. Current game audit

I reviewed the current weapon catalogue, combat simulation, equipment system, enemy catalogue and rendering code.

| System | Current implementation | Assessment |
|---|---|---|
| Weapons | 72 entries | Good variety on paper |
| Standard obtainable weapons | 69 | Sufficient |
| Unique weapon artwork | Only two explicitly dedicated assets in the weapon identity registry | Needs substantial improvement |
| Attack patterns | 8 underlying patterns | Needs expansion |
| Legendary transformations | 7 shared transformations | Major opportunity |
| Enemy catalogue | 38 definitions, including structures and summoned entities | Good foundation |
| Specialist enemies | 16 additional variants | Good foundation |
| Specialist animations | Four-frame shared animation structure | Needs improvement |
| Weapon tiers | Five | Keep |
| Equipment families | Eight | Keep and expand interactions |
| Engine | Phaser 4 | Keep |
| Asset production | Blender and illustrated artwork | Continue and improve |

One particularly important finding is that the current legendary system determines its effect largely from the weapon's existing attack pattern.

For example, several entirely different weapons can receive the same **Wide Sweep**, **Seeking Blasts** or **Arc Rounds** transformation.

That makes reaching legendary tier less exciting than it could be.

---

## 2. Recommendations and decisions

| Proposal | Decision | Priority |
|---|---|---|
| Unique artwork for every weapon | **Accept** | Critical |
| Unique combat appearance for every weapon | **Accept** | Critical |
| Unique firing and attack animations | **Accept** | Critical |
| Individual legendary evolution for every eligible weapon | **Accept** | Critical |
| Unique legendary artwork | **Accept** | High |
| Unique monster models and silhouettes | **Accept** | Critical |
| Individual monster movement and attack animations | **Accept** | Critical |
| Individual death animations | **Accept** | High |
| Unique weapon sound identities | **Accept** | High |
| Unique legendary sound effects | **Accept** | High |
| Completely independent animation rigs for every creature | **Reject** | Unnecessary overhead |
| Five completely separate models for every weapon tier | **Reject** | Poor return on development time |
| Multiple legendary evolution branches immediately | **Defer** | Future expansion |
| Increase weapon count beyond 72 now | **Reject** | Improve existing weapons first |
| Replace Phaser 4 | **Reject** | Current engine is suitable |
| Premium Blender-rendered sprite pipeline | **Accept** | Critical |
| Full native real-time 3D conversion | **Reject** | Excessive performance and development cost |

My overall direction would be original military science fiction with industrial machinery, alien biology, experimental technology and increasingly spectacular late-game equipment.

---

## 3. Weapon artwork overhaul

### Every weapon should have a visual identity

A player should be able to recognise a weapon without reading its name.

Every weapon would receive the following.

| Asset | Purpose |
|---|---|
| Detailed illustrated icon | Shop, inventory and rewards |
| Transparent equipment render | Armoury and inspection screen |
| Combat model | Visible around the marine |
| Firing animation | Mechanical movement and recoil |
| Attack effect | Projectile, beam, slash or deployment |
| Impact effect | Enemy or terrain contact |
| Legendary model | Visually transformed weapon |
| Legendary icon | Immediately recognisable upgrade |
| Legendary attack effect | Signature evolved ability |
| Audio identity | Distinct firing and impact sound |

#### Recommended production quality

| Asset | Recommended resolution |
|---|---:|
| Original weapon artwork | 2048 × 2048 |
| Armoury artwork | 1024 × 1024 |
| Shop and inventory icons | 256 × 256 |
| Standard combat weapon frames | 128 × 128 |
| Large combat weapon frames | 256 × 256 |
| Legendary effects | 256–512 px |
| Major explosions | 512–1024 px |

These are source and atlas targets. Runtime assets should be selected according to actual display size and device capability.

#### Weapon tier appearance

I recommend two principal models per eligible weapon, supported by modular visual upgrades.

| Tier | Rarity | Appearance |
|---|---|---|
| I | Common | Standard military equipment |
| II | Improved | Reinforced components and coloured markings |
| III | Rare | Additional attachments and illuminated mechanisms |
| IV | Epic | Advanced components, exposed energy systems |
| V | Legendary | Transformed body, unique animation and ability |

This provides obvious visual progression without requiring 360 completely independent weapon models.

Legendary weapons should have recognisable physical changes, such as opening barrels, floating capacitors, rotating chambers, alien growths, folding blades and magnetic stabilisers.

A simple gold outline would be insufficient.

---

## 4. Legendary evolution system


Every weapon capable of reaching Tier V should receive **one individually designed legendary evolution**.

The player can preview that evolution from the beginning of the run.

#### Evolution requirements

- Reach Tier IV.
- Obtain a matching Tier IV weapon and merge it, or purchase the final Tune upgrade.
- Preserve the existing progression gates initially.
- Transform into the named legendary weapon.
- Retain existing equipment, upgrades, family bonuses and compatible effects.

The Marine's starting Marauder AR should also be eligible.

Event Horizon should remain a special earned weapon. Auxiliary Drone should receive its own evolved form through its associated transformation or engineering progression.

Neither should enter the ordinary shop pool.

#### Legendary presentation

When the player completes an evolution:

- The weapon transforms on screen.
- Its new name appears.
- A short signature sound plays.
- An animated comparison shows the new ability.
- The weapon icon changes permanently for that run.
- The discovery is recorded in the Codex.
- The player can skip or shorten the presentation.

---

## 5. Approved evolution designs

Use the following designs as the starting point for implementation and balance testing.

### Ballistic and military weapons

| Base weapon | Legendary evolution | Signature ability |
|---|---|---|
| Bastion Service Rifle | **Last Authority** | Every fifth hit fires an armour-piercing execution round |
| Marauder AR | **Warpath** | Sustained fire builds a second alternating stream of bullets |
| Scattergun | **Thunderclap** | Close-range hits produce a directional shockwave |
| Bolt Carbine | **Dead Reckoning** | Bolts ricochet towards wounded enemies |
| Bulwark Rotary Cannon | **Iron Tempest** | Spools into alternating twin rotary barrels |
| Railspike | **Godbreaker** | Leaves a temporary damaging electromagnetic trail |
| Injector Carbine | **Lifeline** | Marked enemy deaths release limited healing pulses |
| Flechette Rail | **Shatterline** | Piercing rounds fragment behind struck enemies |
| Breach Pistol | **Last Word** | Periodically fires a high-damage expanding round |
| Pulse Driver | **Aftershock** | Impact produces a delayed second pressure wave |

### Energy, electrical and experimental weapons

| Base weapon | Legendary evolution | Signature ability |
|---|---|---|
| Arc Carbine | **Chain Reaction** | Chained enemies become temporary electrical conductors |
| Tesla Coil | **Tempest Engine** | Periodically discharges a circular lightning storm |
| Event Horizon | **Singularity Core** | Collapsing gravity wells implode and release stored energy |
| Storm Coil Beam | **Heaven's Current** | Splits into branching electrical beams |
| Fission Lance | **Critical Mass** | Repeated hits trigger a controlled fission burst |
| Ion Net | **Faraday Cage** | Creates an electrified containment field |
| Wisp Battery | **Ghost Reactor** | Releases autonomous wisps that pursue marked targets |
| Thunderhead | **Supercell** | Calls delayed lightning onto recent impact locations |
| Storm Chaser | **Ball Lightning** | Launches travelling electrical spheres |
| Shock Web | **Blackout** | Connected targets periodically discharge into their neighbours |
| Voltage Driver | **Overload** | Repeated hits charge a target until it detonates |
| Solstice | **Binary Star** | Generates two converging energy streams |
| Shard Battery | **Prism Array** | Redirects fragments between nearby enemies |

### Explosive and heavy weapons

| Base weapon | Legendary evolution | Signature ability |
|---|---|---|
| Grenade Tube | **Rolling Thunder** | Grenades bounce before releasing secondary charges |
| Seeker Swarm | **Black Squadron** | Missiles divide into smaller pursuit rockets |
| Cryo Mortar | **Absolute Zero** | Creates expanding freezing impact zones |
| Bunker Buster | **Planet Cracker** | Penetrates its target before a directional explosion |
| Caustic Shell | **Dead Earth** | Leaves spreading corrosive pools |
| Meteor Rack | **Extinction Protocol** | Fires a staggered orbital bombardment |
| Concussion Drum | **Siege Engine** | Generates successive expanding pressure rings |
| Reactor Vent | **Meltdown** | Stores heat and periodically releases a radial eruption |

### Fire and thermal weapons

| Base weapon | Legendary evolution | Signature ability |
|---|---|---|
| Flamethrower | **Dragon's Breath** | Burning enemies leave short-lived fire trails |
| Emberlance | **Solar Flare** | Pierced enemies erupt after a delay |
| Cinder Fan | **Firestorm** | Overlapping flames form rotating fire pockets |
| Sunray | **Helios** | Sustained contact intensifies a focused solar beam |
| Torchline | **Scorched Earth** | Draws a persistent burning line through targets |

### Cryogenic weapons

| Base weapon | Legendary evolution | Signature ability |
|---|---|---|
| Cryo Lance | **Permafrost** | Shattered frozen enemies launch ice fragments |
| Hoarfrost Scatter | **Whiteout** | Concentrated pellet hits create miniature blizzards |
| Glacier Ward | **Ice Citadel** | Generates temporary defensive ice barriers |
| Cold Snap | **Deep Winter** | Periodically releases a rapidly expanding frost pulse |
| Frostbite Array | **Polar Vortex** | Pulls chilled enemies towards a freezing centre |
| Polar Beam | **Glacial Rift** | Leaves a damaging frozen fissure |
| Glacier Drill | **Icebreaker** | Accelerates through frozen targets and launches shards |
| Frost Wasp | **Arctic Swarm** | Summons returning crystalline projectiles |

### Toxic and biological weapons

| Base weapon | Legendary evolution | Signature ability |
|---|---|---|
| Corrosive Lobber | **Acid Rain** | Acid globules split into smaller corrosive droplets |
| Scourge Repeater | **Pandemic** | Defeated infected enemies transfer poison |
| Bile Lance | **Venomheart** | Piercing strikes amplify existing poison stacks |
| Brood Dart | **Parasite Queen** | Infected enemies release pursuing parasites |
| Needle Storm | **Black Thorn** | Embedded needles detonate together |
| Basilisk | **Medusa** | Concentrated venom temporarily immobilises ordinary enemies |
| Hive Cloud | **The Infestation** | Toxic clouds follow heavily infected enemies |
| Needle Choir | **Death Chorus** | Needles resonate between affected targets |
| Spore Mine | **Bloom of Ruin** | Detonations seed smaller proximity spores |

### Melee and orbital weapons

| Base weapon | Legendary evolution | Signature ability |
|---|---|---|
| Patrol Blade | **Vanguard** | Every third swing launches a cutting wave |
| Sawblade | **Meat Grinder** | Alternates between tight and expanded cutting orbits |
| Combat Knife | **Ghost Fang** | Executes sufficiently weakened ordinary enemies |
| Machete | **Reaper** | Consecutive kills temporarily increase swing speed |
| Fire Axe | **Infernal Cleaver** | Heavy strikes split the ground with fire |
| Shock Baton | **Judgement** | Charged strikes release a stunning electrical cone |
| Breaching Maul | **Earthshaker** | Creates delayed seismic eruptions |
| Plasma Saber | **Starfall** | Produces a second delayed plasma slash |
| Rime Cleaver | **Frost Reaver** | Frozen kills release circular shatter damage |
| Blight Scythe | **Pale Harvest** | Harvests poisoned enemies for limited temporary shields |
| Ice Pick | **Cold Blood** | Critical strikes against chilled enemies create piercing spikes |
| Arc Saw | **Lightning Disc** | Electrical arcs connect the blade to nearby targets |
| Sun Wheel | **Corona** | Leaves a rotating trail of solar fire |
| Winter Axe | **Ragnarok** | Every few strikes summon falling ice axes |
| Venom Shiv | **Widowmaker** | Concentrated poison converts into a powerful finishing strike |
| Thunder Pike | **Stormbreaker** | Thrusts call down lightning along their path |

### Deployable and support weapons

| Base weapon | Legendary evolution | Signature ability |
|---|---|---|
| Tether Harpoon | **Leviathan** | Links targets and pulls lighter enemies together |
| Sentry Stake | **Fortress** | Deploys an upgraded rotating defensive turret |
| Auxiliary Drone | **Valkyrie** | Gains a companion drone with complementary targeting |

The key design rule is that every evolution changes something meaningful about how the player uses the weapon.

---

## 6. Legendary weapon balancing

The biggest danger is making legendary equipment so powerful that late-game combat becomes trivial.

The current tier multipliers are already significant.

| Tier | Current damage multiplier | Proposed starting multiplier |
|---|---:|---:|
| I | 1.00× | 1.00× |
| II | 1.45× | 1.40× |
| III | 2.05× | 1.90× |
| IV | 2.65× | 2.40× |
| V | 3.30× | 2.80× plus unique evolution |

I recommend testing these proposed values against the current release before committing to the reduction.

The new signature abilities would provide the remainder of the power increase.

#### Balance targets

| Metric | Target |
|---|---:|
| Effective Tier V damage increase over Tier IV | 35–60% |
| First legendary in Quick Drop | Waves 6–8 |
| Typical legendary count entering final wave | 1–3 |
| Veteran players reaching final wave with a legendary | 80–95% |
| Simulated Veteran victory rate | 30–45% |
| Difference between class victory rates | Under 10 percentage points |

#### Mandatory safeguards

- Secondary explosions cannot recursively trigger infinite explosions.
- Chain lightning has a maximum number of targets.
- Healing and shields have individual cooldowns.
- Bosses resist crowd-control effects.
- Execution effects cannot instantly kill bosses.
- Summons have population limits.
- Damage-over-time effects have stacking limits.
- Persistent terrain effects have lifetime and area limits.
- Repeated legendary effects share sensible performance budgets.
- Duplicate legendary weapons receive tested stacking rules.

Every evolution should have a reason to choose it, including against bosses, crowds or particularly dangerous specialists.

---

## 7. Build synergies and equipment sets

Retain the existing weapon-family system and make its bonuses more interesting.

| Family | Two equipped | Four equipped |
|---|---|---|
| Ballistic | Improved firing speed | Periodic armour-piercing volley |
| Explosive | Larger blast radius | Controlled secondary explosions |
| Thermal | Increased burn duration | Burning enemies spread ignition |
| Cryo | Improved slowing | Frozen enemies shatter |
| Arc | Increased chain range | Periodic electrical discharge |
| Bio | Improved poison stacking | Poison transfers on death |
| Melee | Increased reach | Limited shield on consecutive kills |
| Mechanical | Faster deployment | Improved autonomous equipment |

Characters with only three slots should retain an attainable equivalent to the highest family bonus.

#### Cross-family synergies

These would encourage experimentation across weapon types.

| Combination | Interaction |
|---|---|
| Cryo + Ballistic | Frozen armour becomes vulnerable to physical impacts |
| Thermal + Bio | Ignites toxic clouds |
| Arc + Mechanical | Temporarily overcharges deployed equipment |
| Cryo + Explosive | Produces additional ice fragments |
| Melee + Arc | Creates charged melee strikes |
| Thermal + Explosive | Generates incendiary impact zones |
| Bio + Melee | Wounded enemies accumulate additional poison |
| Cryo + Thermal | Rapid temperature changes cause thermal shock |

I recommend starting with these eight interactions and balancing them before adding further combinations.

The inventory should explain exactly which bonuses are active and what another purchase would unlock.

---

## 8. Complete monster artwork overhaul

**Accept. This is equally important to the weapon overhaul.**

The current monster catalogue has enough underlying variety for the next development cycle. Its visual presentation needs to better communicate that variety.

The objective is for a player to recognise a monster's threat within a fraction of a second.

### Monster design language

| Monster category | Visual identity |
|---|---|
| Swarm enemies | Small aggressive silhouettes, multiple legs |
| Fast attackers | Lean bodies, pronounced claws, forward posture |
| Chargers | Heavy frontal armour, powerful hind legs |
| Ranged enemies | Visible projectile organs, opening armour plates |
| Exploders | Pulsating swollen body sections |
| Shield enemies | Broad protective carapaces and shield generators |
| Summoners | Large incubation chambers and egg sacs |
| Flying enemies | Visible wings, thrusters and ground shadows |
| Burrowers | Segmented bodies, drilling jaws and disturbed terrain |
| Corrupted Marines | Recognisable damaged military armour |
| Mechanical enemies | Heavy industrial mechanisms and exposed hydraulics |
| Psychic enemies | Floating limbs, energy distortions and glowing cores |
| Bosses | Large unique silhouettes and multiple damage states |

Enemies should remain recognisable in grayscale and during reduced-effects mode.

Colour alone should never determine what an enemy does.

---

## 9. Specialist monster redesign

All 16 current Vanguard specialists should receive dedicated visual identities and animation sets.

| Monster | Proposed appearance | Signature animation |
|---|---|---|
| Ravager | Muscular six-legged predator | Crouch and rapid acceleration |
| Lurker | Flattened burrowing creature | Disappears into disturbed ground |
| Spitter | Inflated acidic throat sacs | Throat expands before firing |
| Brute | Massive armoured charging beast | Scrapes the ground before rushing |
| Stalker | Long-legged, mantis-like hunter | Sideways stalking and pouncing |
| Broodmother | Large mobile incubation chamber | Opens its abdomen to release young |
| Leaper | Powerful oversized hind legs | Compresses before launching |
| Parasite | Small hooked biological creature | Lunges and attempts attachment |
| Shielder | Shield-shaped armoured shell | Opens protective energy plates |
| Screamer | Exposed resonating throat | Expands before releasing a sound wave |
| Mortar Beast | Heavy organic artillery creature | Anchors itself and raises its launcher |
| Hunter Drone | Damaged alien-machine hybrid | Banks while firing paired needles |
| Reflector | Faceted crystalline shell | Rotates reflective armour forward |
| Tunnel Worm | Segmented drilling creature | Burrows and erupts through terrain |
| Corrupted Sniper | Infected long-range marine | Kneels and locks its targeting laser |
| Exploder | Distended unstable organism | Pulses increasingly rapidly before rupture |

Give each specialist its own bestiary entry, encounter count, kill count and documented counterplay.

The current shared parent-species tracking can be retained for existing achievements.

---

## 10. Monster animation standards

The current four-frame specialist cycle should be replaced with purpose-specific animation clips.

| Animation | Standard monster | Elite | Boss |
|---|---:|---:|---:|
| Idle | 4–6 frames | 6–8 | 8–12 |
| Movement | 8–12 | 10–14 | 12–16 |
| Attack preparation | 4–6 | 6–10 | 8–14 |
| Attack | 4–8 | 6–10 | 8–16 |
| Recovery | 3–5 | 4–8 | 6–12 |
| Hit reaction | 2–3 | 3–4 | 4–6 |
| Death | 6–10 | 10–16 | 16–32 |

These are production targets. Stationary structures and other special entities would receive appropriate equivalents.

#### Additional improvements

- Independent animation timing to prevent synchronised swarms.
- Feet and body movement matched to actual travel speed.
- Directional attack preparation.
- Distinct turning animations for large enemies.
- Visible recoil for ranged attackers.
- Armour damage and exposed weak points.
- Correctly positioned ground shadows.
- Reduced animation detail for distant or heavily crowded enemies.
- Configurable screen shake, flashing and gore intensity.

Reuse compatible skeletons and animation tooling while giving each monster its own body, silhouette, timing, attack preparation and signature motion.

---

## 11. Boss and mini-boss overhaul

Bosses deserve a higher production standard than ordinary monsters.

Each major boss should receive:

- Dedicated Blender model.
- Unique introduction.
- Custom combat animation set.
- Individual projectile artwork.
- Distinct attack sounds.
- Three clearly communicated combat phases.
- Visible armour deterioration.
- Unique death sequence.
- Dedicated Codex artwork.
- Signature artifact reward opportunities.

#### Proposed boss identities

| Boss | Combat identity |
|---|---|
| Brood Warden | Controls territory through nests and coordinated attacks |
| Rift Stalker | Teleports, flanks and executes marked diving attacks |
| Synapse Herald | Links enemies and creates psychic danger zones |
| Assembly Prime | Reconfigures mechanical weapons and deploys machinery |
| Storm Regent | Controls electrical lanes and rotating lightning patterns |
| Abomination Prime | Aggressive charging and ground-smashing predator |
| The Choir | Coordinated attack patterns and overlapping sound waves |
| Foundry Sovereign | Industrial artillery, forge hazards and reinforced drones |
| Bastion Eater | Multi-stage siege creature that reshapes the battlefield |

#### Boss combat targets

| Encounter | Intended duration with an appropriate build |
|---|---:|
| Elite | 5–12 seconds |
| Mini-boss | 15–30 seconds |
| Quick Drop final boss | 35–60 seconds |
| Campaign act boss | 45–90 seconds |
| Final campaign boss | 75–120 seconds |

These should be validated separately by difficulty and character.

Boss difficulty should come primarily from movement, attack combinations, positioning and decision-making. Excessive health is a poor substitute for those mechanics.

---

## 12. Death animations, explosions and effects

Weapons should visibly affect enemies in different ways.

| Damage type | Proposed death effect |
|---|---|
| Ballistic | Directional knockback, armour fragments and collapse |
| Explosive | Blast displacement, debris and smoke |
| Thermal | Burning disintegration and embers |
| Cryogenic | Freezing followed by crystalline shattering |
| Electrical | Electrical overload and short-lived arcing |
| Toxic | Biological collapse and dissipating vapour |
| Melee | Directional impact and severed armour components |
| Gravity | Compression followed by implosion |

Specialised mechanical enemies should produce sparks, hydraulic fluid and metal debris. Biological enemies should have appropriate organic effects.

#### Performance protection

The previous kill-related lag makes this particularly important.

- Preload frequently used death animations.
- Pool particle systems and corpse sprites.
- Avoid creating new textures during combat.
- Limit simultaneous high-detail death sequences.
- Combine repeated explosions where appropriate.
- Avoid expensive per-enemy real-time lighting.
- Scale visual effects independently from enemy density.
- Preserve damage calculations when effects are reduced.

A powerful legendary build should continue to feel smooth when it kills dozens of monsters simultaneously.

---

## 13. Projectile and combat readability

Keep the existing configurable enemy projectile glow and expand its usefulness.

| Threat | Visual treatment |
|---|---|
| Standard enemy projectile | Bright core with red outline |
| Heavy projectile | Larger core with a distinct trailing shape |
| Sniper | Thin targeting line followed by a bright shot |
| Homing projectile | Pulsating outline and curved trail |
| Mortar | Landing indicator with shrinking countdown ring |
| Charging monster | Directional warning and physical wind-up |
| Exploding enemy | Expanding danger radius |
| Boss attack | Distinct warning shape and audio cue |

Player legendary effects must never obscure incoming enemy projectiles.

I recommend the following rendering priority, from highest to lowest.

1. Player and critical damage warnings.
2. Enemy projectiles and imminent attack indicators.
3. Dangerous monsters and bosses.
4. Player weapons and projectiles.
5. Legendary effects and explosions.
6. Loot and environmental effects.
7. Terrain decoration.

The existing friendly projectile transparency setting should automatically reduce excessive legendary effects when selected.

---

## 14. Armoury, shop and Codex overhaul

Once the artwork exists, players should have somewhere to appreciate it.

### New Armoury

Every weapon should have a detailed inspection screen containing:

- Large weapon render.
- Animated firing demonstration.
- Tier I–V comparison.
- Damage and attack speed.
- Effective range.
- Armour penetration.
- Damage type.
- Equipment family.
- Compatible perks and relics.
- Legendary evolution preview.
- Personal kill statistics.
- Highest tier reached.
- Best recorded run.

### New legendary collection

Introduce a permanent discovery collection.

Players could track:

- Weapons discovered.
- Legendary evolutions discovered.
- Victories with each weapon.
- Monsters encountered.
- Bosses defeated.
- Completed equipment families.
- Unlocked cosmetic weapon finishes.

This gives players additional reasons to return without introducing permanent combat advantages that undermine run balance.

### Shop improvements

Every weapon offer should display:

- Its unique artwork.
- Current and potential tier.
- Whether it can merge immediately.
- Its legendary evolution name.
- Relevant equipment synergies.
- Expected damage contribution.
- Any empty-slot bonus being sacrificed.
- Whether the player has previously discovered its evolution.

The same information should be accessible through mouse, keyboard and controller interaction.

---

## 15. Sound design overhaul

I recommend dedicated sound identities for every weapon and monster, built from reusable professionally mixed sound layers.

#### Weapons

- Mechanical firing sound.
- Energy or projectile sound.
- Impact sound.
- Heavy weapon recoil.
- Legendary activation.
- Distinct evolved firing sound.

#### Monsters

- Movement.
- Detection.
- Attack preparation.
- Attack execution.
- Damage response.
- Death.
- Special ability activation.

#### Audio mixing

- Prioritise dangerous enemy attack cues.
- Limit simultaneous repeated sounds.
- Reduce noise from high-speed weapons.
- Introduce subtle pitch variation.
- Separate weapon, enemy, music and interface volume controls.
- Add dedicated boss music and phase transitions.

The player should eventually recognise a charging Brute, a firing sniper or an advancing boss by sound alone.

---

## 16. Graphics and engine recommendation

### Keep Phaser 4 and expand Blender production

Retain the current technology stack.

| Technology | Responsibility |
|---|---|
| Phaser 4 | Gameplay, rendering, combat and input |
| Blender | Weapon models, monster models, character rigs and animation |
| Illustrated artwork | Inventory, reward cards, portraits and Codex |
| Texture atlases | Efficient delivery of animation frames |
| WebP | Compressed runtime artwork |
| Web Audio | Layered sound effects and adaptive mixing |
| SnackPack accounts | Permanent discoveries, statistics and cloud progress |

#### Graphics presets

| Setting | Performance | Balanced | High | Ultra |
|---|---|---|---|---|
| Combat resolution | 540p–720p | 1080p | Up to 1440p | Native up to 4K |
| Animation detail | Reduced | Standard | Full | Full |
| Shadows | Basic | Standard | Enhanced | Enhanced |
| Particles | Limited | Moderate | High | High |
| Artwork | Standard | HD | HD | Highest available |
| Death effects | Simplified | Standard | Full | Full |

I recommend making Balanced the initial default on untested hardware, with an automatic recommendation based on measured performance.

Native 4K should remain available. The previous software-rendered benchmarks demonstrate why it should not be assumed to run smoothly on every device.

#### Performance targets

- 60 FPS on suitable desktop hardware at 1080p.
- Stable 30 FPS minimum on supported lower-end configurations.
- Stress testing with 150, 250 and 400 simultaneous monsters.
- Stress testing with seven legendary weapons.
- Stress testing simultaneous chain reactions and mass deaths.
- No gameplay assets downloaded during an active attack.
- Load sector-specific assets between encounters.
- Preserve responsive input during the busiest boss encounters.

---

## 18. Estimated production scope

This is a substantial content expansion.

| Deliverable | Target |
|---|---:|
| Weapon identities | 72 |
| Standard weapon illustrations | 72 |
| Evolved weapon illustrations | Up to 72 |
| Individual evolution designs | 72 |
| Standard and evolved combat appearances | Up to 144 |
| Enemy definitions and specialist variants reviewed | 54 |
| Major boss identities | 9 |
| Monster animation clips | Approximately 300–450 |
| Weapon animation and effect sequences | Approximately 200–300 |
| Cross-family synergies | 8 |
| Graphics presets | 4 |
| Automated balance simulations | 5,000+ |

These are planning estimates. The enemy total includes structures and summoned entities, so their animation requirements will vary.

Retain original high-resolution source files and reproducible Blender production scripts for future expansions.

---

## 19. Deferred work

Deliberately leave these for a later release.

| Feature | Reason |
|---|---|
| Additional 30–50 weapons | Existing catalogue deserves individual treatment first |
| Two or three evolution branches per weapon | Would multiply the balance and artwork workload |
| Real-time 3D engine migration | Would disrupt the existing gameplay foundation |
| Weapon durability | Adds unnecessary inventory management |
| Random weapon affixes | Could obscure the new weapon identities |
| Permanent account-based damage upgrades | Complicates fair difficulty balancing |
| Multiplayer | Requires a separate technical roadmap |
| Trading and player marketplace | Unnecessary for the current progression |
| Paid legendary weapons | Would compromise combat balance |

After Ascendancy is established, branching evolutions would be my preferred next major progression feature.

For example, the Marauder AR could eventually evolve into either a sustained-fire suppression weapon or a precision armour-piercing weapon.
