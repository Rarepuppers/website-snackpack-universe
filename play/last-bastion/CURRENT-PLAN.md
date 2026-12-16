# Last Bastion · Current plan

Updated 16 December 2026. [Play the live browser release](https://www.snackpackuniverse.com/play/last-bastion/) · [Release notes](RELEASE-NOTES.md) · [Archive](archive/README.md)

The three-act campaign is live. The next decision is which issues to fix after observing players. Use this file as the only active work list.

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
