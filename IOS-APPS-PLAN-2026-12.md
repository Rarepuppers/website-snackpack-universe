# App pages on the website · plan

Updated 25 December 2026. Covers how snackpackuniverse.com presents and links the
SnackPack apps. App releases follow the monorepo release procedure. Shipped work is in
the [release notes](docs/RELEASE-NOTES.md). The
[25 December audit](docs/archive/APP-PAGES-2026-12-25.md) keeps the accepted and
rejected ideas, the Vol 2 launch steps and the Arcade section design.

## Zoo World · 2 January 2027

Play 1.21.0 is live. The app and privacy pages reflect the new purchase flow and earlier library access. Add the Apple link after the first listing is public in Australia and the US.

## December snapshot

Live on the App Store (US and Australian lookups, 25 December 2026): **17 apps**.

| App | App Store ID | Website |
|---|---|---|
| Atlas Quest Offline | [6847930018](https://apps.apple.com/us/app/id6847930018) | Linked |
| Good Luck Parking | [6847515869](https://apps.apple.com/us/app/id6847515869) | Linked |
| Lilyhook Bay | [6849797308](https://apps.apple.com/us/app/id6849797308) | Linked |
| Little Jar Worlds | [6847136282](https://apps.apple.com/us/app/id6847136282) | Linked |
| Neat Pack | [6843532176](https://apps.apple.com/us/app/id6843532176) | Linked |
| Oven to Order | [6843783063](https://apps.apple.com/us/app/id6843783063) | Linked |
| Pantry Ramparts | [6844840293](https://apps.apple.com/us/app/id6844840293) | Linked |
| Snack Haul | [6839986643](https://apps.apple.com/us/app/id6839986643) | Linked |
| Snack Karts | [6843791834](https://apps.apple.com/us/app/id6843791834) | Linked |
| SnackPack ABC | [6839158143](https://apps.apple.com/us/app/id6839158143) | Linked |
| SnackPack Brain Games (Vol 1) | [6837927540](https://apps.apple.com/us/app/id6837927540) | Linked |
| Spelling & Sentence Games | [6840190050](https://apps.apple.com/us/app/id6840190050) | Linked |
| Tabletop Hole | [6843481209](https://apps.apple.com/us/app/id6843481209) | Linked |
| **Thirteen & Ludo: Brain Games (Vol 2)** | [6850524240](https://apps.apple.com/us/app/id6850524240) | Linked |
| Tilt Survivors | [6842694663](https://apps.apple.com/us/app/id6842694663) | Linked |
| Tiny Tracks | [6849513149](https://apps.apple.com/us/app/id6849513149) | Linked |
| Who's Hiding? | [6846215690](https://apps.apple.com/us/app/id6846215690) | Linked |

Not on the App Store yet: Brain Games Vol 3 (waiting for review), Snack Stacker
(6841486102) and Peg Pop Pinball (6849488844). Google Play has 30 public apps,
which matches the homepage.

**Done on 25 December:** Vol 2 on the App Store, Smart App Banners, the Arcade section on
the three Brain Games pages, public videos, shorter phone homepage, fewer labels, the
ABC and 123 feature graphics, the Scribble Parade clip and steadier loading.

**Arcade icons:** 41 of 58 are with Codex. The brief is in the monorepo at
`docs/audit-briefs/2026-12-25-brain-games-arcade-icons-codex-brief.md`. Save a finished
icon as `apps/<volume>/assets/arcade-icons/<game-id>.webp` and rerun
`scripts/build-app-catalog.mjs`.

## 1. On approval or launch

- **Brain Games Vol 3 on iOS:** follow the [Vol 2 steps](docs/archive/APP-PAGES-2026-12-25.md#p1-done-25-december), add it to
  `IOS_APPS` in `play/funnel.js`, and replace its "iOS version
  planned" note.
- **Snack Stacker on iOS:** ID to `APP_STORE`, regenerate `/go/`, badge, QR,
  Smart App Banner, homepage card.
- **Peg Pop Pinball on iOS:** the same. Its release is manual, so do this after
  Mark releases it.
- Raise the App Store count and homepage test each time.
- **Scribble Parade:** add both store links, QR codes and the store icon, and move
  it out of "Coming soon". Swap the page clip for the YouTube Short only if the
  Short is public and better; the clip plays at once and needs no YouTube cookies.
- Scribble Parade and Brasshawk stay "Coming soon" until their listings open
  publicly.
- Neat Pack gets a video once its new Short is public.

## 2. Store icons on app pages

Show the current store icon, about 72 px, beside the app name on the 20
pages without one: the three Brain Games volumes, Snack Haul, Tabletop Hole,
Pantry Ramparts, Oven to Order, Snack Karts, Neat Pack, Snack Stacker, Tilt
Survivors, Zoo World, Prehistoric Pals, Garden World, ABC, 123, Spelling, Basic
Math, Badgify and Pawsitive Dose. Pawsitive's `assets/icon.png` is an old
design that the page does not use. Take each icon from the app's store files and
save it as WebP. No new art is needed.

## 3. Screenshots to replace

Capture from the current public build. Codex frames and captions them if
captions are wanted. Do not reuse old captures under new wording.

| Order | Pages | Now | Want |
|---|---|---|---|
| 1 | Brain Games Vol 2 and Vol 3 | August to November, before the Arcade | One Arcade screen, one new library screen, best games |
| 2 | Brain Games Vol 1 | Late November | Add one Arcade screen |
| 3 | Space Math | None on the page | Four phone screens |
| 4 | Prehistoric Pals, Garden World, Badgify | August | Match the current Google Play set |
| 5 | 123, Basic Math, Spelling | August | Match the current Google Play set |
| 6 | Mathematics, Earth Science | August and September | Earth Science already has seven captioned Play shots to reuse |

## 4. Worth doing soon

- **In-App Events.** The Brain Games and ABC Christmas events were submitted on
  5 December. Read their results in the January review in the monorepo's
  `docs/IOS-APP-STORE-GROWTH-PLAN.md`.
- **App Store featuring nomination.** Nominate the apps through App Store
  Connect, leading with Snack Haul's Winter Haul and the ABC Christmas books.
  Free and low effort; Mark submits.
- **Thin App Store screenshot sets** (checked 25 December). Spelling and Pantry
  Ramparts have no iPad screenshots. Tabletop Hole shows one iPhone shot, and
  Neat Pack and Oven to Order show two. Add more with each app's next iOS
  version.
- **Newsletter for the other iOS apps.** After the Snack Haul email, one short
  note to Website Leads that Brain Games, ABC and Spelling are on iPhone and
  iPad.

## 5. Polish and later

- **One name per app.** Spelling is "Sentences & Spelling" on the website and
  Play, but "Spelling & Sentence Games" on the App Store. ABC is "ABC Read" on
  Play. The app pages explain this; aligning the names would remove it.
- **Smart App Banner on arcade pages** that promote Brain Games (Hearts,
  Spades, Pinball, Solitaire and others). Try it only after the 10 December
  arcade read, since it adds a bar above games children play in class.
- **Per-app "Live on" tags on the homepage cards** still say Google Play only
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
- App cards use the wide feature graphic, never a phone screenshot: the card crops it to
  2:1. Set `image` in `data/app-catalog.json`, then run `scripts/build-app-catalog.mjs`.
- `build-read-shelf.mjs` also writes the homepage. Rerun it with `--check` after editing
  the bookshelf section there.
