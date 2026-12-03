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

### 4a. Profile, nickname, avatar and badge (Mark, 2026-12-03)

Mark brought Phase 2 forward: build it with Phase 1 rather than after the gate.

- **Every signed-in player has a profile** at `/play/profile/` (noindex): nickname,
  avatar, badge, days played, member since, wins and starts per game, and every
  avatar and badge with how to unlock it.
- **Nickname: picked, never typed, so no bad name is possible.** A nickname is an
  adjective plus an animal or snack from curated lists, with an optional number
  ("Jade Tiger 42"). Players pick from the two lists or shuffle; the server accepts
  only words on its lists. They can change it whenever they like.
- **Avatar (icon):** chosen from a catalogue. Some are free at sign-in, the rest unlock
  through play (wins, games tried, days played, online-table wins). A few are marked
  "Supporter, coming later" for the future US$2.99 unlock.
- **Badge:** one shown beside the nickname at tables and on the profile, from the same
  kind of catalogue: unlocked by play, by loyalty, or later by the unlock.
- **Loyalty badges and avatars:** for signing in, and for coming back after 1 week,
  1 month, 1 year and 2 years as a member; plus 7, 30 and 100 different days played.
- **Players who are not signed in** appear at tables as "Player" with the generic
  icon and no badge. Computer seats appear as "Computer".
- **Trust:** wins at online tables are recorded by the server, so those unlocks can't
  be faked. Wins in solo browser games are reported by the browser; that is fine for
  free cosmetics but must never gate anything paid.
- **First art:** emoji avatars and badges, so the system ships now. A Codex brief for
  drawn avatars and badges in the house style follows; the IDs stay the same, so the
  art swaps in without touching accounts.

**Built 2026-12-03:** Worker (open tables, quick-chat, identities, profiles API, D1
`snackpack-arcade-profiles`), `/play/profile/`, `play/account.js`, privacy and FAQ
updates. Sign-in stays hidden ("Profiles open soon") until `GOOGLE_CLIENT_ID` is set:
Mark creates a Web OAuth client in Google Cloud (authorised JavaScript origins
`https://www.snackpackuniverse.com` and `http://localhost:4191`), then the ID goes in
`workers/arcade-rooms/wrangler.toml` and the Worker is redeployed.
Sign-in went live the same day (Web client in the Snackpack Universe Google project,
consent screen published, Mark signed in on www).

**Built 2026-12-03 (second pass):**
- Header chip on /play/ pages only (never /read/ or the rest of the site): "Sign in" when
  signed out (hidden on devices that said under 13), avatar and nickname when signed in,
  avatar only below 1100 px. It links to the profile.
- Profile: a welcome box after the first sign-in (keep, shuffle or pick the words), a
  "how other players see you" seat preview, a "Recently unlocked" row (starting items left
  out), and progress on every locked avatar and badge ("6 of 10", "Day 3 of 7").
- Nickname words grew from 40 to 80 of each kind, listed A-Z. Words are only ever added,
  never removed, so no saved name stops being valid.
- Names stay picked, not typed: children play here, and a typed name can carry a real
  name, a school or a disguised rude word that no filter catches.

### 4b. Profile ideas, reviewed 2026-12-03

