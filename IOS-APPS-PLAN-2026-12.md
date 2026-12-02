# iOS apps on the website (plan of record)

Started 3 December 2026. Covers how snackpackuniverse.com presents and links the
SnackPack iOS apps. App releases themselves follow the monorepo release
procedure; this plan only lists what the website, store listings and channels
need around them. Shipped work is logged in [release notes](docs/RELEASE-NOTES.md).

## Where things stand

Live on the App Store (US lookup, 30 November 2026):

| App | App Store ID | Listing |
|---|---|---|
| SnackPack Brain Games | 6837927540 | [listing](https://apps.apple.com/us/app/snackpack-brain-games/id6837927540) |
| SnackPack ABC: Learn to Read | 6839158143 | [listing](https://apps.apple.com/us/app/snackpack-abc-learn-to-read/id6839158143) |
| Snack Haul: Truck Driving Game | 6839986643 | [listing](https://apps.apple.com/us/app/snack-haul-truck-driving-game/id6839986643) |
| Spelling & Sentence Games | 6840190050 | [listing](https://apps.apple.com/us/app/spelling-sentence-games/id6840190050) |

Coming next: **Snack Stacker** (privacy page already covers iOS, #77; its
`billing.tsx` already names the App Store on iOS).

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
- Smart App Banners on the four iOS app pages (this plan's first change).

## Remaining work, by priority

### P1. Do next

1. **Snack Stacker iOS launch (when it is live).** Add its ID to `APP_STORE`
   and `IOS_APPS`, run `node scripts/build-go-links.mjs`, generate its QR with
   `generate-app-store-qr.py`, add the badge, QR and Smart App Banner to its app
   page and apps-index card, and add a fifth homepage iOS card. Update the
   counts in `tests/visual/homepage-events.spec.mjs`.
2. **Homepage still says "15 apps on Google Play".** The hero eyebrow and the
   "Live on Google Play" stat card ignore iOS. Change them to name both stores
   (for example "15 apps on Google Play, 4 on the App Store"), and recount when
   Snack Stacker lands.
3. **YouTube.** The Snack Haul iOS launch trailer and the Keep the Cargo Short
   are still private. Add the App Store link to both descriptions, then make
   them public (Mark's call; see `youtube-channel/README.md` in the monorepo).
4. **Ship the Snack Haul purchase-text fix.** It reaches players only in the
   next Snack Haul iOS and Android builds. Nothing extra to do on the website.

### P2. Worth doing soon

5. **App Store campaign tracking.** Add Apple's `pt` (provider token) and `ct`
   (campaign) parameters to App Store links so App Store Connect → App
   Analytics → Sources shows which pages bring installs. Needs the provider
   token from App Store Connect's campaign link generator. Then extend
   `generate-app-store-qr.py` and `APP_STORE` to carry the same tags, the way
   Play links carry `referrer`.
6. **Spelling has no iPad screenshots** on its App Store listing (the other
   three do). Capture iPad frames and upload them with the next Spelling iOS
   version.
7. **App Store featuring nomination.** Submit the four apps through App Store
   Connect's featuring nominations, leading with Snack Haul's Winter Haul and
   the ABC Christmas books. Free and low effort.
8. **In-App Events.** Snack Haul's Winter Haul season and the Christmas reading
   content suit App Store In-App Events, which show on the listing and in
   search. Create them in App Store Connect before mid-December.
9. **Tell existing readers.** Send a short Brevo newsletter that the four apps
   are on iPhone and iPad, with the App Store links (Mark approves the send).

### P3. Polish and later

10. **One name per app.** Spelling is "Sentences & Spelling" on the website and
    Play, but "Spelling & Sentence Games" on the App Store. ABC is "ABC Read" on
    Play. The app pages explain this; aligning the names would remove it.
11. **Review prompts on iOS.** Snack Haul and Spelling ask for a rating;
    Brain Games and ABC were not found to. Check that each iOS app asks at a
    good moment, since new App Store listings have no ratings yet.
12. **Smart App Banner on arcade pages** that promote Brain Games (Hearts,
    Spades, Pinball, Solitaire and others). Try it only after the 10 December
    arcade read, since it adds a bar above games children play in class.
13. **Apps index lists.** The compact app lists on `/apps/` mark nothing as
    available on iPhone; a small "iPhone" tag on the four would help scanning.

## Traps

- `node scripts/build-pwa.mjs --check` ignores `--check` and rewrites about
  106 pages. It is not a CI step; do not run it to verify.
- Homepage tests pin text: `homepage-events` (iOS cards, Apple link order) and
  `snack-haul-spotlight` (badge link names). Update them with any copy change.
- The `/go/` interstitials are generated. Edit `scripts/build-go-links.mjs`,
  never the pages under `go/`.
