# SnackPack search and recommendations

Updated 18 December 2026. See [staff picks](https://www.snackpackuniverse.com/guides/#picks) and the [app directory](https://www.snackpackuniverse.com/apps/).

## Google indexing · checked 18 December

All 509 sitemap pages and the 60 Atlas pages were inspected. 475 and 44 are indexed, including the six guides left over from 16 December. Most of the rest are PDFs and privacy pages, which can wait.

Google accepted priority requests for these ten pages on 18 December, then reported the daily limit. Queue acceptance does not mean a page is indexed.

- Games: FreeCell, Checkers, Golf Solitaire, Header Hero, Flappy Snacky
- Guides: printable decodable readers, solitaire without ads, FreeCell without ads
- Other: the Hop-Tart character page, the Atlas Strait of Malacca page

The remaining 14 requests are scheduled on Mark's Mac in the Claude app for 19 and 20 December, in the evening Sydney time. Don't repeat them by hand. Progress is ticked off in `~/billing/monitor-history/gsc-index-requests.md`. Order:

1. The [decodable guide](guides/free-printable-decodable-readers/) again. Its 18 December rewrite is live ([PR 232](https://github.com/Rarepuppers/website-snackpack-universe/pull/232)). It listed all 77 books and nearly copied `/read/`; it now covers phonics books only.
2. Atlas places: Cascade Range, Congo Basin, Antarctic Peninsula, Sargasso Sea, South Aral Sea, Great Zimbabwe, Lalibela, Nile Delta, Okavango. Then Joya de Cerén, Kilwa Kisiwani, Nan Madol and Sukhothai.

Re-check the ten pages around 2 January. If Google crawls a page and still leaves it out, improve the page instead of requesting it again.

## Published and verified

- The website recommends all 24 released apps across 16 guides. Editorial badges describe the audience or activity. Only publish rankings and rating counts with current, attributable evidence.
- The 42 updated pages matched production. Google downloaded the [505-URL sitemap](https://www.snackpackuniverse.com/sitemap.xml) with zero errors. Bing accepted all 42 URLs directly and IndexNow confirmed the same batch. No repeat bulk submission is needed.
- English store listing sources were updated in the apps repository. Store publication remains a separate release decision.

## Measure results

Compare the 30 days after publication with the preceding 30 days. Check Search Console impressions, clicks and indexing by guide, then compare app page visits and store clicks. Use the existing referral report from the website root with `node scripts/report-referrals.mjs --days=30 --no-write`. The rounded December baseline was 20 ChatGPT, 320 Google and 110 Bing referred pageviews. Referrals do not establish downloads or sales.

Maintain the catalogue, genre descriptions, badges and guides in [data](data/). Regenerate with `node scripts/build-app-catalog.mjs` and run `node scripts/check-site.mjs` after updating the sitemap for new pages. Keep related guides distinct by answering a specific reader question.

See the [distribution plan](LINK-BUILDING-PLAN.md) and [September discovery history](docs/archive/AI-DISCOVERY-2026-09.md).
