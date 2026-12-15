# Thirteen tables and arcade profiles

A Cloudflare Worker (free plan) with:

- **Room**: one Durable Object per Thirteen table. The rules run here, so each browser
  receives only its own hand. Friend tables have a host who starts each deal; open
  tables (Play online) deal by themselves, and someone who arrives mid-deal takes a
  computer seat at the next deal. Empty seats are played by the computer. A
  disconnected player has 30 seconds to return; idle players are moved on after the
  turn limit (25 s at open tables, 30/60/90 s chosen by a friend-table host). Chat is
  the preset list in `src/catalog.js` only. Tables delete themselves after two idle
  hours.
- **Lobby**: one Durable Object (`locationHint: "enam"`) that hands Play online
  players an open table with a free seat, or makes one.
- **DB**: D1 `snackpack-arcade-profiles` for optional profiles (`src/accounts.js`):
  a salted hash of the Google account ID, a nickname picked from word lists, avatar,
  badge, unlocks, days played and per-game counts. No email, name or photo.

## Optional Atlas saves

The authenticated POST endpoint at `/me/atlas` accepts preview, sync, profile
and delete actions. The frame at `/play/profile/atlas.html` only exposes
preview and sync to the Atlas origin. The Arcade session stays on www.
Apply migration 0002 before publishing the Worker. Each save has a generation
so requests from unlinked devices cannot recreate a deleted save. Concurrent
updates retry against the current revision.

Keep `src/atlas-catalog.js` aligned with Atlas Quest’s roster, passport and
achievement IDs. Version 1 stores dated rewards, country practice counts,
best score and daily summaries. Each daily history retains 400 days.
The first synced result wins on a shared day. The larger country sample
wins, with correct and first-try counts breaking ties.

## Test

    node --test workers/arcade-rooms/test/

For a local run, apply the migration and start the Worker with a short persist path:

    npx wrangler@4 d1 migrations apply snackpack-arcade-profiles --local --persist-to <short path>
    npx wrangler@4 dev --local --port 8791 --persist-to <short path>

Then open `http://localhost:4191/play/thirteen/?roomsUrl=http://localhost:8791`
(the site served on port 4191; the roomsUrl is remembered for the tab, so
`/play/profile/` uses the local Worker too).

## Deploy

    npx wrangler@4 d1 migrations apply snackpack-arcade-profiles --remote
    npx wrangler@4 deploy

`SUB_SALT` is a Worker secret (`wrangler secret put SUB_SALT`); never change it, or
every profile becomes unreachable. Sign-in stays hidden until `GOOGLE_CLIENT_ID` in
`wrangler.toml` holds the Web OAuth client ID from Google Cloud.
