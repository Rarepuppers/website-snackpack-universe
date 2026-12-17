# Last Bastion · Current plan

Updated 17 December 2026. [Play the live browser release](https://www.snackpackuniverse.com/play/last-bastion/) · [Release notes](RELEASE-NOTES.md) · [Archive](archive/README.md)

The three-act campaign and revised Quick Drop share one active work list. Keep Daily and existing Expedition saves on their own encounter rules.

## Quick Drop · 17 December playtest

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
