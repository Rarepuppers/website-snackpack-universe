# iOS apps on the website (plan of record)

Started 3 December 2026. Covers how snackpackuniverse.com presents and links the
SnackPack iOS apps. App releases themselves follow the monorepo release
procedure; this plan only lists what the website, store listings and channels
need around them. Shipped work is logged in [release notes](docs/RELEASE-NOTES.md).

## Where things stand

Live on the App Store (US lookup, 18 December 2026):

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
| Who's Hiding? Seek & Find | 6846215690 | [listing](https://apps.apple.com/us/app/id6846215690) |
| Oven to Order: Idle Tycoon | 6843783063 | [listing](https://apps.apple.com/us/app/id6843783063) |
| Pantry Ramparts: Tower Defense | 6844840293 | [listing](https://apps.apple.com/us/app/id6844840293) |
| Good Luck Parking: Car Park 3D | 6847515869 | [listing](https://apps.apple.com/us/app/id6847515869) |

Coming next: **Snack Stacker: Merge Puzzle** (App Store ID 6841486102). It is live on
Google Play and was still absent from the US App Store lookup on 18 December.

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

1. **Good Luck Parking's page still says "Coming soon".** Both stores serve it
   (checked 18 December) and its launch Shorts link to this page. Add the
   App Store and Google Play badges, QR codes and Smart App Banner, and update
   the titles, descriptions and app schema.
2. **Add Google Play to the Snack Karts and Who's Hiding pages.** Both listings
   are public and the pages link only to the App Store. Oven to Order's Play
   listing still returned 404 on 18 December, so leave that one.
3. **Snack Stacker iOS launch, once Apple approves it.** Add its ID to
   `APP_STORE`, run `node scripts/build-go-links.mjs`, generate its QR with
   `generate-app-store-qr.py`, then add the badge, QR, Smart App Banner and
   homepage iOS card, and raise the App Store count and
   `tests/visual/homepage-events.spec.mjs`.

The Snack Haul launch email was sent on 12 December
([notes](docs/archive/SNACK-HAUL-LAUNCH-EMAIL-2026-12.md)). App Store links now
carry Apple's `pt` and `ct` campaign tags. The Snack Haul purchase-text fix
needed a build after 3 December; 1.2.0 is live.

### P2. Worth doing soon

4. **In-App Events.** The Brain Games and ABC Christmas events were submitted on
   5 December. Read their results in the January review in the monorepo's
   `docs/IOS-APP-STORE-GROWTH-PLAN.md`.
5. **App Store featuring nomination.** Nominate the apps through App Store
   Connect, leading with Snack Haul's Winter Haul and the ABC Christmas books.
   Free and low effort; Mark submits.
6. **Spelling has no iPad screenshots** on its App Store listing (checked
   again 18 December). Capture iPad frames and upload them with the next Spelling iOS
   version.
7. **Newsletter for the other iOS apps.** After the Snack Haul email, one short
   note to Website Leads that Brain Games, ABC and Spelling are on iPhone and
   iPad.

### P3. Polish and later

8. **One name per app.** Spelling is "Sentences & Spelling" on the website and
   Play, but "Spelling & Sentence Games" on the App Store. ABC is "ABC Read" on
   Play. The app pages explain this; aligning the names would remove it.
9. **Smart App Banner on arcade pages** that promote Brain Games (Hearts,
    Spades, Pinball, Solitaire and others). Try it only after the 10 December
    arcade read, since it adds a bar above games children play in class.
10. **Per-app "Live on" tags on the homepage cards** still say Google Play only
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
