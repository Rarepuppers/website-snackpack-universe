# Game Night

The website serves the hub and 65 entry pages under /play/together/. The shared rules also power 65 compact multiplayer editions. The original game pages keep their own rules and saves. Catalogue positions are stable room protocol IDs. Append new games and keep clients compatible with open rooms.

The Worker owns each private table in a separate Durable Object. A room code admits new players before a round or spectators during a round. The seat token stays out of the URL. Hands are private to each player and only active players receive action controls. The host can clear a round and remove players between rounds. Flags go to the host. Private rooms expire after two inactive hours. There is no public lobby. Local groups and resumable games use browser storage.

From this directory run npm ci, npm run build, npm test and wrangler deploy. The build uses world-atlas land data and creates the browser chess and QR bundle. Test both sides of a room after deployment. Confirm /health returns 130. Website updates deploy separately via Pages.

Source sheets 0–2 in shared-assets/art-source/game-night contain three rows of three illustrations in catalogue order. Sheets 3–4 contain three rows of two room scenes, followed by the podium. Each crop drops seven edge pixels. Retain the source sheets and keep generated assets tracked. The uppercase word set comes from the puzzle-kit dictionary.

Night Seven source sheets in shared-assets/art-source/night-seven include 35 game covers, room scenes, surfaces, a trophy and six portraits. The Website Play Characters roster lives in the central SnackPack Codex. Use family-friendly characters and keep food as simple game symbols. Room ownership passes to a connected human on disconnect. Puzzle challenge links carry a puzzle seed and optional comparison time only.

## Phase 8

There are 130 editions. Website IDs are append-only. Generate the profile allowlist with node scripts/build-play-library.mjs after adding destinations. Both Workers bundle the shared engine. Deploy both after changes and keep rule versions compatible with stored games. Apply the arcade-rooms D1 migrations before deploying. Game Night consumes short-lived profile tickets. Never log tokens or drawing content. Daily counts are operator-only and contain no room identifiers.

Run node report.mjs YYYY-MM-DD in workers/game-night. The state-write estimate excludes other workloads, unfinished rooms and extra chunk costs. Supply the optional aggregate dashboard figures listed by the script to check all allowances. A 50%, 75% or 90% warning sets exit code 2 for a monitoring job. Review before increasing traffic. No automatic billing changes.

Original atlas and alternate host portraits are stored in shared-assets/art-source/night-eight. Covers are cropped from the first row. Six rooms occupy the next two. Host artwork follows the six Website Play hosts in roster order.
## Phase 9 operations

Run `node report.mjs YYYY-MM-DD --dashboard` on a trusted operator machine with Wrangler signed in. The local HTML file in /tmp contains only game names and aggregate event counts. No public endpoint serves this report. For a fair comparison, start with the first full UTC day after deployment. QA-tagged rooms (localhost or ?qa=1 on the host page) are excluded going forward. The flag is an analytics hint and never grants permissions. Events may span UTC days. Use firstRound / joined as a rough start rate, completedNight / firstRound as a rough completion rate and anotherRound for repeats. returnWithinWeek is a browser hint, not a count of unique people. Some data may be missing for expired or abandoned rooms.

The arcade Worker checks estimated completed-room writes hourly and logs warnings at 50%, 75% and 90%. Check account-wide totals separately. Feed dashboard totals to the report as WORKER_REQUESTS, OBJECT_REQUESTS, OBJECT_GB_SECONDS, OBJECT_READS, OBJECT_WRITES, D1_READS and D1_WRITES. No billing changes, notifications or automatic upgrade.

Apply the additive D1 migrations through 0011 before deploying the profile service. Preserve fields for existing tables including the three-day default. Correspondence index 130 is the existing local Royal Game of Ur adapted for two signed-in seats. Never reuse its index for a different game. Keep the list of supported games aligned with play/discovery.js. Before a migration, verify that Wrangler D1 Time Travel info returns a bookmark. For an incident, first stop writes and inspect a separate recovery copy before deciding whether to restore live data. Do not roll back a production database as a test.

The three source sheets in shared-assets/art-source/night-nine are named for the first room number. Split each sheet into a 2 × 2 grid in reading order, shave three pixels on all edges and encode at WebP quality 89. Keep the shelf, mailbox, TV and trophy positions aligned with the interactive links.
