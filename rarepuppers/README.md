# Rarepuppers gallery

The gallery and photo permalinks are static. The first photo in
`data/rarepuppers.json` is featured. Each entry needs its Pawsitive Dose
photo ID, its permanent slug, a category, an original caption, and visual
alt text. Keep Dogs and Cats around three quarters of the collection.

Add entries in `data/rarepuppers.json`, then run this command from the
website checkout with the local SnackPack Universe catalog path.

```powershell
node scripts/build-rarepuppers.mjs --catalog C:/snackpack-universe/apps/pawsitivedose/constants/dailyPortraitBacklog.ts
```

The catalog import fills in photographer credits, source links, image
dimensions and licence. It rejects unapproved, retired, seasonal, and
miscategorised entries. Check the source pages and review the actual images
before publishing. Rebuild finished pages without the app catalog using
`node scripts/build-rarepuppers.mjs`. Check for stale generated pages with
`node scripts/build-rarepuppers.mjs --check`. To withdraw a photo, remove its
manifest entry and its generated permalink directory, then rebuild.

Share the photo permalink on X. Add
`?utm_source=x&utm_medium=social&utm_campaign=rarepuppers` when linking from
@rarepuppers. The existing Cloudflare Web Analytics beacon records gallery,
photo-page and Pawsitive Dose referral-page visits. Compare referring hosts,
photo paths and app referral counts in aggregate. The photo routes provide
measurable page views, including the Next animal link. Aggregate page views
do not identify which individual visitors continued browsing.
