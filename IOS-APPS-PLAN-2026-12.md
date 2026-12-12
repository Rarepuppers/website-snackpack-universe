# iOS apps on the website (plan of record)

Started 3 December 2026. Covers how snackpackuniverse.com presents and links the
SnackPack iOS apps. App releases themselves follow the monorepo release
procedure; this plan only lists what the website, store listings and channels
need around them. Shipped work is logged in [release notes](docs/RELEASE-NOTES.md).

## Where things stand

Live on the App Store (US lookup, 10 December 2026):

| App | App Store ID | Listing |
|---|---|---|
| SnackPack Brain Games | 6837927540 | [listing](https://apps.apple.com/us/app/snackpack-brain-games/id6837927540) |
| SnackPack ABC: Learn to Read | 6839158143 | [listing](https://apps.apple.com/us/app/snackpack-abc-learn-to-read/id6839158143) |
| Snack Haul: Truck Driving Game | 6839986643 | [listing](https://apps.apple.com/us/app/snack-haul-truck-driving-game/id6839986643) |
| Spelling & Sentence Games | 6840190050 | [listing](https://apps.apple.com/us/app/spelling-sentence-games/id6840190050) |
| Tilt Survivors: Snack Dodge | 6842694663 | [listing](https://apps.apple.com/us/app/tilt-survivors-snack-dodge/id6842694663) |
| Tabletop Hole: Eat It All | 6843481209 | [listing](https://apps.apple.com/us/app/tabletop-hole-eat-it-all/id6843481209) |
| Neat Pack: Cozy 3D Puzzle | 6843532176 | [listing](https://apps.apple.com/us/app/neat-pack-cozy-3d-puzzle/id6843532176) |
| Snack Karts: Mini Drift Racing | 6843791834 | [listing](https://apps.apple.com/us/app/snack-karts-mini-drift-racing/id6843791834) |

Coming next: **Snack Stacker: Merge Puzzle** (App Store ID 6841486102; version
1.1.0 was still Waiting for Review on 10 December; live on Google Play). Its privacy page covers iOS (#77)
and its `billing.tsx` names the App Store on iOS.

Done:

- Homepage iOS section, four equal "Available now" cards (#67, #68, #71).
- App Store badge, QR code and copy on the ABC, Snack Haul and Spelling app
  pages, the apps index, the homepage cards and the Snack Haul spotlight (#71).
  QR codes come from `scripts/generate-app-store-qr.py`.
- `/go/` pages, the arcade prompt and the Snack Haul web demo send iPhone and
  iPad visitors to the App Store when the app is there (#72). The list of iOS
  apps lives in `APP_STORE` in `scripts/build-go-links.mjs` and `IOS_APPS` in
  `play/funnel.js`.
- Snack Haul's in-app purchase text names the App Store on iOS (#79). Players
  get it with the next Snack Haul app builds.
- Smart App Banners on the four iOS app pages (#80).
- Homepage hero and stats name both stores ("15 apps on Google Play, 4 on the
  App Store", plus an App Store stat card); the homepage app schema marks ABC,
  Brain Games and Spelling as iOS and Android; the apps index intro and app
  list mark the iOS apps (3 December).
- Checked 3 December, nothing to change: the Snack Haul iOS trailer and Short
  are public with the App Store link; Brain Games and ABC ask for ratings on
  iOS through `expo-store-review`, as Snack Haul and Spelling do.

## Remaining work, by priority

### P1. Do next

1. **Snack Stacker iOS launch, once Apple approves it.** Its page, Google Play
   links and QR are live (10 December). Add its ID to `APP_STORE`, run
   `node scripts/build-go-links.mjs`, generate its QR with
   `generate-app-store-qr.py`, replace "Coming soon" on its page with the badge,
   QR and Smart App Banner, add a homepage iOS card, and raise the App Store
   count and `tests/visual/homepage-events.spec.mjs`.
   **Google Play pending:** Snack Karts and Tabletop Hole (both 404 on
   12 December). Add the badge and QR when each goes public, as Neat Pack got
   on 12 December.
2. **Snack Haul launch email was never sent.** Brevo campaign 45 is still a
   draft that says "out on Google Play". Update it to name both stores, then
   send it to Website Leads and Snack Haul Launch Alerts (Mark approves the
   send). See [the launch email notes](docs/SNACK-HAUL-LAUNCH-EMAIL.md).
3. **Ship the Snack Haul purchase-text fix.** It reaches players only in the
   next Snack Haul iOS and Android builds. Nothing extra to do on the website.

### P2. Worth doing soon

4. **App Store campaign tracking.** Add Apple's `pt` (provider token) and `ct`
   (campaign) parameters to App Store links so App Store Connect → App
   Analytics → Sources shows which pages bring installs. Needs the provider
   token from App Store Connect's campaign link generator. Then extend
   `generate-app-store-qr.py` and `APP_STORE` to carry the same tags, the way
   Play links carry `referrer`.
5. **In-App Events.** Snack Haul's Winter Haul season and the Christmas reading
   content suit App Store In-App Events, which show on the listing and in
   search. They need event artwork (Codex) and must be set up in App Store
   Connect before mid-December.
6. **App Store featuring nomination.** Nominate the apps through App Store
   Connect, leading with Snack Haul's Winter Haul and the ABC Christmas books.
   Free and low effort; Mark submits.
7. **Spelling has no iPad screenshots** on its App Store listing (the other
   three do). Capture iPad frames and upload them with the next Spelling iOS
   version.
8. **Newsletter for the other iOS apps.** After the Snack Haul email, one short
   note to Website Leads that Brain Games, ABC and Spelling are on iPhone and
   iPad.

### P3. Polish and later

9. **One name per app.** Spelling is "Sentences & Spelling" on the website and
   Play, but "Spelling & Sentence Games" on the App Store. ABC is "ABC Read" on
   Play. The app pages explain this; aligning the names would remove it.
10. **Smart App Banner on arcade pages** that promote Brain Games (Hearts,
    Spades, Pinball, Solitaire and others). Try it only after the 10 December
    arcade read, since it adds a bar above games children play in class.
11. **Per-app "Live on" tags on the homepage cards** still say Google Play only
    for the Android-only apps, which is correct; revisit each when its iOS
    version ships.

## Traps

- `node scripts/build-theme.mjs` and `build-sitemap.mjs` also ignore `--check`.
  They rewrote about 120 unrelated pages on 10 December.
- `node scripts/build-pwa.mjs --check` ignores `--check` and rewrites about
  106 pages. It is not a CI step; do not run it to verify.
- Homepage tests pin text: `homepage-events` (iOS cards, Apple link order) and
  `snack-haul-spotlight` (badge link names). Update them with any copy change.
- The `/go/` interstitials are generated. Edit `scripts/build-go-links.mjs`,
  never the pages under `go/`.
