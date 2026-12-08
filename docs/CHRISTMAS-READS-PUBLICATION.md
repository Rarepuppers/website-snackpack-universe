# Christmas picture books publication

Published sources live in `data/web-books.json` and `data/web-originals/`. The companion repository holds the reviewed PNG masters and local handoffs under `docs/christmas-picture-books-2026/`.

Each web original has a separate cover, numbered story pages, responsive WebPs, JPEG fallbacks, a selectable-text printable, a share card, offline resources and sitemap entries. The local manifest supplies page count, age range, reading level and optional chapter starts.

To import one reviewed original, pass the absolute companion Christmas directory, relative book folder and web slug:

```powershell
python scripts/import-christmas-books.py <absolute-source-directory> --book sequels/<slug> <slug>
node scripts/build-read-pdfs.mjs --slug=<slug> --write
```

Rebuild responsive markup, social cards, shelf, breadcrumbs and sitemap. Preserve the reviewed WebP bytes from the source manifests when the responsive builder regenerates files. Inspect every page of the printable before refreshing release evidence. Retain the source evidence for other titles.

```powershell
node scripts/check-christmas-publication.mjs --write-evidence --source-root=<absolute-source-directory>
node scripts/check-christmas-publication.mjs
node scripts/check-read-publication.mjs
```

The refresh compares website prose, paragraphs, chapter starts, and alt text to the reviewed manifests. It compares WebP, JPEG and PDF hashes to delivery evidence. With a source directory, it also verifies original master hashes. CI can verify the committed evidence without a companion checkout.

Run the Reads browser suite to verify the new readers, age filters, images and chapter links. Run the scoped check with `--source-root` for web-original source parity. The broader `--require-apps` check applies to app exports and has previously identified unrelated source drift in `centi-peeds-below-zero-burrow`.

## Seasonal picks and family reading guide

The Christmas event page pins *One More Story Before Santa* on 24 December and *The Last Parcel Under the Tree* on 25 December in the reader’s local time. Other days use the regular rotation. The event data is in `scripts/lib/read-events.mjs`.

Edit `data/christmas-reading-guide.json` to change the web and printable guide together. Run these commands with Node and Python with ReportLab installed:

```sh
python3 scripts/build-christmas-reading-guide.py
node scripts/build-read-events.mjs
```

Open both PDFs and check the single-page layout, clickable book links and bottom-right website address at actual size. Run the Christmas browser spec to check the midnight transition and both downloads.

## Summer Christmas books

Package only after each painting has been accepted. The companion packager accepts the Christmas event flag and adds the clickable website footer to the cover and story pages. Keep the title's source README intact:

```sh
python3 docs/reads-events-bookshelf/package-event-book.py <absolute-book-folder> --event christmas --keep-readme --card-script <absolute-website-folder>/scripts/build-read-social-cards.py
```

Import under the Christmas source directory and copy its reviewed PDF directly:

```sh
python3 scripts/import-christmas-books.py <absolute-source-directory> --book sequels/<slug> <slug> --use-reviewed-printable
node scripts/build-read-responsive.mjs
node scripts/build-read-shelf.mjs
node scripts/build-read-events.mjs
python3 scripts/build-read-social-cards.py --slug=<slug>
node scripts/build-breadcrumbs.mjs
node scripts/build-read-shelf.mjs
node scripts/build-sitemap.mjs
node scripts/check-christmas-publication.mjs --write-evidence --source-root=<absolute-source-directory> --book=<slug>
```

The second shelf build refreshes the offline manifest after the social-card and breadcrumb builders change reader HTML. The Summer Christmas section is derived from the released titles in the web-original registry. The six woodland books keep their existing reading order.

## Christmas 2026 and January 2027 decisions

Reviewed 8 December 2026, Sydney time.

### Early readership

| Source and window | Christmas results |
| --- | --- |
| Cloudflare Web Analytics, 27 November–7 December | About 50 Christmas shelf loads and 160 book-page loads across the 13 books. The Angel on the Small Tree led with about 50, followed by Twenty-Four Letters Before Christmas with 30 and One More Story Before Santa with 20. The main bookshelf had about 250 loads. |
| GoatCounter, 27 November–7 December | 82 book-start events, 6 reached-end events, 25 book-PDF clicks and 16 read-aloud uses for the 13 books. Those were 37% of the site's 221 book starts and 46% of its 54 book-PDF clicks. Twenty-Four Letters Before Christmas led with 19 starts. The Angel on the Small Tree and One More Story Before Santa each had 14. |
| Google Search Console, 27 November–5 December | The Christmas shelf and books received 3 clicks from 21 impressions. The shelf earned 2 clicks and The Angel on the Small Tree earned 1. |
| Bing Webmaster, weekly rows since 27 November | No Christmas shelf or book rows were returned for this window. |

