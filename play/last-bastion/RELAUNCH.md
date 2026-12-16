# Last Bastion · 16 December 2026

Browser candidate web-2026.12.16-siege. Phaser 4.1.0, save schema 17. Keep the playable URL on www so guest saves and Arcade sessions remain on the same origin.

## What changed

- Recovered the November fixes to transactions, Expedition inventory, failed writes, controls, records, audio, shops, event results and boss payouts. Kept the newer website analytics and touch notice. Preserved the game's simulation format.
- New illustrated home, Arcade icon, social card and mode selection. The Blender source for the Bastion Perimeter floor is dev/scripts/render-deck.py. The original splash illustration and runtime derivative are dev/src/game/assets/siege.png and siege.webp. Existing regional artwork and original title masters are retained.
- A new campaign saves its first map. Resume goes directly to the chart. Quick and Daily runs keep their selected crew in the run URL when a campaign is active.
- The game uses the existing Arcade sign-in. Starts and wins contribute to the signed-in profile. Wins unlock Held the line at one and Bastion pilot at three. The existing Arcade event rate limits apply. These are personal records.
- Cloud saves require a separate opt-in. Link progress compares guest and server copies, then uses a session-specific device slot. Uploads run on game page transitions. Use Cloud saves to pull on a second device. A conflicting revision requires an explicit choice. Server and device retain recovery copies. No balance addition or settings transfer. Signing out hides linked data. Export first before signing out offline because a new session needs a cloud copy or a file to recover pending progress.
- The experimental landscape deck is isolated to the combat review URL ?screen=game&touch=1. Keep the keyboard and controller notice until phone playthroughs pass.

## Evidence

- 1,829 unit tests in 319 files. 50 Arcade Worker tests including SQLite revision, account isolation and deletion checks. Six Arcade hub screenshots across desktop and phone.
- 81 functional browser tests, then targeted reruns with three extra scenarios for two-device conflicts, first-map resume and touch controls. Browser account checks intercept the Worker and use synthetic sessions. No real Google login used.
- The published build check compared 28 outputs. Offline document validation found 426 local references with none missing. The warmed-cache browser test passed.
- Run node scripts/simulate-route.mjs from dev to exercise the production simulation with synthetic inputs at 50 ms steps. Seed 3 completed the eight-column Expedition via nodes 1, 3, 6, 8, 11, 15, 18 and 20 with state serialized and restored between encounters. The fixed 16 December Daily cleared. Ten waves cleared on seed 1 for Marine, Medic and Assault, 5 for Scout, 8 for Tactician with the Armory Arc Carbine. The bot struggled with the default Tactician. These results establish reachable wins, not human difficulty or device performance.

## Release and further testing

Apply only workers/arcade-rooms/migrations/0008_bastion.sql using the Arcade migration process before publishing the matching Worker, then the website. Keep the existing secrets and bindings. Check the guest upgrade path and two signed-in devices, account switching, offline conflicts and profile deletion with test accounts. Verify the live bundle and the optional vanity redirect separately. Check actual analytics receipt and collect observed runs before changing regional finale selection or balancing heroes. Physical controllers, audio, screen readers, target GPU pacing and touch playthroughs remain open. No Steam or store package in this change.
