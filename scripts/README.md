# Scripts

Reading publication: [workflow and source/art/PDF safeguards](../docs/READING-PUBLICATION.md).
Use `npm run verify:reads` with companion app sources and `npm run test:reads`
before publishing a reading change. CI explicitly distinguishes committed
publication evidence from a fresh comparison against the app checkout.

## How much to check

Match the checks to what the change can break, and run them once.

- **Wording, titles and descriptions:** rerun the page's generator, then `check-site.mjs`. Look at one page of each layout on a phone size. No browser tests.
- **One game or page:** `npm run test:changed` picks its tests.
- **Shared code such as `theme.js`, `site.css` or `play/store.js`:** push and let the online check run everything.
- **After a fix:** rerun only the check that failed.
- **After a push:** wait for the deployment, then open one or two changed pages. The online check carries on by itself and only needs attention if it fails.

The full browser suite also runs every Sunday, which catches anything the narrower rules miss.

**Keep it this way.** In January 2027 one wording change set off 876 browser tests. `visual-scope.test.mjs` now fails if a small edit would run the full suite again. If it fails, narrow the rule in `visual-scope.mjs` instead of removing the example. Before adding a browser test, check that an existing one doesn't already cover it, and tie it to the pages it tests.

## Before you push

| Script | What it does | When to run |
|---|---|---|
| `check-site.mjs` | Read-only integrity check across every page: dead internal links, missing images/scripts/styles, unparseable JSON-LD, sitemap drift, missing title/canonical/description/beacon, and **`<head>` integrity** (a tag that never closes, or stray text that ends the head early) | **Before every push.** Exits non-zero on errors; `--warn` to report without failing |
| `build-game-counts.mjs` | Keeps every stated game count (arcade, daily hub, Brain Games Vol 1–3) in sync across ~30 places in HTML **and `llms.txt`** | After adding a game anywhere. `--check` to fail instead of fix — that form runs in CI |
| `build-play-links.mjs` | Tags every outbound Google Play link with a `referrer` so Play Console can attribute the install to the site, page and section it came from | After adding any Play link. `--check` to fail instead of fix — that form runs in CI |
| `build-go-links.mjs` | Generates the `/go/<surface>/<campaign>/<app>/` interstitials that make outbound Play clicks countable, and points every store link on the site at one | After adding an app, a page, or any Play link. `--check` to fail instead of fix — that form runs in CI |
| `build-newsletter-cta.mjs` | Inserts the Brevo email-signup block on every app page — the only capture point readers of those pages ever see | After adding an app page. `--check` to fail instead of fix — that form runs in CI |
| `check-live.mjs` | Asks the **deployed** origin whether every asset the repo declares actually resolves: manifest icons, the `sw.js` `SHELL` array, every `og:image`/`twitter:image` | **After every deploy.** `check-site.mjs` validates the repo against itself and so cannot catch a file that was built but never committed |
| `notify-search-engines.mjs` | Submits `sitemap.xml` to Google via the Search Console API, and pushes URLs to Bing/Yandex via IndexNow | Automatic IndexNow on main. Use the local command for direct Google and Bing submissions after live checks. |
| `report-referrals.mjs` | Reports who sends traffic here, separating **AI assistants** (ChatGPT, Claude, Perplexity, Gemini…) from search, direct and known bots. Search Console cannot see referrals at all | Monthly, and whenever deciding if more guide pages are worth building |
| `read-site-events.mjs` | Summarises the anonymous GoatCounter counts (game starts, wins, dailies, friend tables, play-time bands, Honduras share; book starts/finishes; hub clicks). Key: the "### read access" section of `~/billing/goatcounter.txt`, or `GOATCOUNTER_TOKEN` | When reading the arcade plan's measurements, e.g. `--from 2026-11-26 --to 2026-12-10` |

