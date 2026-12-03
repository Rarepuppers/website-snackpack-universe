# Thirteen online — plan of record (2026-12-03)

Grow the live Thirteen friend tables into online play on the web, then ship the same
game as **Thirteen Royale** on Google Play and iOS, with crossplay between all three.
This replaces the outside "Thirteen Royale master plan" (Colyseus, Supabase,
subscription, rewarded ads). The verdict on each of its items is in section 6.

## 1. What is live today

- `/play/thirteen/` is the only arcade page that ranks: 139 GSC clicks and position 6.2
  in 22 Oct – 19 Nov, mostly US.
- **Friend tables, live since 2026-11-06.** The Worker is `workers/arcade-rooms/` and
  each table is a Cloudflare Durable Object. The player clicks a button, gets a link,
  sends it to friends, and up to 4 people play at one table. The rules run on the
  server (`src/thirteen.js`), so each browser sees only its own hand. Empty seats are
  played by the computer. A dropped player has 30 s to return, and an idle player is
  moved on after 60 s. Series scoring works. There are no names, accounts or chat,
  and rooms delete themselves after two idle hours.
- **There is no play with strangers.** Nobody can join a table without its link.
- Usage, 3 Nov – 2 Dec (GoatCounter): **90 Thirteen starts** (about 3 a day, the top
  web game), **4 friend tables**, 1% from the Honduras (HN) classroom traffic.

## 2. Decisions

- **Expand the Durable Objects Worker. Do not move to Colyseus.** The server, hidden
  hands, bot seats and reconnects already work, and the Workers Paid plan (about
  US$5/month) has no per-region bill.
- **Region.** Each table is created near its first player. The single lobby object
  uses `locationHint: "enam"` (eastern North America) for the US-heavy audience.
  Turn-based play tolerates 200 ms, so one region is enough.
- **Keep online play on `/play/thirteen/`.** Do not make a `/multiplayer` page or
  subdomain: it would split the only page that ranks.
- **No free-text chat and no voice anywhere.** Use preset quick-chat lines and emotes,
  sent as IDs the server checks, identical on web, iOS and Android. Use generated
  names ("Jade Tiger 42"), never typed ones. Reasons: Apple 1.2 and the Play UGC
  policy require filtering, reporting, blocking and moderation; IARC "Users Interact"
  raises the rating; the site has classroom and children's audiences; and the
  privacy page promises no names and no chat.
- **One rules file.** The web client imports the Worker's `thirteen.js` so the
  browser and server cannot drift.
- **Quick tables use the Southern rules the game plays now.** Friend-room hosts can
  toggle Northern rules, 3♠ must lead, and a 2 played last.

## 3. Money

The audience is small, so money waits until people come back to play. In order:

1. **Now:** the existing Stripe tip link stays on the page, tagged
   `client_reference_id=thirteen-online` (rerun `scripts/tag-stripe-links.mjs`).
2. **Sign-in is a free reward, not a sale.** "Sign in with Google" (and Apple in the
   iOS app) saves wins, stats and card backs across devices and gives a free card back
   at once. It earns nothing directly. It gives a returning-player count and an
   account to attach purchases to.
3. **Free card backs and tables are earned by playing** (for example 10 wins, 50
   wins, a weekly table), so free players always have something to work towards.
4. **One-time US$2.99 unlock** (house price, no subscription): premium card backs and
   tables, custom room rules for the host, and stats. Friends join those rooms free.
   Stripe on the web, Play Billing and StoreKit through RevenueCat in the apps, one
   entitlement keyed on the signed-in user, so buying anywhere unlocks everywhere.
5. **No ads at launch.** Rewarded video needs AdMob, Apple's tracking prompt and new
   disclosures, does not run on the web, and would earn almost nothing at this traffic.

A tip must never unlock in-app content inside the iOS or Android app; in the apps,
digital goods are sold through store billing only.

## 4. Phases

### Phase 0 — decide (this week, $0)

- Read the Thirteen title change on 2026-12-04 (already scheduled in
  ARCADE-AND-TELEMETRY-PLAN-2026-11-21.md).
