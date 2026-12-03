# Thirteen online and arcade profiles — plan of record (updated 2026-12-03)

The build history, the review of the outside "Thirteen Royale" plan and the original
phase lists are archived in
[`docs/archive/THIRTEEN-ONLINE-PLAN-2026-12-03-build.md`](docs/archive/THIRTEEN-ONLINE-PLAN-2026-12-03-build.md).
This file is what is live, the decisions that still bind, and what comes next.

## 1. Live (2026-12-03)

All on the Cloudflare Workers free plan, Worker `workers/arcade-rooms/` (Durable
Objects for tables and the lobby, D1 `snackpack-arcade-profiles` for profiles).

- **Play online** on `/play/thirteen/`: one button opens a dialog with "Join an open
  table", "Start a friend table" and "Have a code?". Open tables seat you at once with
  computer players; other people take a computer seat at the next deal. 25 s turns at
  open tables, 30/60/90 s chosen by the host at friend tables.
- **Preset quick-chat** (10 lines, sent as IDs). No free text, no voice.
- **Optional Google sign-in** at `/play/profile/` (noindex), behind a month-and-year
  age check; under-13 devices are blocked from signing in. Only a salted hash of
  Google's account ID is stored. Consent screen published 2026-12-03.
- **Profile:** picked nickname (80 + 80 words, optional number, never typed), 20
  avatars and 19 badges unlocked by play and loyalty, progress on each locked item,
  recently unlocked row, seat preview, welcome box after the first sign-in, per-game
  starts and wins, sign out, delete.
- **Header chip** on every `/play/` page: "Sign in" or your avatar and nickname.
  Never on `/read/` or the rest of the site.
- **Tracking:** all 52 arcade games count plays and wins for signed-in players
  (`play/account.js`); online wins count only with another person seated, recorded by
  the server. Pinball has no win.
- Signed-out players show at tables as "Player N" with 👤; computer seats as
  "Computer N" with 💻.

## 2. Decisions that still bind

- Stay on the Workers free plan; move to Workers Paid (US$5/month) only if the
  Cloudflare dashboard shows usage above about half of a free limit.
- Keep online play on `/play/thirteen/`. No new page or subdomain.
- No free-text chat or voice. Nicknames are picked, never typed: children play here,
  and a typed name can carry a real name, a school or a disguised rude word.
- Nickname words are only ever added, never removed. Catalogue IDs are permanent.
- One rules file: the page imports the Worker's `thirteen.js`.
- No public profile pages, friend lists or messaging. No emails kept.
- Solo-game wins are reported by the browser: fine for free cosmetics, never for
  anything paid. Online wins are recorded by the server.
- `SUB_SALT` (Worker secret) must never change, or every profile is orphaned.
- Money: tips stay; one-time US$2.99 unlock later; no subscription, no ads. A tip never
  unlocks content inside an app.

## 3. Next check: about 3 January 2027

Leave the feature alone for a month, then read:

1. Profiles created, and how many came back on a second day (`days_played`), by a
   count-only query over D1.
2. GoatCounter `countOnline` and `countTogether` (tables with 2+ people), plus
   Thirteen starts.
3. Cloudflare Workers and Durable Objects usage against the free limits.

Gate to Brain Games Vol 2 "Play online": Thirteen at about 10 starts a day, 20+ friend
tables a month, and tables with 2+ people weekly. Before then, Mark does one signed-in
pass on his Pixel (header chip, unlock note, profile).

## 4. Roadmap (if people sign in)

1. **Jan:** cloud saves and best scores (the strongest reason to sign in), favourites
   synced, books finished from `/read/` (reported only if the browser is already
   signed in; /read/ never shows sign-in), house characters as avatars (Codex art,
   IDs like `char-polly`), and an optional newsletter button on the profile (Brevo,
   double opt-in, 16+ only).
2. **Late Jan to Feb:** Tết table, badge and avatar for Lunar New Year (17 Feb 2027);
   "Tonight's table, 8 pm US Eastern" banner.
3. **Mar:** Stripe supporter badges (tip link carries `<source>~<profile code>`;
   `checkout.session.completed` webhook; badges count tips, never amounts; needs Mark
   to add the endpoint in Stripe); weekly wins board.
4. **Apr to May:** Brain Games Vol 2 "Play online" on the same Worker and profile if
   the gate is met; the US$2.99 unlock.
5. **Every month:** sign-ins, returning players at day 7 and 30, tables with 2+
   people, tips.

## 5. Open ideas, not scheduled

- Host rule toggles: Northern rules, 3♠ must lead, no 2 as the last card (each needs
  its own tests against the shared rules file).
- Rematch button at friend tables; win share card through `share-result.js`.
- Daily streak across the arcade with a weekly freeze; profile frames and card backs;
  invite "Host" badge; seasonal badges (Christmas, New Year).
- Drawn avatars and badges to replace the emoji (same IDs).
- Per-game best scores on the profile.
- Later, only with numbers: iOS, a standalone app, ranked seasons, tournaments.

## 6. Brain Games Vol 2 "Play online" (after the gate)

- A "Play online" entry in Vol 2's Thirteen on the same Worker over WebSockets.
- Room links open Vol 2 if installed (App Links) and the web page otherwise.
- Sign in with Google in Vol 2 to share the website profile; the unlock through Play
  Billing and RevenueCat on the same entitlement.
- Update Vol 2's privacy page, Data safety form and IARC answers (preset messages
  only).
- Web and app players sit at the same tables; nothing is platform-only.