The `<head>` check exists because presence is not the same as parses. Fourteen
privacy pages once shipped a canonical `<link>` with no closing bracket — which
swallowed every `og:*` meta after it as its own attributes, losing `og:title` —
followed by a stray `>` that terminated `<head>` early and reparented both
stylesheets, the fonts, the manifest and the favicon into `<body>`, rendering a
literal `>` as the first visible character on the page. Every other check in
this script passed on those pages the whole time.

## Visual baselines are Linux-generated — do not refresh them on Windows

`npm run test:visual` compares six arcade surfaces (hub, 2048, sudoku,
solitaire, water-sort, stats) against `tests/visual/__screenshots__/`. The
snapshots are shared across platforms — `snapshotPathTemplate` has no
`{platform}` segment — and they were generated on Linux.

Measured 2026-09-16, same commit, same suite:

| | CI (Linux) | A Windows dev box |
|---|---|---|
| passed | 43 | 34 |
| failed | 6 (hub only) | 15 (hub, plus 2048/solitaire/water-sort on **mobile**) |

So nine snapshots render outside the 2.5% tolerance on Windows while being
correct in CI. `npm run test:visual:update` on Windows would make the hub pass
and push those nine into failure — swapping one red for a worse one. The
existing 5% allowance for `sudoku · mobile` is a symptom of the same split.

**To re-baseline you do not need a Linux box.** The failing CI job already
uploads every rendered screenshot as the `arcade-visual-diff` artifact, and the
`-actual.png` files in it *are* Linux renders of the current page — exactly what
a re-baseline would produce:

```bash
run=$(gh run list --workflow='Check website' --limit 1 --json databaseId --jq '.[0].databaseId')
gh run download "$run" -n arcade-visual-diff -D /tmp/diff
# /tmp/diff/test-results/arcade-<slug>-·-<theme>-·-<viewport>/<snapshot>-actual.png
cp /tmp/diff/test-results/arcade-hub-·-cream-·-desktop/hub-cream-desktop-actual.png    tests/visual/__screenshots__/hub-cream-desktop.png
```

Two things to check before copying one in, because this blesses whatever CI
rendered as correct:

1. **The artifact's commit must still match.** `gh run view <run> --json headSha`,
   then confirm the page has not changed since:
   `git diff <sha> HEAD -- play/index.html play/play.css`.
