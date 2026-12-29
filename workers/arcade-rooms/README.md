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

## Persistent private rooms

Migration 0006 adds account membership for Thirteen and Atlas. For local QA
apply all migrations to a disposable local D1 database and start Wrangler
with `--local`. The checked-in switch is `PRIVATE_ROOMS=enabled`. Set it to `disabled` and redeploy to pause the new routes without deleting data.
The existing six-letter tables and Keeping Up use their original routes.

Authenticated POST requests to `/me/rooms` include `game` (thirteen or atlas)
and an action. Use `create`, `list`, or `details` with a room ID in `id`.
Use the current roster revision and ID for `invite`, `revoke`, `transfer`
(with the destination seat), `leave`, and `close`. Refresh on 409. Only the
host can issue, rotate or revoke an invitation, transfer hosting or close
the room. Pass the returned secret in the body of `join` as `invite`.
Keep it out of logs and query strings. Transfer invalidates the old invite.
Account deletion removes memberships and closes rooms still hosted by that
account. Each game allows five hosted rooms and ten additional memberships.

Open /play/thirteen/ and select Play online → My Tables or open
/play/profile/atlas-tables.html. Atlas Quest also links there after a successful Arcade
profile check or sync with the enabled Worker. Use separate browser profiles
for separate players. A new claim transfers control of that seat. An invited
guest has a per-room browser key and can link it to a signed-in profile outside
timed play. Room membership locks during deals, series and challenges.

Match state uses conditional D1 writes with independent roster and match
revisions. A room-specific Durable Object serializes submissions. Its sockets
signal refreshes only, and each browser retrieves its own authorized view.
A 10-second heartbeat maintains presence. Untimed play can wait up to 60
seconds. Polling recovers when sockets fail. Scheduled work runs once per
minute, pruning expired data and advancing up to 12 due tables per pass. Completed summaries
retain up to 20 results for up to 90 days within the lifetime of the room.
Active room state expires after 30 inactive days. Thirteen solo saves use
separate generation and revision checks on /me/thirteen.

Regenerate the question bank from the reviewed Atlas sources using
`node scripts/build-atlas-rounds.mjs /path/to/website-atlas-quest` at the
website root. Review the generated atlas-questions.candidate.js delta against the immutable original. Save a reviewed delta under a new bank ID and route new games to it. Keep old versions for saved games. Bank 2 adjusts the US and New Zealand outlines.
A failed flag gets one retry. After two failures an invited seat can report its current unanswered flag. The server excludes it from every score and review. This depends on honest client reports and is intended for private play only.
The live mode allows 30 seconds per question. Async rounds last one or seven
days. Scores and answers are hidden until everyone finishes or time expires.

## Profile 2.0 and weekly boards

Deploy the arcade Worker before publishing the website. Keep the existing Google client, subject salt and database binding. No migration or paid service is required. The authenticated `/me/arcade` endpoint reserves `@game:<slug>`, `@league` and `@report` in arcade_library. Never include these keys in normal library sync. Profile deletion cascades to them.

Private summaries retain totals, up to 30 daily aggregates per title and eight recent round IDs. Clients send one summary at completion. Treat these as personal records only. Weekly boards read paired server results for Connect 4, Chess and Reversi on demand. Only opted-in winners appear. Rejoining starts fresh. Standings reset Monday UTC.

Monitor Worker requests and D1 rows read and written across the whole account. The pilot warns at 50%, 75% and 90% of its own 2,000 weekly result-row threshold. Above that threshold it pauses standings and reporting until the next UTC week, leaving opt-out available. This bounds each scan, not total daily usage. If usage climbs too quickly, disable the read and report actions before increasing limits. No automatic refresh or shared cache.

For a flagged entry, use authorized D1 access to compare the latest @report value per reporter with @league keys and review the corresponding game's server records for that week. Never publish internal account references. Reports are limited to one per reporting player per 24 hours. They do not automatically penalize a player.
