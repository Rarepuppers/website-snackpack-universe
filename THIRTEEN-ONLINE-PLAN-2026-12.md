# Thirteen online — plan of record (2026-12-03, revised same day)

Grow the live Thirteen friend tables into **open online tables on the website**, on
Cloudflare's free plan. Only if people come back: add optional Google sign-in with a
profile, then put "Play online" in **Brain Games Vol 2** (which already has Thirteen).
A standalone "Thirteen Royale" app is deferred. All clients share one server, so web
and app players sit at the same tables.

This replaces the outside "Thirteen Royale master plan" (Colyseus, Supabase,
subscription, rewarded ads). The verdict on each of its items is in section 7.

## 1. What is live today

- `/play/thirteen/` is the only arcade page that ranks: 139 GSC clicks and position 6.2
  in 22 Oct – 19 Nov, mostly US.
- **Friend tables, live since 2026-11-06.** The Worker is `workers/arcade-rooms/` and
  each table is a Cloudflare Durable Object. A player makes a table, gets a link and
  sends it to up to 3 friends. Only people with the link can join. The rules run on
  the server (`src/thirteen.js`), so each browser sees only its own hand. Empty seats
  are played by the computer. A dropped player has 30 s to return, and an idle player
  is moved on after 60 s. Series scoring works. There are no names, accounts or chat,
  and rooms delete themselves after two idle hours.
- **There is no play with strangers yet.**
- Usage, 3 Nov – 2 Dec (GoatCounter): **90 Thirteen starts** (about 3 a day, the top
  web game), **4 friend tables**, 1% from the Honduras (HN) classroom traffic.
- In the apps, Thirteen is in **Brain Games Vol 2**. Vol 1 only links to it from
  Hearts and Spades (`constants/brainGamesFamily.ts`).

## 2. Scope, in order

1. **Website arcade, `/play/thirteen/`**: open tables (Phase 1). Free.
2. **Website sign-in and profile** across the arcade (Phase 2), only after the gate.
3. **Brain Games Vol 2 "Play online"** (Phase 3), only after the gate. Vol 2 already
   has Thirteen, billing and a store listing; a new app would start at zero installs.
4. **Standalone "Thirteen Royale" app**: deferred. Revisit only if Vol 2 online play
   brings regular human tables.

## 3. Decisions

- **Stay on the Cloudflare Workers free plan.** The rooms use SQLite-backed Durable
  Objects, which the free plan includes. `acceptWebSocket` (hibernation) lets a room
  sleep between moves and alarms wake it for timers. Free allows 100,000 requests a
  day; at about 3 games a day usage is well under 1%. Move to Workers Paid (US$5/month)
  only if the Cloudflare dashboard shows usage above about half of a free limit.
- **Expand the Durable Objects Worker. Do not move to Colyseus.**
- **Region.** Each table is created near its first player. The single lobby object
  uses `locationHint: "enam"` (eastern North America) for the US-heavy audience.
  Turn-based play tolerates 200 ms, so one region is enough.
- **Keep online play on `/play/thirteen/`.** No `/multiplayer` page or subdomain: it
  would split the only page that ranks.
- **No free-text chat and no voice anywhere.** Use preset quick-chat lines and emotes,
  sent as IDs the server checks, identical on web and in apps. Use generated names
  ("Jade Tiger 42"), never typed ones. Reasons: Apple 1.2 and the Play UGC policy
  require filtering, reporting, blocking and moderation; IARC "Users Interact" raises
  the rating; the site has classroom and children's audiences; and the privacy page
  promises no names and no chat.
- **One rules file.** The web client imports the Worker's `thirteen.js` so the
  browser and server cannot drift.
- **Open tables use the Southern rules the game plays now.** Friend-room hosts can
  toggle Northern rules, 3♠ must lead, and a 2 played last.

## 4. Sign-in and profiles (website)

- **Cost:** free. Google Identity Services and an OAuth client (scopes `openid`,
  `profile` only) need no Google app verification. Accounts live in Cloudflare D1
  (free tier), served by the same Worker, which verifies Google's ID token.
- **Effort:** the button and account about a day; the profile page with play tracked
  across all arcade games about a week. Games already report start and win through
  `play/game-events.js`; when signed in, that one file also posts the result to the
  Worker, so no game needs its own change.
- **Children's-privacy rules (the site has /read/, /for-teachers/ and classroom use):**
  - Sign-in appears on arcade pages only, never on `/read/`.
  - Show it only after a neutral age screen (birth year, no hint of the right
    answer). Under-13s keep playing without an account.
  - Store only Google's account ID (`sub`) and a generated nickname. No email, no
    photo, no real name.
  - A "Delete my profile" button removes everything at once.
  - Update `/privacy/arcade/` before launch; sign-in stays optional, every game stays
    playable signed out.
- **What a profile shows:** games played, wins, best scores or times, Thirteen
  wins and series, earned card backs. Signing in gives a free card back at once.

## 5. Money

The audience is small, so money waits until people come back to play. In order:

1. **Now:** the existing Stripe tip link stays on the page, tagged
   `client_reference_id=thirteen-online` (rerun `scripts/tag-stripe-links.mjs`).
2. **Sign-in is a free reward, not a sale.** It saves progress across devices and
   gives a returning-player count and an account to attach purchases to.
3. **Free card backs and tables are earned by playing** (for example 10 wins, 50
   wins, a weekly table), so free players always have something to work towards.
4. **One-time US$2.99 unlock** (house price, no subscription): premium card backs and
   tables, custom room rules for the host, and stats. Friends join those rooms free.
   Stripe on the web, Play Billing through RevenueCat in Vol 2, one entitlement keyed
   on the signed-in user.
5. **No ads.** Rewarded video needs AdMob and new disclosures, does not run on the
   web, and would earn almost nothing at this traffic.

A tip must never unlock content inside an app; in the apps, digital goods are sold
through store billing only.

## 6. Phases

### Phase 0 — decide (this week, $0)

- Read the Thirteen title change on 2026-12-04 (already scheduled in
  ARCADE-AND-TELEMETRY-PLAN-2026-11-21.md).
- One hour of US-evening friend-table testing with real people.

### Phase 1 — open tables on the website (2–3 weeks, free plan)

1. **Play online:** a lobby object seats a player at once at an open table with
   computer players. Anyone else who taps Play online joins an open table and takes a
   computer seat at the next deal. No queue screen. Friend tables stay link-only.
2. Turn timers: 25 s at open tables; friend tables keep 60 s, host-adjustable.
3. Short room codes, a share button (Web Share API), and host rule toggles.
4. Preset quick-chat and emotes; generated names kept in the browser only.
5. Events: `online_start`, `human_joined_table`, `table_humans_2plus`, `room_shared`,
   `room_joined_via_link` in `play/game-events.js`.
6. Update `/privacy/arcade/`, the page schema and the FAQ; bump `CACHE` in `sw.js`.
7. Tests in `workers/arcade-rooms/test/`; redeploy the Worker from its folder.
8. Check the Cloudflare dashboard's Workers and Durable Objects usage after the first
   week.

**Gate to Phase 2:** Thirteen at about 10 starts a day, 20+ friend tables a month, and
`table_humans_2plus` happening weekly. Without that, stop after Phase 1; it still
improves the page.

### Phase 2 — website sign-in and profile (2 weeks)

9. Google sign-in, age screen, D1 accounts, profile page, delete button (section 4).
10. Cross-game tracking through `play/game-events.js`.
11. Earned card backs and tables from the existing table-theme art pipeline.
12. The US$2.99 unlock via Stripe, keyed on the account.

### Phase 3 — Brain Games Vol 2 "Play online" (2–3 weeks)

13. A "Play online" entry in Vol 2's Thirteen that opens the same Worker over
    WebSockets, reusing the server's rules for move checking in the app.
14. Room links open Vol 2 if installed (App Links, `/.well-known/assetlinks.json` with
    `include: [".well-known"]` in `_config.yml`) and the web page otherwise.
15. Sign in with Google in Vol 2 to share the website profile; the unlock through
    Play Billing and RevenueCat on the same entitlement.
16. Update Vol 2's privacy page and Data safety form for online play, and its IARC
    answers (preset messages only, so no free user interaction).
17. Brain Games Vol 1 and Vol 3 link to Vol 2's online play from their Thirteen
    suggestions; keep it out of the kids-facing apps.

### Phase 4 — only if the numbers support it

Weekly wins board first; iOS (Vol 2 is Android-only today) or a standalone "Thirteen
Royale" app; ranked seasons once about 50 people play daily; tournaments after that.

## 7. Crossplay

All clients open the same Worker over WebSockets and the server treats every seat the
same. A table can mix browser and app players. Quick-chat, names, rules and cosmetics
are identical everywhere; nothing is platform-only.

## 8. Verdict on the outside plan

| Item | Verdict |
|---|---|
| Name "Thirteen Royale" | Deferred with the standalone app; trademark check on "Royale" first |
| New multiplayer page or subdomain | Reject: keep `/play/thirteen/` |
| Colyseus / Colyseus Cloud | Reject: extend Durable Objects on the free plan |
| Shared rules module | Accept: already the server's `thirteen.js` |
| 4-human matchmaking with MMR | Modify: open tables with computer seats humans take over |
| Friend rooms and links | Accept: live; add codes and share |
| Bot backfill, offline solo | Accept: live |
| Reconnect, AFK auto-play | Accept: live; 25 s timer at open tables |
| Rule presets | Accept: host toggles in friend rooms |
| Guest play first | Accept: no sign-up needed, ever |
| Supabase / Firebase | Reject: Cloudflare D1 |
| Standalone Capacitor app | Defer: Vol 2 first |
| Universal Links / App Links | Accept for Vol 2 (App Links) |
| Rewarded video ads | Reject |
| US$4.99/month Royale Pass | Modify: one-time US$2.99 unlock |
| ELO and ranked leagues | Defer to Phase 4 |
| Text or voice chat | Reject: preset quick-chat and emotes only |