Cloudflare reports approximate loads. Readers can open a book directly and return more than once. GoatCounter event totals are anonymous and cannot connect starts to ends or count how many books one person read. The 25 PDF clicks are for book downloads. The separate colouring and activity downloads on the event shelf have no dedicated event count.

Christmas is a substantial share of early book activity. The book PDF clicks make print a reasonable format to test. Keep the existing Christmas shelf through its peak and use the New Year shelf to test one printable. The shelf already offers 13 books, a 24-day Advent calendar, six colouring PDFs, two activity sheets and A4 and Letter reading guides. [Christmas shelf](https://www.snackpackuniverse.com/read/events/christmas/)

### Decisions

| Proposal | Decision | Plan |
| --- | --- | --- |
| Publish more Christmas stories this month | Defer | Keep the Christmas Eve and Christmas Day picks and the Summer Christmas shelf. In January, use age bands and title-by-title reading data to identify a gap before commissioning another story for Christmas 2027. [Summer Christmas](https://www.snackpackuniverse.com/read/events/christmas/#summer-christmas) |
| Add an interactive Christmas component | Defer | Use the Advent calendar, story questions, Parcel Puzzle and Twenty-Four Piece Star this season. If January readers use the printable and ask for an on-screen activity, prototype one short story-linked choice or puzzle with keyboard and touch controls and a printable equivalent. Use the existing interactive midnight clocks as the New Year activity. [New Year shelf](https://www.snackpackuniverse.com/read/events/new-year/) |
| Offer free drawing and colouring pages | Accept a January pilot | Publish one sheet for ages 5–9 with black-line Corgi-on-the-Cob art at the top and space to draw a favourite memory below. Pair it with the existing story and keep its writing sheet available. Ship A4 and US Letter PDFs with a preview and a download on the New Year shelf and the book end card. [Ted-E-Bear and the Jar of Good Things](https://www.snackpackuniverse.com/read/ted-e-bear-and-the-jar-of-good-things/) |
| Add the colour Corgi logo and website footer | Accept for the pilot | Use the approved colour Corgi logo from `shared-assets/brandingui/SnackPackStudios-logo.png` at a small size. Keep the illustration itself black and white for home printers. Print `snackpackuniverse.com` in the footer and link it to the source shelf in the digital PDF. Keep the art, prompt and footer readable on a grayscale printout. Apply the treatment to existing Christmas printables if the pilot earns demand. |
| Redirect to apps after two books | Reject the redirect | Keep readers on the story end card with the next book, a return to the same collection and the download in view. If adult interest warrants it, add a secondary, voluntary “For grown-ups: explore SnackPack reading apps” link to the relevant app page. Keep it available without counting how many books a child has read. |
| Redirect to donations after two books | Reject the redirect and completion prompt | Keep support available through the existing website support area. Adults can choose to go there from the site. Keep the reading, activities and downloads free and available without a donation step. |

### January pilot and review

1. **8 January** — Compare 27 November–23 December, the 24–26 December peak and the 27 December–7 January crossover. Read Cloudflare shelf and book loads alongside GoatCounter starts, reached-end events, book-PDF clicks and read-aloud events. Check Google and Bing once their data settles. Record counts, date windows and average loads and starts per day for each window. Use the book-level signals to decide which titles and age bands to bring forward next Christmas.
2. **11–17 January** — Prepare the single Corgi sheet from a reviewed character-art master and the existing brand assets. Reuse the printable layout conventions in `scripts/build-read-event-worksheets.mjs` and the event-page output in `scripts/build-read-events.mjs`. Check A4 and Letter at actual size, the printed URL, the PDF link and the download on a phone. Keep the written or drawn memories on paper.
3. **At publication** — Count only the pilot's anonymous download clicks and the placements that sent them, following the site's existing privacy preferences and event pattern. Keep reading progress on the device and preserve the Next, Back and collection links. Test both download entry points with JavaScript on and off. Review the current reading-path browser tests before publishing.
4. **14 days after publication** — Record the number of views of each placement and the download clicks. If the sheet earns at least 15 clicks from at least 50 measured placement views, make one companion sheet or finish the Christmas branding pass for 2027. If fewer than 50 views are measured, keep the first sheet available and extend the observation window. If the placement gets at least 50 views and fewer than 15 clicks, keep the single sheet and test its label or placement before making more. Use these working thresholds alongside the raw counts and the January traffic mix.

## December to February printable release

The 8 December approval brings the printable work forward and expands the January pilot to three sheets. Use the measurement review above for the first series. Publish the December 2026 parcel activity, January 2027 Corgi activity and February 2027 picnic activity in A4 and US Letter. Each uses a reviewed SnackPack line-art master, the colour Corgi logo and a linked website footer.

The Reads bookshelf, Holidays and events index, Christmas shelf and New Year shelf show the current month's sheet and the following month's sheet using the visitor's local calendar. December shows December and January. January shows January and February. February shows February until another month is added. Each companion book also shows its sheet when the sheet is in rotation. Previously saved PDFs and direct PDF links remain usable.

Edit `data/monthly-printables.json` to add a month. From the website checkout, run the PDF builder with ReportLab and Pillow installed. It reads the approved master artwork from the companion checkout by default. Use `--shared-assets` to point it to another copy.

```sh
python3 scripts/build-monthly-printables.py
node scripts/build-read-shelf.mjs
node scripts/build-read-events.mjs
npx playwright test tests/visual/reads-monthly-printables.spec.mjs
```

Render and inspect both sizes and verify their book and website links. Use `scripts/read-site-events.mjs` to review anonymous views and download clicks per month and placement. PDF clicks from the monthly sheets are counted separately from book PDFs. The sheets rotate in the browser and the direct PDFs work with scripts disabled.

## Monthly drawing cadence and annual colouring book

Reviewed 8 December 2026, after the December through February sheets went live. The November–December book PDF clicks supported trying the format. Use the new printable view and download counts to decide how quickly to expand it.

| Proposal | Decision | Recommendation |
| --- | --- | --- |
| Four drawings every month, one for each week | Accept four as a cap. Defer four as the starting commitment. | Keep one sheet per month for December 2026 through February 2027. Review the first series in late January, before the March pack would enter the February shelf. If it reaches the existing pilot threshold, try two different pages as a March pack. Increase to four after two-page packs show sustained demand and both print sizes can be reviewed before the pack enters rotation. |
| Unlock a new drawing each week | Reject weekly unlocking. | Publish the whole pack together when its month enters the current-and-next-month window so a family or teacher can print it once. A four-page pack can suggest a weekly rhythm with a character portrait, a scene from the month's story, a simple pattern or detail page, and a draw-your-own page. Keep each self-contained. |
| Accumulate finished pages into a book after their month passes | Accept. | Start a private book layout and running contents list now. When a month rolls off the public shelf, add the reviewed pages in calendar order. Record the character, story URL, source master, edition, release date and page order. Keep the published A4 and US Letter PDFs and their existing direct links usable. |
| Create and publish all 48 drawings early | Defer the complete book. | Plan themes and make a small internal layout proof from the existing sheets. Build the book from the artwork families actually received, then publish after a full 12-month cycle. Update the final cover and contents with the actual page count. |

### Checkpoints

1. **18–24 January 2027** — Compare the three sheets using `scripts/read-site-events.mjs`. Apply the working pilot threshold of 15 download clicks from at least 50 measured placement views to each sheet once it has sufficient exposure. If the signal is too small to judge, keep one sheet per month while testing placement. Review the source of clicks and both paper formats before expanding.
2. **March onward** — If the pilot supports a two-page March pack, prepare it by the end of January so it appears on 1 February. Start with a character colouring page and a different drawing prompt tied to the same story. Track the pack by month. Increase to four after at least two two-page packs meet the pilot benchmark and their proofing fits the monthly release schedule. Retain the small colour Corgi logo, black-and-white artwork and linked website footer on the individual sheets.
3. **At each month change** — Add the completed pages to an internal annual draft and update the contents list with their release and artwork references. Reuse the approved art and original editable layout. Keep a single chronological sequence with one entry per distinct activity, regardless of how many paper sizes it shipped in.
4. **After November 2027** — The first cycle covers twelve months from December 2026. Review the whole draft in A4 and US Letter, including gutters, page breaks, grayscale readability and link destinations. Publish the collected book once those checks pass. Use “48 drawings” only if all 48 are present. Twelve monthly chapters define the year even if the early packs contain fewer activities.

## Add characters to a drawing sheet

The blank drawing box in each monthly PDF opens the browser editor for that month and paper size. The shelf and story end cards also link directly to it. Readers can add multiple copies, pick a small or large size and an original or mirrored facing, then drag the character anywhere within the paper. Keyboard users can add a character in the drawing box and move it with arrow keys. The customized PDF keeps the original single-page layout, story links and printed website footer.

The editor holds the placement data in the current tab and embeds the line art when the reader downloads the PDF. It uses the locally served pdf-lib 1.17.1 release and its included dependency notices. The document renders with selectable text and retains the original paper size. For reproducible output, install Poppler's `pdftoppm` with ReportLab and Pillow before running `scripts/build-monthly-printables.py`. The builder writes the editor's preview, transparent character PNG and sheet list beside the original PDFs. Run `npx playwright test tests/visual/reads-printable-editor.spec.mjs` to check placement and export.