| Idea | Verdict | How |
|---|---|---|
| Track books finished in /read/ | **Accept, no sign-in on /read/** | If this browser is already signed in (a 13+ player, often a parent or teacher reading aloud), `read/read-events.js` also reports "finished" to the profile. /read/ never shows a sign-in button or prompt, so the children's shelf stays account-free. New badges: first book, 10 books, 25 books, every book in a series; a "Books read" list on the profile. |
| Favourite games and books | **Accept** | Game favourites already exist on this device (/play/stats/). Signed in, favourites sync to the profile so they follow you across devices; add a heart to book pages too. Profile shows both lists. |
| Donation tracking and supporter badges | **Accept, modified** | Stripe tip links already carry `client_reference_id=<source>`. Signed in, the link carries `<source>~<random profile code>`; a Stripe webhook (`checkout.session.completed`) to the Worker, verified with the signing secret, records the tip on the profile. Badges count tips, not amounts: Supporter (1st tip), Two-time supporter, Regular supporter (5 tips), Big-hearted (one tip of US$20+). Amounts are never shown to anyone, other players see only the badge. Needs Mark to add the webhook endpoint in Stripe. The same unlock later grants the "coming later" supporter avatars. |
| Our characters as avatars | **Accept** | Polly Roger, Rosa, Dough Mino and the other house characters as avatars and frames. Codex draws circular 256 px portraits from the existing character sheets; new IDs like `char-polly`. Unlock routes tie to their content (finish a Polly book → Polly avatar; play Snack Haul → its mascot). |
| **Cloud saves and best scores** (new) | **Accept, highest value** | Signed in, best scores, daily streaks and win records sync, so a new phone or school laptop keeps them. This is the strongest reason to sign in. |
| **Daily streak across the arcade** (new) | **Accept** | Any game on a day counts; badge at 3, 7, 30 days; one "streak freeze" a week so a missed day isn't punishing. |
| **Profile frames and card backs** (new) | **Accept** | Frames around the avatar and Thirteen card backs as more unlock rewards (Codex art), reusing the table-theme pipeline. |
| **Invite badge** (new) | **Accept** | A friend who signs in through your table link gives you a "Host" badge (counted by the server, no names exchanged). Encourages sharing. |
| **Public profile pages** | **Reject** | No profile pages anyone else can visit, no friend lists, no messaging. Keeps the site free of user-to-user contact. |
| **Email from Google sign-in** | **Reject** | See section 4c. |

### 4c. What sign-in gives the studio, and how to use it

- **Better numbers, for signed-in players only:** returning players (day 1/7/30),
  days played, games tried, which games keep people, books finished, and online tables
  with two or more people. GoatCounter stays the count for everyone else. Expect only a
  few percent of visitors to sign in at first, so read these as a panel, not totals.
  Read them with a small script over D1 (counts only), and say in /privacy/arcade/ that
  totals are used to improve the site.
- **Retention:** loyalty badges, streaks and cloud saves give a reason to come back;
  the server records who returns, so the effect can be measured.
- **Marketing:** win share cards with avatar and badge, the invite badge, and Tết and
  holiday badges give people something to post and share.
- **Upsell:** the account is what the future US$2.99 unlock and the Brain Games Vol 2
  "Play online" attach to, so a purchase on one device works everywhere.
- **No email list.** We deliberately keep no email address, and Google's user-data
  policy and anti-spam law would not allow marketing to sign-in emails without a
  separate yes anyway. Instead, the profile page gets an optional **"Email me about
  new games and books"** button that opens the existing Brevo newsletter sign-up
  (double opt-in), shown only to players who confirmed they are 16 or over. The list
  then grows from people who asked.
- **Roadmap (next 6 months):**
  1. Dec: launch sign-in once the Google client ID exists; measure sign-in rate from
     Thirteen and the profile page.
  2. Jan: cloud saves, favourites, books finished, character avatars (Codex art),
     newsletter button.
  3. Late Jan to Feb: Tết table, badge and avatar for Lunar New Year (17 Feb 2027);
     evening tables.
  4. Mar: Stripe supporter badges; weekly wins board.
  5. Apr to May: Brain Games Vol 2 "Play online" with the same profile, if the gate in
     Phase 2 is met; the US$2.99 unlock.
  6. Every month: sign-ins, returning players at day 7 and 30, tables with 2+ people,
     and tips, in one short report next to the GoatCounter read.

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

### Ideas added 2026-12-03 (not yet scheduled)

- **Tết table, Lunar New Year 2027 (17 Feb):** a limited badge, avatar and red-and-gold
  table for playing online during Tết week. Tiến Lên is the game families play at Tết,
  so this is the year's best moment to bring people back; promote it from the page
  and the guide a fortnight before.
- **Evening tables:** a "Tonight's table, 8 pm US Eastern" banner so the few online
  players arrive at the same time instead of spread over 24 hours.
- **Rematch button** after a deal at friend tables, keeping the same seats.
- **Win share card:** a picture of the winning hand with nickname, avatar and badge,
  shared through the existing `share-result.js`.
- **Weekly wins board** of nicknames (signed-in players only), reset every Monday.
- **Profile everywhere in the arcade:** the header chip is built (see 4a). Still to do:
  per-game best scores shown on the profile as games report them.
- **More rule toggles for hosts:** Northern rules, 3♠ must lead every deal, and no 2
  as the last card. These change the shared rules file, so each needs its own tests
  against the page's rules.
- **Codex art:** drawn avatars and badges to replace the emoji (same IDs).
- **Seasonal badges** for the holiday events already on the site (Christmas, New
  Year), using the same unlock system.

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
