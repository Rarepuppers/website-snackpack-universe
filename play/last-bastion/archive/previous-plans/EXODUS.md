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

[Enter the command deck](https://www.snackpackuniverse.com/play/last-bastion/?exodus=1) · [Release notes](../../RELEASE-NOTES.md)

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

## Publication

[Release 249d51ae](https://github.com/Rarepuppers/website-snackpack-universe/commit/249d51ae) shipped to Cloudflare. [Website checks](https://github.com/Rarepuppers/website-snackpack-universe/actions/runs/50465221443) passed after a retry for browser and 4K timeouts. A clean production browser opened the command deck and entered the first Horde. The cache held 253 files and the codex showed 72 Legends. The shortcut returned 301 and the game returned 200. See the [current plan](../../CURRENT-PLAN.md) for outstanding playtests.