2. **Look at the image.** A regression makes a page taller just as readily as new
   content does. Crop the region around the size change and compare it against
   the old baseline — when this was last done, the hub had gained exactly one
   game card (Last Bastion's, added 2026-09-12), which is what a legitimate
   growth looks like.

A stale baseline shows up as a *size* mismatch in the failure output (e.g.
"Expected an image 1280px by 4367px, received 1280px by 4392px"); a platform
difference shows up as a pixel-ratio difference at the same dimensions. That
distinction tells you which of the two problems you have before you touch
anything.

`check-site.mjs` scans static markup only — `<script>` blocks are stripped
first, because several pages build HTML by string concatenation and matching
inside those produces nonsense targets like `' + href + '`.


## The /read/ bookshelf

The plan, rules and held-back list live in `READ-PLAN-2026-10.md`. The scripts:

| Script | What it does | When to run |
|---|---|---|
| `build-read-shelf.mjs` | Generates everything that depends on shelf order from one `SHELF` list: hub groups and stage chips, the `ItemList` JSON-LD, the PDF count, each book's share buttons, "Next story" link and the extra `Book` schema fields (age range, pages, language, PDF, educational alignment), the homepage `#read` section, and `read/offline-manifest.json` | After adding or reordering a book. `--check` to fail instead of fix |
| `build-read-social-cards.py` | A 1200×630 share card per book (`read/<slug>/social-card.jpg`) and its `og:image`/`twitter:image` tags | After adding a book or changing a title. `--check` to fail instead of fix |
| `build-sound-cards.py` | Builds `/read/sound-cards/` (one print page per stage) and appends its print CSS once | After adding a stage or Reading Trail step |
| `import-decodable-book.mjs` | Imports an ABCs-app decodable reader | Per book, then the shelf steps in `READ-PLAN-2026-10.md` |
| `import-reading-trail-book.mjs` | Imports a Sentences & Spelling Reading Trail book (text verbatim; alt text in its `BOOKS` map) | Per book |
| `import-zoo-book.mjs` | Imports a free Zoo World story book verbatim, in the landscape reader layout with its fact sources linked. Refuses any page image not recorded as generated in the app's `assets/books/GENERATED_ART.md` (most Zoo art is stock photography) | `--id=<id>` for a dry run with the provenance check, then `--write`; then the usual /read/ build chain |
| `import-counting-book.mjs` | Imports a free 1-2-3 Counting story verbatim, with a tap-to-answer question on every page. Loads the app's own TypeScript so art resolves as the app's reader does, and pins the reviewed image file per page: it refuses a page whose art has changed since the quality read, a Pro book, or a page without art | Dry run lists every entry; `--id=<id> --write` for one book; its header lists which books were read and why the rest wait |
| _all importers_ | **Replacing a live book's art:** set `rev` on its `BOOKS` entry (2, 3, ...) so page images publish under new names (`page-3-r2.jpg`); sw.js serves images cache-first, so new art at an old URL stays stale for returning readers. Update any SHELF `cover` that points at a page image, then delete the old files | |
| `import-abc-story.py` | Imports a free ABC & Alphabet featured story (e.g. Pocketful of Sounds) as a read-aloud picture book: text, sound-to-find and say-it-together lines verbatim from `curatedFeaturedStories.ts`, art as the app's reader resolves it (`miniStoryHeroArtwork.ts`), converted to JPEG for the PDF builder. Pins the reviewed image per page like the Counting importer | Dry run lists every entry; `--id=<id> --write`; shelf group `more` |
| `import-math-story-book.py` | Imports a free Basic Math story, resolving art the way the app does (`illustrationId ?? page.id`) and converting WebP to JPEG for the PDF builder (centre-cropped to 3:2, so a 4:3 page is not squashed) | Per book; its docstring lists which books are held back and why |
| `build-read-pdfs.mjs` | One printable PDF per book with the common print footer; ends with a questions page (prompts, maths questions, end question; answers below a fold line) extracted from the book's HTML, so re-run it after any text change | `--slug=<slug> --write` per new book |
| `build-read-responsive.mjs` | Makes 480/800/960 px WebP sizes of every book picture (ImageMagick, from the JPEG/PNG original) and gives each `<source>` a `srcset` + measured `sizes`. Widths and the measurements behind them live in `lib/read-srcset.mjs` | After any importer, **before** `build-read-shelf.mjs`. `--check` (no ImageMagick needed) runs in CI |

## Google Play QR codes

Generate a website-ready PNG from the Android application ID. Install the QR
encoder in a Python virtual environment, then run the generator.

```bash
python3 -m pip install "qrcode[pil]==8.2"
python3 scripts/generate-play-qr.py snack-haul com.snackpackuniverse.snackhaul
```

The script writes `assets/qrcodes/qr-code-<app-slug>.png` and encodes the
public Google Play URL. You can generate it before the listing goes live.
For Snack Haul, remove the opening and closing tags of the
`snack-haul-play-qr` template when publishing the Play badge.

## Install attribution

`build-play-links.mjs` rewrites every outbound Play link to carry:

```
&referrer=utm_source%3Dwebsite%26utm_medium%3D<surface>%26utm_campaign%3D<page>
```

`referrer` is the parameter Google Play actually reads — a plain `utm_source=`
on the store URL is ignored, which is why the UTM pairs are URL-encoded *inside*
it. `<surface>` is the kind of page (`arcade`, `guide`, `app-page`, `read`,
`daily`, `privacy`, `worldcup`, `home`), `<page>` is the individual slug. Read
the results in Play Console under **Acquisition reports → traffic source**.

Two things it deliberately leaves alone:

- **JSON-LD blocks.** Thirteen app pages carry the Play URL as the schema.org
  entity's `url`/`downloadUrl`. That is an identity claim about the app, not a
  click target, so tagging it would be wrong.
- **`play/funnel.js`.** It builds its URL in JavaScript, so no HTML walk can see
  it. Since 2026-08-23 its default and every `window.SP_PLAY_URL` override go
  through a `/go/` interstitial instead of straight to Play, so there is usually
  no Play URL left in them to tag. This script still *asserts* the default is
  one of the two acceptable shapes — a `/go/` interstitial or a tagged Play URL
  — because an assertion that passes only because it found nothing to check is
  worse than none. See **Counting download clicks** below.

Unlike `check-site.mjs`, this one does **not** strip `<script>` blocks — the
`window.SP_PLAY_URL` overrides live inside them.


## Who sends people here (incl. AI assistants)

```bash
npm run report:referrals                          # last 30d vs prior 30d, records a row
node scripts/report-referrals.mjs --days=7
node scripts/report-referrals.mjs --host=chatgpt.com   # which pages it sent to
node scripts/report-referrals.mjs --history            # the long trend
node scripts/report-referrals.mjs --no-write           # report without recording
```

Every default run appends a dated row to `data/referral-history.json`, replacing
any existing row for the same date and window rather than stacking duplicates.
**That file is committed on purpose.** Cloudflare's retention is short, so the
history is the only way to answer "did assistant traffic grow across the
autumn?" -- which is the question the guide-page bet is judged on.

Added 2026-09-19, when `chatgpt.com` appeared referring ~60 pageviews in 30 days
against `www.google.com`'s 40 — having been **zero** the month before. An LLM had
become a discovery channel the size of organic search and nothing measured it.

Two traps this output is built to stop you falling into:

| Trap | Why it matters |
|---|---|
| Counts bucket to the **nearest 10** | A row reading `10` may be 5 or 14. Read the shape, never a single row. The script prints `flat within bucketing` rather than a fake delta for any change of ±10 |
| Cloudflare **counts bots** | `mokka.corp.google.com` is Google's internal Play review tooling, not an audience. It is labelled in the output so it is never mistaken for one |

The two `cfat_` tokens in `api-tokens/web-analytics.txt` are **dead**. The working
Cloudflare token lives in the backup env file; override with `SNACKPACK_CF_TOKEN`
or point `CF_ENV_FILE` at another env file. A missing token reports *skipped* and
exits 0 — never a zero, because a zero here is a finding and a fake one is a lie.

## Telling search engines something shipped

The **Notify search engines** workflow checks new sitemap entries and changed
HTML and PDF files on pushes to main. It waits for matching live files before
sending the URLs to IndexNow. Inspect failed runs for stale files or a newer
deployment. Google reads the existing sitemap. The workflow never uploads
local credentials or uses the direct Bing quota. To preview a committed change,
run `PREVIOUS_SHA=$(git rev-parse HEAD^) node scripts/notify-search-engines.mjs --deployed --dry-run`.

For a local submission to all three channels, pass the affected URLs.

```bash
node scripts/notify-search-engines.mjs                 # sitemap + every URL
node scripts/notify-search-engines.mjs <url> [<url>…]  # just these URLs
node scripts/notify-search-engines.mjs --dry-run       # show, send nothing
```

It now notifies **three** channels: Google (`sitemaps.submit`), IndexNow
(Bing/Yandex/Seznam/Naver) and **Bing directly** via `SubmitUrlBatch`, which has
its own 100/day, 1200/month quota that was sitting idle. Over quota it spends it
on arcade pages and guides first, pushing `/privacy/` and `/apps/` to the back.

Two things that cost a debugging round trip, now handled:

- **`SubmitUrlBatch` answers `{"d":null}` on success.** The body proves nothing,
  so the script confirms against the `GetUrlSubmissionQuota` delta instead, and
  reports a mismatch as a failure.
- **The Bing key cannot be found by shape.** `web-analytics.txt` also holds a
  Cloudflare account id and other 32-char hex strings, so taking the first match
  picks the wrong one and Bing answers `InvalidApiKey` -- which the first cut
  then reported as *"daily quota already spent"*, silently skipping Bing
  forever. It now probes each candidate and separates an auth failure from a
  genuinely exhausted quota.

**Do not reach for the old ping URLs.** Both are dead, verified 2026-08-15:

| Endpoint | Status |
|---|---|
| `google.com/ping?sitemap=…` | **404** — retired in 2023 |
| `bing.com/ping?sitemap=…` | **410 Gone** |

What replaced them, and what this script uses:

- **Google** — the Search Console API's `sitemaps.submit`, authenticated with
  the service account. The key is not in this repo; set `SNACKPACK_GSC_KEY` to
  its path. Unset, the Google half is skipped with a warning instead of failing.
- **Bing, Yandex, Seznam, Naver** — IndexNow, which needs no credentials but
  does need `900693c096558a71b548e48b92b33acd.txt` served from the site root.
  That file is a **public ownership token, not a secret** — the receiving engine
  fetches it to confirm we control the domain, so it is committed on purpose.
  A `202` response means the key has not been validated yet, which is the normal
  answer on the first run after the file goes live.

Worth running deliberately rather than trusting the crawler: as of 2026-08-15
Google had last downloaded the sitemap four days *before* `/read/`,
`/play/daily/` and `/play/snackwords/` existed, and `/play/thirteen/` — the
single best-ranking page on the property — had gone 21 days without a recrawl.


## Card game deal pools

| Script | What it does | When to run |
|---|---|---|
| `mine-solitaire-seeds.js` | Regenerates the verified-solvable deal pool baked into `play/solitaire/index.html` | Only if you want more/different Solitaire deals, or you change the shuffle |
| `verify-freecell-deals.js` | Checks every deal in the `CHECKED` pool in `play/freecell/index.html` is winnable | After editing that pool. Exits non-zero if any deal is unsolvable |
| `klondike-solver.js` | Shared Klondike solver used by the miner. Not run directly | — |

### Why Solitaire uses a pool

Klondike solvability can't be decided fast enough to do it in the browser. The
page used to run a bounded on-device search per deal; measured live, it timed
out on ~86% of deals — and on **100%** of Draw 3 deals — then dealt an
unverified, sometimes unwinnable shuffle anyway, after a ~2 second wait.

Now the seeds are verified offline and baked into the page, so dealing is
instant (~1ms) and every deal is winnable. Each seed is solved under **both**
Draw 1 and Draw 3, so one pool covers both modes.

```
node scripts/mine-solitaire-seeds.js [target] [budget]     # default 1000 seeds
node scripts/verify-freecell-deals.js
```

`mine-solitaire-seeds.js` rewrites the `var VERIFIED_SEEDS = [...]` line in the
Solitaire page in place. It takes several minutes.

The solver omits foundation→tableau moves, which makes it *incomplete but
sound*: it can miss some winnable deals (those seeds are simply discarded), but
anything it accepts genuinely is winnable.

---

Two scripts manage the World Cup hub. They do different jobs — don't mix them up.

| Script | What it does | Who runs it |
|---|---|---|
| `update-world-cup-data.mjs` | Pulls **live scores** from API-FOOTBALL and updates `data/world-cup-2026.json` | **GitHub Actions, automatically, every 5 minutes.** You never run this by hand. |
| `build-world-cup.mjs` | Rebuilds the **12 group pages** (`world-cup/group-a/` … `group-l/`) from the data tables inside the script | **You**, only when you change the group pages. |

`data/world-cup-2026.json` is the single source of truth for scores and fixtures.
Every page (`bracket`, `schedule`, `teams`, and the 12 group pages) reads it at
runtime, so when the robot updates that file, every page updates automatically.

---

## Rebuilding the group pages

Do this **only when you want to change the group pages themselves** — fix a
fixture, change wording, or adjust layout. You do **not** run this for score
updates (the GitHub Action handles those).

1. Open a terminal in this project folder.
   In VS Code: open the project, then **Terminal → New Terminal**.
2. Run:
   ```
   node scripts/build-world-cup.mjs
   ```
   You should see:
   ```
   Left data/world-cup-2026.json untouched (it is updated automatically by GitHub Actions).
   Wrote 12 group pages (world-cup/group-a … group-l).
   ```
3. Commit and push the rebuilt pages:
   ```
   git add world-cup/
   git commit -m "Rebuild World Cup group pages"
   git push
   ```

By default this script **does not** touch `data/world-cup-2026.json`, so it can
never wipe out the live scores.

---

## Special case: the draw changed

If the actual group draw changes (which teams are in which group), or you need to
reset the schedule from scratch:

1. Edit the `GROUPS`, `FLAGS`, and `SCHEDULE` tables near the top of
   `scripts/build-world-cup.mjs`.
2. Run it **with the `--seed-data` flag**:
   ```
   node scripts/build-world-cup.mjs --seed-data
   ```
   This also rewrites `data/world-cup-2026.json` from your edited tables. The next
   automatic GitHub Actions run (within 20 minutes) layers live scores back on top.

Use `--seed-data` rarely. For everyday changes, leave it off.

---

## Live-data automation (reference)

The workflow `.github/workflows/update-world-cup-data.yml` runs every 5 minutes
and commits `data/world-cup-2026.json` when scores change. It needs a repository
secret `API_FOOTBALL_KEY`. Setup notes are archived at `docs/archive/WORLD-CUP-DATA-AUTOMATION-2026.md` (tournament over; workflow disabled 2026-10-15).

## Counting download clicks

Cloudflare Web Analytics is the only analytics on this property, it is the
beacon-only free tier, and that tier has **no custom events** — so an `onclick`
handler on a store link has nowhere to report to. The one thing Cloudflare
counts is a page view of a real page a real browser renders.

So every clickable Play link goes through a `noindex` interstitial that loads
(and is therefore counted), then hands the visitor straight on to Play via
`location.replace`. The path is the funnel:

```
/go/<surface>/<campaign>/<app>/
     |         |          `-- which app they went to get
     |         `------------- which page they clicked from
     `----------------------- what kind of page that was
```

Read it in Cloudflare under page views, filtered to `/go/`.

`build-play-links.mjs` recovers `<surface>` and `<campaign>` from that path, so
each interstitial sends the **byte-identical referrer** the direct link sent and
Play Console series stay continuous rather than restarting.

Both scripts share `lib/play-surface.mjs`. They must agree: one generates the
interstitials, the other tags the Play URL inside them, so a divergent idea of
"surface" would file every click under the wrong campaign and make the two
`--check`s fight each other forever.

### What is deliberately excluded

- **JSON-LD.** Those Play URLs are identity claims about the app, not click
  targets.
- **`/privacy/`.** Measured over ~1,070 views in a week on 2026-08-06, the
  privacy-page store CTA moved nothing — that traffic is Play reviewers and
  bots. Counting it would mostly add bot noise, and a redirect hop does not
  belong in a reviewer's path through a compliance page.

### The arcade funnel modal

`play/funnel.js` builds its link in JS, so no HTML walk can see it. Both its
per-page `window.SP_PLAY_URL` overrides and its built-in `DEFAULT_PLAY_URL`
are regenerated by `build-go-links.mjs` and asserted by `build-play-links.mjs`.

Two things to keep in mind if you edit it:

- The modal shares the **same** interstitial as the page's inline link. The
  question worth answering is "did this page send anyone to the store", not
  which control they used.
- Those URLs must stay **absolute**. `playTarget()` tests `/^https?:/` to decide
  on a new tab, so a root-relative path silently stops the modal opening Play
  in a new tab.

### Adding an app or a page

Just run the generator — it is idempotent and self-migrating. It rewrites raw
Play links *and* interstitial links already in an older layout, then deletes any
interstitial nothing points at any more.

## Email capture on app pages

`build-newsletter-cta.mjs` inserts a marker-delimited signup block
(`<!-- newsletter:generated -->`) as the last section before `</main>` on all
18 app pages, posting to the **same Brevo list** as the homepage form.

Why it exists: measured 2026-08-23, the site's only email capture was the Brevo
form near the *foot of the homepage* — a page that drew 28 impressions in 28
days. The app pages are where referral traffic actually lands, and they had no
capture at all. Search is not the fix for them either: over 90 days all 18 app
pages together drew **0 clicks and 37 impressions**, and the Prehistoric Pals
page drew zero. Those pages get read because someone linked to them, so the only
thing worth optimising is what happens to a reader who is already there.

Three fields are Brevo's contract, not decoration — dropping any one makes
submissions fail or get rejected silently:

| Field | Why |
|---|---|
| `EMAIL` | the subscriber |
| `GDPR_CONSENT` (`value="1"`, required) | the list has consent enabled |
| `email_address_check` | honeypot; must be present and empty |
| `locale` | `en` |

The form endpoint is a **public** Brevo form URL, not a secret — same one the
homepage uses — which is why it can live in the repo.

Styling uses theme tokens only (`--surface-strong`, `--ink`, `--bg-soft`), so
background and text move together across cream/dark/light. Pinning a literal
background while letting text follow the theme is exactly the bug
`check-contrast.mjs` exists to catch.

## Discovery through to sales

Run `npm run report:discovery` locally from the website checkout. The report
uses the existing Cloudflare, GoatCounter and monitor credentials. Set
`SNACKPACK_UNIVERSE_DIR` to the parent monorepo in a standalone checkout.
Use `-- --scorecard=/private/path/scorecard.txt` to reuse the stdout of
`scorecard.py --days 28 --no-save`. Keep all reports outside the published site.

For Bing Webmaster Tools choose AI Performance, 30 days, Pages. Supply
`--citations=/private/path/bing.json` with from and to dates, numeric total,
and a pages array of objects with page and citations fields. Preserve the
source dates and label partial tables. A citation may generate no clicks.
Compare trends within each source. A visit, game start, store click, first
download and purchase can all represent different people.

Apple campaign tags start with guide- followed by the short code in
build-app-catalog.mjs. Play uses the guide slug as the campaign. QR scans
use the existing app codes. The report contains no visitor IDs. Small counts,
opt-outs and delayed store reports make per-source sales estimates unreliable.

### Studio, 3D games and app listings

Run `node scripts/build-app-catalog.mjs` after changes to the catalogue, home navigation, theme block or studio templates. Verify with `node scripts/check-site.mjs`. The build owns the three studio pages, publisher metadata and the introduction to llms.txt. Run `node scripts/build-game-counts.mjs` after changing the browser arcade.

Every app also needs an entry in data/app-about.json: two to four plain sentences covering the genre, what you do, what is free and the devices. The build fills the `about-game` markers on its page. Update the entry when free content or store availability changes.

For a title with verified art sources, add an `art` entry to data/app-catalog.json. Use `blender` for documented modelling, rendered artwork or development studies. Use `game3d` for 3D gameplay. The two flags are independent. Explain the actual work in `note` and check it against the shipped version. The gallery excludes upcoming titles. Teeter Racers studio views use the hatchback in art/car.py, with matching Blender camera and lighting. Grand Delivery uses the Tiny Tracks hh-12 look development render.

Use SnackPack Studios for the publisher and SnackPack Universe for the site and YouTube channel. Keep operator disclosures readable and exclude the contact block from Google snippets with a data-nosnippet span. Do not copy personal details into marketing fields.

For the next store listing revision, lead with the title's play experience and current free content. Use the verified art note where relevant. For example, “Race across the kitchen counter in Teeter Racers. We built the toy cars in Blender and baked the light into miniature tracks. Try three tracks free.” Keep each store's copy specific to that platform and retain purchase, support and privacy information.
