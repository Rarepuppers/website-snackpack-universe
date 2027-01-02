# SnackPack Universe — Website

**Live site:** [www.snackpackuniverse.com](https://www.snackpackuniverse.com)  
**Hosted:** Cloudflare Pages
**What shipped:** [`docs/RELEASE-NOTES.md`](docs/RELEASE-NOTES.md) · **Plans:** [Arcade and telemetry](ARCADE-PLAN.md), [iOS apps](IOS-APPS-PLAN-2026-12.md), [Thirteen online and profiles](THIRTEEN-ONLINE-PLAN-2026-12.md), [Reads](READ-PLAN-2026-10.md), [search discovery](AI-DISCOVERY-AND-SEARCH-PLAN.md), and [link building](LINK-BUILDING-PLAN.md). [Archive](docs/archive/README.md) · **Scripts:** [`scripts/README.md`](scripts/README.md)

---

## Publishing the website

Push or merge public changes to `main` from either computer. [Publish Cloudflare Pages](https://github.com/Rarepuppers/website-snackpack-universe/actions/workflows/cloudflare-production.yml) stages the tracked site, uploads it with Wrangler and checks the live homepage, Arcade and sitemap. Check the changed URL on [the live site](https://www.snackpackuniverse.com/) as well. GitHub Pages serves the bare-domain redirect from the pinned `pages-redirect` branch. Keep its CNAME and snapshot intact. After hosting changes check that a deep link with a query redirects once to the same path and query on www.

Root Markdown and documentation Markdown stay in Git. Keep the publish paths and staging exclusions aligned. Queued pushes verify an already live revision without uploading it twice. Search notifications compare just the two push endpoints. Keep the completed 2026 World Cup updater off unless deliberately running a correction.

To retry, select **Run workflow** on `main`. Each run publishes the latest `main`. For an urgent rollback, restore a known good production deployment in Cloudflare Pages and revert the faulty site change in Git before publishing again.

Keep automatic Cloudflare Git builds off while direct uploads are enabled. To return to Git builds, set the repository variable `CLOUDFLARE_DIRECT` to `false`, let active uploads finish, then re-enable automatic production deployments in Cloudflare Pages and verify the live commit.

## Naming Structure

This project uses two related names intentionally — here's why:

| Name | Where it's used | Why |
|---|---|---|
| **SnackPack Universe** | Domain, website, registered business name, app store developer account | The public-facing "universe" brand that holds the apps together |
| **SnackPack Studios** | Logo, app store developer description, internal identity | The studio/creator identity behind the universe |

### The Parent Company Model
In the Google Play Store and Apple App Store, the developer account is registered as **SnackPack Universe** (the legal business name). The developer description reads: *"Developed by the team at SnackPack Studios."*

This is a common pattern — think "Pixar" (studio) vs. the individual film franchises, or "Supercell" (studio) vs. Clash of Clans. The studio makes the universe; the universe holds the apps.

### Visual Identity
The logo — the Corgi peeking out of the teal and yellow backpack — is the primary brand anchor. On a small phone screen, the icon character is what parents and kids remember, not the small text underneath it. Whether the supporting text reads "Studios" or "Universe," the visual DNA is consistent.

---

## Project Structure

```
snackpackuniverse.com/
├── index.html                          # Homepage — studio landing page
├── site.css                            # Global styles
├── sitemap.xml
├── robots.txt
│
├── apps/
│   ├── index.html                      # Apps index — full lineup listed
│   ├── snackpack-1-abcs-alphabet/
│   │   ├── index.html                  # App 1 product page
│   │   └── screenshots/               # App 1 screenshots (8 screens)
│   ├── snackpack-2-123s-counting/
│   │   ├── index.html                  # App 2 product page
│   │   └── screenshots/               # App 2 screenshots (8 screens)
│   └── snackpack-3-spelling-sentences/ # through snackpack-12-zoo-world/
│       └── index.html                  # Placeholder pages (apps 3–10)
│
├── privacy/
│   ├── index.html                      # Privacy hub
│   ├── snackpack-1-abcs-alphabet/      # Per-app privacy pages
│   └── ... (one per app)
│
└── [branding assets]
    ├── SnackPackStudios-logo.png        # Main logo (Corgi + backpack, white bg)
    ├── SnackPackStudios-icon-preview.png # Logo on black circle bg
    ├── snackpack-favicon-transparent.png # Site favicon
    ├── snackpack-favicon-whitebg.png
    ├── snackpack-wordmark-horizontal.png # "SNACKPACK" text only
    ├── snackpack-feature-banner-transparent.png  # Hero banner (bear + corgi picnic)
    ├── snackpack-feature-banner.png
    ├── snackpack-social-share.png       # OG/social share image (1424x752)
    ├── snackpack-social-share-transparent.png
    ├── google-play-app-icon-512.png     # Google Play store icon (512x512)
    ├── google-play-feature-graphic-1024x500.png  # Play Store feature graphic
    └── google-play-feature-graphic-1024x500.jpg
```

---

## Launch Checklist

### Done ✅
- [x] ABN registered and active
- [x] Business name paid and pending (delayed by public holiday)
- [x] Domain purchased — snackpackuniverse.com
- [x] Cloudflare Pages production hosting active
- [x] Website live with app pages and privacy pages
- [x] Privacy policies updated to meet Google Play and iOS App Store requirements
- [x] App 1 (Learn to Read) linked to its privacy page
- [x] Google Play store assets prepared (icon 512px, feature graphic 1024x500)
- [x] App 1 released on Google Play
- [x] App 1 Google Play links added to website
- [x] App 2 Google Play pending-production link added to website
- [x] App 11 and App 12 upcoming pages added

### In Progress ⏳
- [ ] Business name registration finalising (public holiday/weekend delay)
- [ ] DUNS number — apply once ABN business name shows as active
- [ ] App 2 pending Google Play production approval

### Pending 🔜
- [ ] Set up Brevo (newsletter) and wire to homepage signup form
- [ ] Set up Google Search Console and verify domain
- [ ] iOS release — deferred (requires Mac + Apple Developer account)

---

## App Roadmap

| # | App Name | Status |
|---|---|---|
| 1 | Learn to Read | Live on Google Play |
| 2 | 123s Counting | Pending Google Play production approval |
| 3 | Sentences & Spelling | Pipeline |
| 4 | Basic Math | Pipeline |
| 5 | Tales & Trivia | Pipeline |
| 6 | Creative Studio | Pipeline |
| 7 | Mathematics | Pipeline |
| 8 | Earth & Explorer | Pipeline |
| 9 | Space Math | Pipeline |
| 10 | Robot Recipe | Pipeline |
| 11 | Prehistoric Pals | Upcoming |
| 12 | Zoo World | Upcoming |

---

## Contact

**Email:** privacy@snackpackuniverse.com  
**Website:** www.snackpackuniverse.com
