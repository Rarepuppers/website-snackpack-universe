# Last Bastion · 16 December 2026

Browser build web-2026.12.16-convoy. Phaser 4.1.0, save schema 17. Keep the playable URL on www so guest saves and Arcade sessions remain on the same origin.

## What changed

- Recovered the November fixes to transactions, Expedition inventory, failed writes, controls, records, audio, shops, event results and boss payouts. Kept the newer website analytics and touch notice. Preserved the game's simulation format.
- New illustrated home, Arcade icon, social card and mode selection. The Blender source for the Bastion Perimeter floor is dev/scripts/render-deck.py. The original splash illustration and runtime derivative are dev/src/game/assets/siege.png and siege.webp. Existing regional artwork and original title masters are retained.
- A new campaign saves its first map. Resume goes directly to the chart. Quick and Daily runs keep their selected crew in the run URL when a campaign is active.
- The game uses the existing Arcade sign-in. Starts and wins contribute to the signed-in profile. Wins unlock Held the line at one and Bastion pilot at three. The existing Arcade event rate limits apply. These are personal records.
- Cloud saves require a separate opt-in. Link progress compares guest and server copies, then uses a session-specific device slot. Uploads run on game page transitions. Use Cloud saves to pull on a second device. A conflicting revision requires an explicit choice. Server and device retain recovery copies. No balance addition or settings transfer. Signing out hides linked data. Export first before signing out offline because a new session needs a cloud copy or a file to recover pending progress.
- The experimental landscape deck is isolated to the combat review URL ?screen=game&touch=1. Keep the keyboard and controller notice until phone playthroughs pass.

## Three-act convoy release

- New runs save chartVersion 2. Unversioned saves retain their former IDs, terrain, prices and budgets. Do not change the seeded layout or draw order of either version after publication. Use a new version for future topology changes.
- Breakout, Severance and Final Approach cover six sectors plus one gate. Each act has a different region pool. Gold lines show the next fork. Depot distance counts stops after the selected destination. The map identifies depots, liberation markets, elites and the final contact outside the normal scouting horizon. Scouting perks reveal other stops and objective details.
- Ordinary combat uses total budgets of 140, 200, 270, 340, 415 and 510. Special escorts keep their prior budgets. Regional substitutions preserve role and threat cost. Depot and cache credit equals 16 XP per sector number. Liberation awards 10 XP per sector number. Repair costs 12 plus three per sector before the shop multiplier. The Black Market has no repairs.
- Generate the eight convoy deck frames from dev with Blender 4.5 in background mode using scripts/render-convoy.py. The generated atlas is src/game/assets/convoy-deck.webp. Corner trim, coloured wall insets and floor shadows are drawn by ArenaRenderer without changing collision. Legacy sources remain available.
- From dev run npm test, node scripts/project-campaign.mjs and node scripts/simulate-route.mjs. The 10,000-seed test checks every route for connected exits, three or more forks and consecutive danger. Projections cover 58,838 routes per tier. Projected entry levels span 10–17 on Standard, with 529 of 1,000 maps above a four-level spread. Actual gear, route preferences and playing skill need player sessions.
- Simulated Medic with Veteran cleared Hive on seed 1, Containment on 3 and Foundry on 5. The policy skips peaceful events. Quick Drop cleared with all five starters and the fixed Daily cleared. These runs establish reachability. For a fresh browser test use ?screen=map&mapseed=2 in an isolated profile. Adding &chart=1 selects the older map generator.

## Earlier convoy iteration

- Expedition now shows seven played stops, including the gate. Drag, M for whole map, C for center, I for Comms. The 2172 × 724 master in art/concepts/convoy-crossing-v1.png was generated for this game. Encode with ffmpeg -i convoy-crossing-v1.png -frames:v 1 -c:v libwebp -quality 88 convoy-crossing-v1.webp. The runtime source lives in dev/src/game/assets.
- Existing charts and the introductory mission retain Bastion Eater. After the first Standard win, new charts select a region by seed and store it in the save. Ambush decisions, pending drafts, stored kits, event buffs, armour and bonus lifesteal persist. All new save fields are optional. Keep the Worker schema check at 17.
- Command Marks now pay at stops 1, 2, 4 and 6 plus victory and threat bonuses. No payout for abandonment. A win or ten completed stages allows one free Assault or Tactician clearance from the Armory. A victory unlocks that hero's veteran colour finish. Existing saves with wins qualify for clearance immediately. Suit unlocks use new victories.
- The Medic and Tactician retain their signature starters. Their selected alternate gets priority in a compatible chest. Solo Event Horizon has an eight-second base interval. A four-second trial gave median early scrap of 20. Nine seconds failed to finish 25 scripted starts. Eight seconds reached a win and gave median scrap of six. The regression check compares against Marine and Scout and caps the median at six.
- On the previous generator, across 1,000 regional maps per tier, 26,160 paths per tier reached the finale. Each tier had 334 Choir, 333 Foundry and 333 Eater maps. The projected level gap exceeded four on 724 Standard, 728 Elite and 759 Rapid maps. The model excludes free gear, variable event rewards and actual steering. Test low-income routes with players before adding catch-up XP.
- In the previous simulator, Medic completed containment on seed 3, hive on 4 and foundry on 17. Quick wins used Marine, Medic and Assault seed 1, Tactician seed 3 and Scout seed 5. The fixed Daily also cleared. The bot uses Veteran and skips peaceful event nodes. These are reachability checks.
- Open the hangar with H or the top face button on the controller. Select any of the five suits for practice. The training arena ignores the Armory starter and does not credit the Arcade, bestiary, progression or records. The hangar and veteran portraits use the original generated five-column sheet at art/concepts/veteran-suits-v1.png. Its WebP derivative was encoded at quality 90. Combat retains the existing animated sprites and applies role-specific trims. Helmets are part of each suit.
- The gear panel previews equipped and reserved counts, compatibility and merge bonuses. Dense placement lists use compact rows. Each finale has a distinct sound and expanding ring treatment with reduced-flash handling.
- Production migration 0008_bastion.sql applied. Arcade Worker version 496f2d6e-fef9-4f33-b7f4-1a34686d1529 published with the existing bindings. The live catalog included both rewards and the signed-out save endpoint returned 401.

## Earlier siege build evidence

- 1,829 unit tests in 319 files. 50 Arcade Worker tests including SQLite revision, account isolation and deletion checks. Six Arcade hub screenshots across desktop and phone.
- 81 functional browser tests, then targeted reruns with three extra scenarios for two-device conflicts, first-map resume and touch controls. Browser account checks intercept the Worker and use synthetic sessions. No real Google login used.
- The published build check compared 28 outputs. Offline document validation found 426 local references with none missing. The warmed-cache browser test passed.
- Run node scripts/simulate-route.mjs from dev to exercise the production simulation with synthetic inputs at 50 ms steps. Seed 3 completed the eight-column Expedition via nodes 1, 3, 6, 8, 11, 15, 18 and 20 with state serialized and restored between encounters. The fixed 16 December Daily cleared. Ten waves cleared on seed 1 for Marine, Medic and Assault, 5 for Scout, 8 for Tactician with the Armory Arc Carbine. The bot struggled with the default Tactician. These results establish reachable wins, not human difficulty or device performance.

## Release and further testing

Keep the existing secrets and bindings. Check the guest upgrade path and two signed-in devices, account switching, offline conflicts and profile deletion with test accounts. Verify the live bundle and the optional vanity redirect separately. Check actual analytics receipt and observe first sessions before further balance changes. Physical controllers, audio, screen readers, target GPU pacing and touch playthroughs remain open. No Steam or store package in this change.
