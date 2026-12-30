# Reads plan · 30 December 2026

[Bookshelf](https://www.snackpackuniverse.com/read/) · [November record](docs/archive/READS-2026-11-delivery.md) · [Release notes](docs/RELEASE-NOTES.md)

The shelf has 85 books, 874 story pages, 85 individual PDFs, five collections and eight drawing activities. The first phonics collection includes 11 books. Pat It, Pip!, Sip, Pip!, Nap, Nan! and Sit, Tip! are original six-page web readers. Each has a blending activity and a low-ink practice sheet. Compare starts, finishes, read-aloud use and illustrated PDF taps in the private weekly dashboard. Treat the week of 21 December as a partial launch week.

## Next decisions

| Sydney date | Review |
|---|---|
| By 18 December | Check credits on the five event PDFs and Captain Beakon’s Bell before repackaging. Use the event packager for event titles and preserve compact images. Never run a blanket PDF rebuild. |
| 27 December | Check search matches and misses, visible covers, first actions, starts, halfway, resume, endings, file taps and editor use. Exclude the partial day and split Christmas traffic. |
| 4 January | Compare 14–27 December against 30 November–13 December. Flag the rollout evening. Review 28 December–3 January separately. |
| 8 January | Follow the [holiday review](docs/CHRISTMAS-READS-PUBLICATION.md#january-pilot-and-review). Compare daily starts and completions before Christmas, during 24–26 December and through 7 January. Separate seasonal interest from year-round demand. |
| 11 January | Compare 14 December–10 January against 16 November–13 December. Compare the two new fortnights for measures introduced at launch. Decide on maths placement, the featured books and low-ink expansion. |
| February | Review monthly demand and prepare April if warranted. Sheets are configured through March. Keep the evergreen gallery accessible. |

Run `node scripts/read-site-events.mjs --library --from 2026-12-14 --to 2026-12-27 --json` with read access. Separate direct PDF search traffic from page taps. Avoid collecting typed terms, drawings or browsing histories. For maths, investigate placement first if views are low, cover and copy if opens are low, and the opening activity if readers stall.

## January 2027 · Bookshelf options

Use the 4 January discovery review and 8 January holiday results to decide on 11 January which changes merit a trial. These are proposals for review.

| Priority | Option to revisit | Evidence to check |
|---|---|---|
| High | Rotate one Popular reads cover across reading levels while keeping an easy starting point for phonics. | Compare starts per visible cover and how often readers finish each featured title. |
| Medium | Give existing maths and animal books a more visible place on the shelf. | Compare cover views, opens and starts for each category before adding titles. |
| Medium | Show estimated reading times on story cards. | Check estimates against sample read-aloud sessions and make sure titles remain legible on small screens. |

On 30 December the [13–14 filter](https://www.snackpackuniverse.com/read/?age=13-14) returned one of 85 books, *Captain Beakon and the Bell Across the Bay*. If readers keep starting and finishing the Christmas mystery after the holidays, consider a year-round Captain Beakon mystery for this age group.

Hold further phonics books and printables until the first readers have a full comparison period. Use starts and finishes to judge demand for more stories, and compare low-ink and illustrated PDF taps separately before expanding print options.

## Open checks and held titles

- Verify read-aloud audio, speed, pause and highlighting on Android and iOS. Request a Honduran review of the Copán pair before publishing Spanish text.
- Keep unreviewed Spelling books off the shelf. Defer Safari Morning pending original art. Review Ocean Dive or Jungle Secrets only if Animal Architects shows demand.
- Review the four further ABC candidates and any Pro releases individually using the [held-title history](docs/archive/READS-2026-11-delivery.md). Confirm rights, app access and approval before publishing.
- Check the six ABC lines and three shorter maths editions in `data/read-edition-differences.json` against current sources on the next import. Preserve reviewed website art and recheck source hashes. Website verification does not establish native release status.

## Publication rules and implementation

No sign-up, email capture or ads in `/read/`. Every story page needs reviewed
art, consistent characters and correct visible lesson counts. Copy app text
verbatim; fix source first. Alt text, leads and web-only end questions are
editorial. Free in the app, or explicit approval for free-web Pro content.

| App content | Importer under `scripts/` |
|---|---|
| ABC decodables | `import-decodable-book.mjs` (preserves reviewed shell; pinned art; round-trip guard) |
| ABC full A-Z | `import-alphabet-book.mjs` (26 pages, art pins and hashes) |
| ABC featured story | `import-abc-story.py` |
| Spelling Reading Trail and short reads | `import-reading-trail-book.mjs` |
| Counting | `import-counting-book.mjs` |
| Basic Math | `import-math-story-book.py` |
| Zoo | `import-zoo-book.mjs` (generated-art provenance gate) |

After a reviewed import: `build-webp.mjs` -> `build-read-pdfs.mjs --slug=<slug>
--write` -> `build-read-responsive.mjs` -> `build-read-shelf.mjs` ->
`build-read-social-cards.py` -> `build-breadcrumbs.mjs` ->
`build-play-links.mjs` -> `build-go-links.mjs` -> `build-sitemap.mjs`.
Verify integrity, contrast, shelf, responsive images, social cards, app
parity, PDF prose and phone layout. Push scoped website changes and verify
the live URL before calling a book published. Notify search engines for new
public book URLs using the existing script.

Never bump `sw.js` CACHE for reader code/markup: it wipes saved offline
shelves, and code is network-first. Changed art needs **new web filenames**
because images are cache-first. Bump the importer's per-book `rev` and cover
path. The nested website is a separate Git repository. When local main has
unrelated divergent work, publish a scoped patch on the current remote head;
do not push other sessions' commits or reset their files.

## Historical evidence

- [Archived website plans](docs/archive/README.md).
- Monorepo audit: `docs/READ-AUDIT-2026-10-19.md` and
  `docs/read-audit-2026-10-19.json`.
- Completed monorepo art briefs/reviews/handoffs:
  `docs/archive/read-2026-10-19/README.md`.
- Completed Zoo brief:
  `apps/snackpack-zoo-world/docs/archive/ART-BRIEF-ANIMAL-ARCHITECTS-2026-10-16.md`.
- Accepted historic art limits: Number Nest bundle/tower spine totals and
  Clockwork Concert page 1's slightly low hour hand. Mark accepted them on
  17 October; preserve the records, not a new regeneration task.
