# iOS apps on the website (plan of record)

Started 3 December 2026, updated 25 December. Covers how snackpackuniverse.com presents and links the
SnackPack iOS apps. App releases themselves follow the monorepo release
procedure; this plan only lists what the website, store listings and channels
need around them. Shipped work is logged in [release notes](docs/RELEASE-NOTES.md).

## Where things stand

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

- Good Luck Parking's page has both store badges, QR codes, the Smart App Banner
  and a directory listing (19 December).
- The Snack Karts and Who's Hiding pages link to Google Play (19 December).
  Oven to Order returned to Google Play and its store links were verified on 21 December.

- The Snack Haul launch email was sent on 12 December
  ([notes](docs/archive/SNACK-HAUL-LAUNCH-EMAIL-2026-12.md)). App Store links
  carry Apple's `pt` and `ct` campaign tags.

## Store page audit, 25 December 2026

Every app page, the [apps directory](apps/index.html), the homepage and the live
store listings were compared. Decisions are Claude's recommendations. None of the
page changes below has been made yet.

| Idea | Decision | Why |
|---|---|---|
| Add App Store links for Brain Games Vol 2 | **Accept, do first** | The app is live, but its page says "iOS version planned" |
| Raise the homepage App Store count | **Accept** | It says 16. It should say 17 |
| Smart App Banner on every live iOS app page | **Accept** | Seven pages lack the one-line tag |
| Send iPhone players from the arcade to every live iOS app it promotes | **Accept** | `play/funnel.js` still tells them Vol 2 is "on Android" |
| Add an Arcade section to the three Brain Games pages | **Accept** | See [Brain Games Arcade section](#brain-games-arcade-section) |
| Add videos that are already public | **Accept** | Oven to Order and Atlas Quest have Shorts but no video on their pages |
| Replace old screenshots on the learning and nature pages | **Accept, after new captures** | Most date from August, several versions ago |
| Vol 3, Snack Stacker and Peg Pop App Store links | **Accept, on approval** | A link before release would be broken |
| Redraw the app icons | **Reject** | Ten pages carry their own icon and all ten match Google Play today |
| Put the store icon on pages that lack it | **Accept, after P1** | Twenty pages show none, so visitors cannot match the page to the store. The icons already exist |
| New graphics or screenshots for the 15 pages refreshed 20–24 December | **Reject** | Already current |
| Remake the existing QR codes | **Reject** | Each page has a code for every store it links to, except Vol 2 on iOS |
| New videos for all the learning apps | **Reject for now** | Costly, and there is no sign that video brings installs to those apps |
| Show all 192 web games on the app pages | **Reject** | Most are not in the apps, so it would mislead |

### P1. Done 25 December

All eight items below are on the site. `IOS_APPS` in `play/funnel.js` is still
kept by hand; add Vol 3 there when it goes live. The Arcade lists come from
`scripts/build-app-catalog.mjs`: save a finished icon as
`apps/<volume>/assets/arcade-icons/<game-id>.webp`, rerun the script, and the game
gets its picture.

1. **Brain Games Vol 2 on iOS.**
   - `data/app-catalog.json`: set `apple` to
     `https://apps.apple.com/us/app/thirteen-ludo-brain-games/id6850524240`.
   - `scripts/build-go-links.mjs`: add Vol 2 to `APP_STORE`, then run it.
   - `python scripts/generate-app-store-qr.py` for a new
     `qr-code-brain-games-vol-2-ios.png`. Scan it before publishing.
   - App page: App Store button in all three download blocks, iOS QR code, Smart
     App Banner, "iOS, Android" in the app schema, and new wording for the
     "iOS version planned" note and the FAQ. Say that the App Store calls it
     **Thirteen & Ludo: Brain Games**, so people know it is the same app.
   - Homepage iOS cards and the Apple button and iPhone filter in the apps
     directory.
   - Keep the `pt` and `ct` campaign tags used by the other Apple links.
2. **Homepage count** from 16 to 17. Update
   `tests/visual/homepage-events.spec.mjs` in the same change.
3. **Smart App Banner** (`apple-itunes-app`) on `atlas-quest`, `lilyhook-bay`,
   `little-jar-worlds`, `oven-to-order`, `pantry-ramparts`, `tiny-tracks` and
   Vol 2.
4. **Arcade routing.** Add `braingames2` to `IOS_APPS` in `play/funnel.js`.
   Better, generate that list from the catalogue's `apple` values, because this
   is the second hand-kept copy to fall behind.
5. **Nertz.** The Vol 1 page says "iPhone & iPad" and counts 25 games on
   Android. Nertz has no platform limit in the app source, and the unpublished
   Play listing already says 26. Confirm it in the public Android 3.14.0 build,
   then set `vol1` to 26 in `data/game-counts.json`, run
   `build-game-counts.mjs`, and drop the iPhone-only wording on the Vol 1 page,
   homepage and catalogue. If Nertz is missing on Android, change nothing.
6. **Brain Games Arcade section**, specified below.
7. **Videos already public.** Use the site's existing click-to-play block, never
   an autoplaying embed.
   - Oven to Order: `j6zE-3yVJSk`, with `ugtR0Z4fs9k` as the text link.
   - Atlas Quest: `gIq0_y1VsFE`.
   - Brain Games Vol 1: add the Arcade Short `23sjIldcnz4`. The current trailer
     is titled "25 Offline Games".
   - Brain Games Vol 3: add `jzkH24PMHDY`, which shows the Arcade.
8. **Homepage row.** Add Tiny Tracks and Peg Pop to "New on Google Play" if the
   row has room.

**Done when:** `check-site.mjs` shows no new failures, the homepage and `/go/`
tests pass, the new QR code scans to the right listing, and each changed page has
been checked live at phone and desktop width.

### Brain Games Arcade section

Each app has an Arcade beside its main library. The pages show only the library.

| Volume | Main library | In the Arcade | Also in that library | Different games in total |
|---|---|---|---|---|
| 1 | 26 | 19 | Dominoes, Gin Rummy, Mancala, Nine Men's Morris | 41 |
| 2 | 24 | 18 | Binairo, Star Battle | 40 |
| 3 | 24 | 21 | Akari, Bridges, Five in a Row, Shikaku, Tents & Trees | 40 |

**Placement.** Straight after "Browse the games" or "Every game in Vol N". The
library stays first, since those games are deeper.

**Contents.**

- Heading "And 15 more in the Arcade" (16 on Vol 2 and Vol 3), with one line: "Quick puzzles and table
  games, included in the app. Try any of them free in your browser."
- Games with finished pictures appear as tiles in the page's existing grid
  style. Games still using a stand-in picture appear as a plain list of names.
  Seven games share one red or gold stone and eleven show a lone chess piece, so
  a tile grid would look repetitive. Each name becomes a tile when its icon
  arrives.
- Every tile and name links to its free web version. One link at the end opens
  `/play/brain-games/arcade/?vol=N`.
- Leave out games that are already in that volume's library, so nothing appears
  twice on a page. That is why the headings say 15, 16 and 16.

**Wording.** Say "26 games plus 15 more in the Arcade" or "41 games". Do not say
"double the games": the true rise is about 60 to 70%. Koi-Koi stays unlisted
while it is hidden in the app.

**Build.** Generate the section from `play/brain-games/arcade/catalog.js` between
marker comments, skipping `port: true` entries because those are web copies of
library games. Add an `arcadeExtra` number per volume to `data/game-counts.json`,
checked against the catalogue by `build-game-counts.mjs`. Use lazy-loaded WebP at
256 px. The current source pictures total 2.3 MB, too heavy to load as they are.

**Icons.** 17 of 58 are finished and 41 need their own. The brief for Codex is in
the monorepo at `docs/audit-briefs/2026-12-25-brain-games-arcade-icons-codex-brief.md`.
The section does not wait for them.

### Store icons on app pages

After P1, show the current store icon, about 72 px, beside the app name on the 20
pages without one: the three Brain Games volumes, Snack Haul, Tabletop Hole,
Pantry Ramparts, Oven to Order, Snack Karts, Neat Pack, Snack Stacker, Tilt
Survivors, Zoo World, Prehistoric Pals, Garden World, ABC, 123, Spelling, Basic
Math, Badgify and Pawsitive Dose. Pawsitive's `assets/icon.png` is an old
design that the page does not use. Take each icon from the app's store files and
save it as WebP. No new art is needed.

### On approval or launch

- **Brain Games Vol 3 on iOS:** repeat P1 step 1 and replace its "iOS version
  planned" note.
- **Snack Stacker on iOS:** ID to `APP_STORE`, regenerate `/go/`, badge, QR,
  Smart App Banner, homepage card.
- **Peg Pop Pinball on iOS:** the same. Its release is manual, so do this after
  Mark releases it.
- Raise the App Store count and homepage test each time.
- Scribble Parade and Brasshawk stay "Coming soon" until their listings open
  publicly.
- Neat Pack gets a video once its new Short is public.

### Screenshots to replace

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

### P2. Worth doing soon

4. **In-App Events.** The Brain Games and ABC Christmas events were submitted on
   5 December. Read their results in the January review in the monorepo's
   `docs/IOS-APP-STORE-GROWTH-PLAN.md`.
5. **App Store featuring nomination.** Nominate the apps through App Store
   Connect, leading with Snack Haul's Winter Haul and the ABC Christmas books.
   Free and low effort; Mark submits.
6. **Thin App Store screenshot sets** (checked 25 December). Spelling and Pantry
   Ramparts have no iPad screenshots. Tabletop Hole shows one iPhone shot, and
   Neat Pack and Oven to Order show two. Add more with each app's next iOS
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
