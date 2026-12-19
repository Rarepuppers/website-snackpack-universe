# Last Bastion · Post-Exodus playtest plan

[Play Exodus](https://www.snackpackuniverse.com/play/last-bastion/?exodus=1) · [Release notes](RELEASE-NOTES.md) · [Archived plans](archive/README.md)

**Exodus is live.** The [14-phase release record](archive/previous-plans/EXODUS.md) covers the sample, expansion, verification and deployment. The public game is still at the Exodus balance settings. Everything below is proposed for playtesting. No tuning or new content has shipped with this document.

## 1. Make Scout survivable in the first two sectors

Start with a two-point rechargeable shield for Scout in Recruit Campaign only. Keep eight health, Arc Carbine, the support weapon, dash distance, Slipstream and current damage. Use the existing three-second recharge delay and 0.8 points per second. Show the shield breaking and refilling, including a shape change for players who cannot distinguish the colours. Give players a reason to dash into open space and circle back while Slipstream is active.

### Evidence from the released simulation

| Loadout | Wins on seeds 1–24 | Wins on seeds 25–100 | Wins in 100 | Losses to sector 1 or 2 Horde in 100 |
| --- | ---: | ---: | ---: | ---: |
| Marine, current | 19 | 64 | 83 | 4 |
| Scout, current | 11 | 20 | 31 | 43 |
| Scout, one shield point | 14 | 33 | 47 | 27 |
| Scout, two shield points | 16 | 41 | 57 | 22 |

The first 24 seeds also gave 11 clears with nine health and 10 with dash invulnerability extended from 0.22 to 0.34 seconds. Only the shield experiments advanced to the second set. Two points prevented about half the early Horde losses in aggregate. A 26-point completion gap to Marine remains. These are simulated outcomes for one route and movement policy. They cannot predict human win rates or establish that every pilot needs a buff.

To reproduce, use [the Exodus audit](dev/scripts/audit-exodus.mjs) from dev with node scripts/audit-exodus.mjs 100 at 249d51ae. Run the cautious policy on a fresh fleet for each seed, alternating rescue and guns and always taking Horde, Champion and Boss. Count 24 cleared fights as a win and defeats with zero or three cleared as early Horde losses. The trials substituted only maxShield in [Scout's definition](dev/src/game/hero/scout.ts) in memory for the audit. The health and dash trials each changed just one property. No timeouts in these samples. The original four-seed results remain in the archive.

- [ ] Recheck all five pilots on 100 new matched seeds with both the current policy and one that dashes proactively. Include alternate routes, shop use, fresh fleets and upgraded HQ. Record damage source, time surrounded, shield uptime, time to first upgrade, kills per minute and guardian clear times.
- [ ] Compare live Scout and shield Scout in Outer Colony and Military Stronghold with human players. Ask where they felt trapped and whether they could see a safe landing. Aim to halve early Horde losses while keeping the need to move. Check that standing still cannot sustain the shield.
- [ ] If crowd contact still dominates, test one clear escape lane at the first reinforcement and stagger the next group. If ranged fire dominates, improve projectile contrast and spawn warnings. Change one variable per pass. Keep later bosses intact unless their own results warrant a change.
- [ ] Verify old saves, shield carryover and reloads, controller input, account sync, reduced motion and colour settings. Compare unchanged Daily seeds, Expedition, Quick Drop and higher threats. Preserve the old rules for in-progress runs.

## 2. Give distress calls consequences players can recognise

The 48 regional stories currently share choices and six specialist roles. Prototype three linked events across the first two sectors before commissioning more scenes. Every option should show its immediate cost, hint at the future consequence and permit declining the risk.

- [ ] **Silent convoy.** Escort a slow transport under fire to gain a mechanic, or strip it for scrap. A rescued mechanic can reopen a wrecked workshop in Military Stronghold.
- [ ] **Counterfeit beacon.** Spend a scan to expose a Fallen ambush, turn its guns on the next Horde, or risk the decoy for a relic. A rescued radio operator can identify the signal.
- [ ] **Quarantine.** Divert medical supplies to save the crew or seal the pod for research. Have the same crew call back later with help or a containment emergency.
- [ ] Track story identity and choice type separately. Avoid consecutive repeats, weight offers by fleet state and give a follow-up priority over unrelated filler. Check that all six endings remain reachable. Ask testers to name one delayed consequence without prompting.

## 3. Give the campaign a midpoint and a visible destination

- [ ] Retain the eight-sector spine. Trial a choice of Frozen Relay or Industrial Foundry first after sector two. The first restores radar or unlocks repairs. The second grows harder while the fleet is away. Show the trade before committing and save both the route and its consequences.
- [ ] At sector four show a fleet report with survivors, defence, research and contamination. Let the player choose one rescue, fortification or research priority. Reflect it in the final siege with an allied ship, working guns or a cure objective.
- [ ] Give spoiler-light ending clues in the archive and explain the decisive choice after the finale. Test all ending priorities, including irreversible decisions. Keep research, cores and marks legible at the debrief.

## 4. Make a second run worth starting

- [ ] Offer two optional contracts at launch, such as extracting civilians without losing a transport or defeating a champion with a light weapon. Reward new starting choices, pilot stories and cosmetics. Keep permanent damage growth capped.
- [ ] Rotate encounter orders, fleet constraints and champion pairings in Weekly. Keep a shared seed and equal starting resources. Show the previous best route and a one-click retry.
- [ ] Test a second campaign with the same pilot. Look for a different build, at least one different tactical decision and a reason to pursue another ending. Measure repeat starts and abandoned sectors alongside completion.

## Release decision

Start with the Scout test and one linked rescue. Expand only after reviewing results. Preserve Phaser 4, guest and account separation, existing progression and the [QA procedures](QA-READINESS.md). Physical controller play, signed-in cloud sync, real-device performance and human full-run balance remain open. The [Reforged](archive/previous-plans/REFORGED.md) and [Ascendancy](archive/previous-plans/ASCENDANCY.md) records retain earlier production and device caveats.
