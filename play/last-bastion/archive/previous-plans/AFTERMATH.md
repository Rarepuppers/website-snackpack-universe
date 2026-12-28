# Last Bastion · Aftermath

[Play Aftermath](https://www.snackpackuniverse.com/play/last-bastion/?exodus=1) · [Release notes](../../RELEASE-NOTES.md) · [Exodus release record](EXODUS.md) · [QA guide](../../QA-READINESS.md)

## Release scope

Aftermath keeps the Phaser 4 game, schema 17 profiles and the existing game address. New operations have an Aftermath marker. A saved Exodus operation without the marker retains its original campaign rules. Daily, Quick Drop and Expedition do not receive the new campaign modifiers.

### 1. Combat

- [x] Give Scout two rechargeable shield points in fresh Recruit campaigns. Preserve eight health, Arc Carbine, Slipstream, dash and damage. Show broken, partial and full shapes alongside the existing fill. Carry fractional charges through checkpoints.
- [x] Stagger opening reinforcements and leave the south edge free of new spawns for seven seconds in the first two Recruit Hordes. Signal the opening in the HUD. Strengthen enemy projectile outlines while respecting the disabled glow setting.
- [x] Test Tactician's control weapon and three support options. Limit the accelerated Event Horizon cooldown to opening Recruit Hordes. Select Marauder AR for new Recruit campaigns with the default kit.
- [x] Exercise all five pilots, both movement policies, upgraded HQ, shops, different routes and Veteran. Retain damage source, weapon damage, encounter losses, crowded time, shield uptime, kills, time to level two and guardian times in the audit.

### 2. Linked rescue and event variety

- [x] Start with Silent Convoy. Towing the transport commits the first field battle to Escort. A victory reopens Inez’s workshop at the stronghold. Salvaging pays once instead.
- [x] Add Counterfeit Beacon, Quarantine and Last Ferry. Use the signal officer or a sample to steal orders, or risk a relic ambush. Pay health to rescue the patients or face a containment decision. Trade fuel for a late passenger or cargo delivery.
- [x] Show the price and a free pass on optional signals. Prioritise follow-ups before the next regional dispatch. Track incident names, previous order and role separately. Choose missing specialists according to health, defence and research. Avoid consecutive specialist and champion repeats while preserving player choice.

### 3. Campaign

- [x] After Military Stronghold, choose radar and hidden stops or post-guardian repairs. Save both the order and the additional threat level at the delayed station.
- [x] Report the fleet after four sectors. Rescue brings eight passengers and reduces ordinary siege pressure by 25%. Fortify restores a battery and cuts siege health by 20% before the existing minimum. Cure adds a sample and weakens the final guardian with three samples. Effects use existing combat systems and command deck messages.
- [x] Keep the six ending priorities, archive clues, reactor warning and a debrief explaining the decisive condition. Show fleet currency earned, lead weapons, incoming damage and route.

### 4. Replay

- [x] Deliver Lifeline and Light touch, two alternate weapons, five pilot logs, two livery colours and the Courier and Field lab choices. Keep new rewards horizontal. Track starts, same-seed retries, clears and extractions in the fleet profile.
- [x] Rotate Weekly schedules, champion pairs and three rules. Fix pilot, threat, perk and starting weapon. Exclude research projects and mastery. Keep the best route for the week. Retry from the debrief or deployment page.
- [x] Compare two accelerated Marine campaigns with opposite crossing orders, different starting weapons and different siege priorities. Exercise the weekly retry, a custom weapon, Long Drop, Ironman interruption and the original save paths.

## Verification and balance

[Simulation results](../../performance-reports/aftermath.json) use 100 matched fresh Recruit seeds per pilot per policy, 101–200. Wins require all 24 contacts. Early losses count only the first two Horde contacts. The standard route alternates rescue and batteries, passes side channels, visits the relay first and chooses Rescue. These are automated samples, not player completion predictions.

| Pilot | Cautious wins | Early Horde losses | Earlier dash wins | Early Horde losses with earlier dash |
| --- | ---: | ---: | ---: | ---: |
| Marine | 83 | 8 | 72 | 20 |
| Medic | 95 | 2 | 96 | 2 |
| Scout | 50 | 22 | 56 | 13 |
| Assault | 81 | 10 | 69 | 19 |
| Tactician | 63 | 29 | 56 | 31 |

No timeouts in the 1,000 primary runs. Legacy Scout on the same seeds cleared 32 and lost 40 in opening Hordes. The complete update changed both combat and campaign choices. The cautious reduction was 45%, short of the 50% target. Scout standing still with no dash lost all 20 early. Tactician cleared 51 with the Arc Carbine, 56 with the Service Rifle and 63 with the Marauder AR in development trials. Human feedback should guide further adjustments.

A separate mixed-route check used seeds 101–120 per pilot with fresh and upgraded fleets plus shops. Recruit cleared 39 of 100. Veteran cleared 9 of 100, with zero clears for Scout and Tactician and four Medic simulations timing out at the Brood Warden. Those timeouts count as incomplete. The bot can struggle to switch targets and pursue guardians. Check Veteran manually before changing higher difficulty rules.

Run from dev with LB_TRIAL set to standard or proactive and LB_OFFSET set to 100, then run node scripts/audit-exodus.mjs 100. For mixed routes set LB_MIX to 1 and use 20 seeds. LB_LEVEL=1 selects Veteran. LB_LEGACY=1 and LB_PILOT=scout reproduce the legacy comparison. The stationary control used zero movement and no evasive input. Crowded time counts combat ticks with three enemies within three metres. Shield uptime counts any positive charge. Median first level time covers only opening contacts that gained a level. Guardian times include victories only.

The 1,986 unit tests and 87 browser journeys passed locally. Two accelerated Marine runs covered 48 fights and reached A New Dawn and Reclamation. Scene tests force kills and timer expiry to exercise transitions. Run node scripts/check-exodus.mjs --full --repeat --scout and node scripts/check-exodus.mjs --profile. The latter uses a mock account and simulated controller. All 30 build outputs matched. Smoke and offline checks covered 90 review routes and 463 local asset references. Cache version 2026-12-19-aftermath-1 removes the obsolete Campaign.js chunk. Run node scripts/check-ascendancy-cache.mjs --live after deployment to verify the menu, Horde, cache and 72 Legends.

## Human playtest still needed

- [ ] Play Scout in Outer Colony and Military Stronghold. Compare early pressure, landing space, recharge readability and survival while moving. Check whether Tactician's first two Hordes still feel crowded.
- [ ] Check a physical controller, a real signed-in sync across devices and performance on lower-end hardware. Simulated inputs and a mock linked profile cover the browser paths.
- [ ] Ask players to recall a delayed consequence, describe why their ending occurred and choose a different strategy on a second run. Review the local archive for extractions and retry counts. No external player analytics were added.

## Original design evidence

### Pre-Aftermath simulation

| Loadout | Wins on seeds 1–24 | Wins on seeds 25–100 | Wins in 100 | Losses to sector 1 or 2 Horde in 100 |
| --- | ---: | ---: | ---: | ---: |
| Marine, current | 19 | 64 | 83 | 4 |
| Scout, current | 11 | 20 | 31 | 43 |
| Scout, one shield point | 14 | 33 | 47 | 27 |
| Scout, two shield points | 16 | 41 | 57 | 22 |

The first 24 seeds also gave 11 clears with nine health and 10 with dash invulnerability extended from 0.22 to 0.34 seconds. Only the shield experiments advanced to the second set. Two points prevented about half the early Horde losses in aggregate. A 26-point completion gap to Marine remains. These are simulated outcomes for one route and movement policy. They cannot predict human win rates or establish that every pilot needs a buff.

To reproduce, use [the Exodus audit](../../dev/scripts/audit-exodus.mjs) from dev with node scripts/audit-exodus.mjs 100 at 249d51ae. Run the cautious policy on a fresh fleet for each seed, alternating rescue and guns and always taking Horde, Champion and Boss. Count 24 cleared fights as a win and defeats with zero or three cleared as early Horde losses. The trials substituted only maxShield in [Scout's definition](../../dev/src/game/hero/scout.ts) in memory for the audit. The health and dash trials each changed just one property. No timeouts in these samples. The original four-seed results remain in the archive.