- One hour of US-evening friend-table testing with real people.
- **Gate to Phase 2:** Thirteen at about 10 starts a day and 20+ friend tables a
  month. Without that, stop after Phase 1; it still improves the page.

### Phase 1 — online play on the web (2–3 weeks)

1. **Join a live table:** a lobby object seats a player at once with bots; a human who
   arrives takes a bot's seat at the next deal. No queue screen.
2. Turn timers: 25 s at live tables; friend rooms keep 60 s, host-adjustable.
3. Short room codes, a share button (Web Share API), and host rule toggles.
4. Preset quick-chat and emotes; generated names kept in the browser only.
5. Events: `online_start`, `human_joined_table`, `table_humans_2plus`, `room_shared`,
   `room_joined_via_link` in `play/game-events.js`.
6. Update `/privacy/arcade/`, the page schema and the FAQ; bump `CACHE` in `sw.js`.
7. Tests in `workers/arcade-rooms/test/`; redeploy the Worker from its folder.

### Phase 2 — accounts and the unlock (2 weeks)

8. Google sign-in (Apple sign-in in the iOS app), accounts and stats in Cloudflare D1,
   in-app account deletion.
9. Earned card backs and tables, from the existing table-theme art pipeline.
10. The US$2.99 unlock: Stripe on the web, RevenueCat entitlement, one user ID.

### Phase 3 — Google Play and iOS (3–4 weeks)

11. Capacitor project at `apps/thirteen-royale/` in the monorepo. The built web game is
    **bundled in the app** (not loaded from the site), so solo play works offline and
    Apple 4.2 is met. Native extras: store billing, haptics, share sheet, Game Center /
    Play Games achievements.
12. Deep links: `/.well-known/apple-app-site-association` and `assetlinks.json` on
    snackpackuniverse.com, with `include: [".well-known"]` in `_config.yml`. A room
    link opens the app if installed and the web page otherwise.
13. Android: first build to Internal via `scripts/play-upload.py`, then products,
    RevenueCat, production (see the monorepo's first-release order).
14. iOS via `asc-api.mjs`, with a review note covering offline solo play and the
    native features.
15. Store title **"Thirteen Royale: Tiến Lên"** (under 30 characters); keywords
    "tien len, thirteen, card game online, tien len mien nam". Run a trademark check
    on "Royale" first.
16. Privacy page `/privacy/thirteen-royale/`, linked from the app's Settings.
17. Brain Games banner with a free card back, kept out of the kids-facing apps.

### Phase 4 — only if the numbers support it

Weekly wins board first; ranked seasons once about 50 people play daily; tournaments
after that.

## 5. Crossplay

All three clients open the same Worker over WebSockets and the server treats every
seat the same. A table can mix browser, iPhone and Android players. Quick-chat,
names, rules and cosmetics are identical everywhere; nothing is platform-only.

## 6. Verdict on the outside plan

| Item | Verdict |
|---|---|
| Name "Thirteen Royale" | Accept for the apps after a trademark check; the web page keeps its ranked title |
| New multiplayer page or subdomain | Reject: keep `/play/thirteen/` |
| Colyseus / Colyseus Cloud | Reject: extend Durable Objects |
| Shared rules module | Accept: already the server's `thirteen.js` |
| 4-human matchmaking with MMR | Modify: live tables with bots, humans take bot seats |
| Friend rooms and links | Accept: live; add codes and share |
| Bot backfill, offline solo | Accept: live; the apps bundle solo play |
| Reconnect, AFK auto-play | Accept: live; 25 s timer at live tables |
| Rule presets | Accept: host toggles in friend rooms |
| Guest play first | Accept: already no sign-up |
| Supabase / Firebase | Reject: Cloudflare D1 |
| Capacitor | Accept: bundled build, native features |
| Universal Links / App Links | Accept |
| Rewarded video ads | Reject for launch |
| US$4.99/month Royale Pass | Modify: one-time US$2.99 unlock |
| ELO and ranked leagues | Defer to Phase 4 |
| Text or voice chat | Reject: preset quick-chat and emotes only |
