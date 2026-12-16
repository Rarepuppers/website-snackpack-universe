# SnackPack search and recommendations

Updated 16 December 2026. See [staff picks](https://www.snackpackuniverse.com/guides/#picks) and the [app directory](https://www.snackpackuniverse.com/apps/).

## Next check · 17 December

A one-time local follow-up is scheduled for 3 pm Sydney time. Inspect the six guides below in Google Search Console. Skip pages already indexed or confirmed in the priority queue. Request indexing for the rest and record each response. Google controls crawl timing and daily limits.

| Guide | Status on 16 December |
|---|---|
| [Learning apps by age](guides/learning-apps-by-age/) | No priority confirmation |
| [Offline games for flights](guides/offline-games-for-flights/) | No priority confirmation |
| [Mobile physics games](guides/physics-games-for-mobile/) | Daily quota reached |
| [Homeschool learning apps](guides/homeschool-learning-apps/) | Awaiting request |
| [Family games](guides/family-games-to-play-together/) | Awaiting request |
| [Quiet evening games](guides/quiet-evening-games/) | Awaiting request |

Google confirmed priority requests for the original eight guides, Badgify, [ad-free games](guides/ad-free-mobile-games/) and [relaxing games](guides/relaxing-mobile-games/). Queue acceptance alone does not establish indexing.

## Published and verified

- The website recommends all 24 released apps across 16 guides. Editorial badges describe the audience or activity. Only publish rankings and rating counts with current, attributable evidence.
- The 42 updated pages matched production. Google downloaded the [505-URL sitemap](https://www.snackpackuniverse.com/sitemap.xml) with zero errors. Bing accepted all 42 URLs directly and IndexNow confirmed the same batch. No repeat bulk submission is needed.
- English store listing sources were updated in the apps repository. Store publication remains a separate release decision.

## Measure results

Compare the 30 days after publication with the preceding 30 days. Check Search Console impressions, clicks and indexing by guide, then compare app page visits and store clicks. Use the existing referral report from the website root with `node scripts/report-referrals.mjs --days=30 --no-write`. The rounded December baseline was 20 ChatGPT, 320 Google and 110 Bing referred pageviews. Referrals do not establish downloads or sales.

Maintain the catalogue, genre descriptions, badges and guides in [data](data/). Regenerate with `node scripts/build-app-catalog.mjs` and run `node scripts/check-site.mjs` after updating the sitemap for new pages. Keep related guides distinct by answering a specific reader question.

See the [distribution plan](LINK-BUILDING-PLAN.md) and [September discovery history](docs/archive/AI-DISCOVERY-2026-09.md).
