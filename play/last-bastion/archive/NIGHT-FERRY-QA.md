# Night Ferry · Web candidate QA

Runtime web-3.0.0-night-ferry. This record describes the pre-merge candidate. [Plan](previous-plans/NIGHT-FERRY.md) · [Release notes](../RELEASE-NOTES.md) · [Simulation record](../performance-reports/night-ferry.json)

## Automated evidence

- Full website Last Bastion verification passed all four lanes before the final objective correction. This included 85 browser journeys and 31 desktop host tests. A separate warmed-ferry test was added during this run.
- Final dev verification passed 1,991 unit tests across 327 files, content inventory, image, combat boundary and UI audits, type checking, published build verification for 30 outputs, smoke and offline checks. All 463 local references resolved. The site JavaScript and atomic offline cache check passed for 123 files.
- Nine focused browser journeys passed on the final build. Coverage included the Daily menu, sound settings, minimum viewport, offline startup, Expedition resume, convoy, Custom to Long Drop, Night Ferry and a warmed offline escort reload. The offline test waits for combat initialization. An earlier screenshot taken at canvas creation still showed the loader.
- Reviewed menu, deployment, escort and manifest at 960×540 and the route at 1440×900. Reviewed focus, legibility and reduced motion. The local Chromium startup sample before final polish reached asset quiet at 367 ms for title and 2,849 ms for combat. These measurements exclude public network conditions and do not establish sustained frame rate or battery life.
- Content inventory counted five heroes, 72 weapons, 38 enemy catalogue entries including summons and props, 160 items, 72 relics and 36 artifacts. Night Ferry recombines existing combat and art. Ten fleet operations now include the new route.
- Save tests cover schema 17, preservation of other modes and settings, failed writes, all 16 ferry choice patterns for three guardians, optional records, failed extraction credit prevention, cosmetic eligibility and retries. No new account data or billing. No live user save was modified.

## Combat findings

The first refit trial exposed a second-stop mini-boss spike. Moving it later helped. A subsequent Veteran trial exposed objective bypasses. An ordinary timer could grant a win before cargo collection. The final ferry rules require objective completion, reserve space around cargo and terminals and lower ordinary pressure in objective encounters. The bot now pursues cargo and channel terminals. Its audit rejects any victory with an unfinished objective. Legacy operations keep their old rules.

| Pilot | Recruit rescue / 50 | Recruit refit / 50 | Veteran rescue / 20 |
| --- | ---: | ---: | ---: |
| Marine | 34 | 34 | 9 |
| Medic | 40 | 47 | 13 |
| Scout | 42 | 38 | 10 |
| Assault | 46 | 39 | 18 |
| Tactician | 31 | 43 | 6 |

No timeouts in these 600 samples. Veteran Scout and Tactician previously cleared zero of 20 each. Preserving second weapons for support pilots and the Scout shield through Veteran on the ferry helped. Tactician still struggled against champions. These are deterministic simulations without optional service stops, not player win rates. Check the gap manually before broader tuning.

From dev, set LB_TRIAL to standard and LB_OFFSET to 100. Run node scripts/audit-exodus.mjs 50 once with LB_FERRY set to rescue and once with supply. For Veteran set LB_LEVEL to 1 and LB_FERRY to rescue and run 20 seeds. Leave LB_MIX and LB_LEGACY unset.

## Original handoff checklist

Use the [current plan](../CURRENT-PLAN.md) for remaining work.

1. Preview the branch with the website static server. Use /play/last-bastion/?exodus=1&operation=ferry on a disposable profile. Verify first-run discovery, refits, all three transmissions and Dawn. Check physical controller focus, long-session performance, audio levels, and another desktop browser. Run the five-person trial in the plan.
2. Use an exported pre-update test profile to resume a campaign and check account sync across two browsers. Keep a backup before testing rollback. An old bundle cannot understand an active Night Ferry run.
3. After approval, check the website branch against current main, including the shared cache version. Merge the complete game, assets and worker together. Verify the live Arcade tile, About link, guest resume, fresh and returning caches and a previously visited offline fight. Never promise offline access to uncached themes.
4. Look for repeat attempts and feedback about the first loss. The existing monitor can miss starts. Do not infer retention from page views. Defer stores and monetisation until the web playtest and touch feasibility review.
