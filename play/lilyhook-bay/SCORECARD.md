# New arcade game scorecard: Lilyhook Bay

- **Game and public name:** Lilyhook Bay (slug `lilyhook-bay`), the free Lily
  Pond from the app *Lilyhook Bay: Cozy Fishing*.
- **Name-search evidence:** Web search on 2026-12-23 for "Lilyhook" with
  "fishing game" found no other game of that name. The naming decision is in the
  app's own plan. The name replaced an earlier title that overlapped another
  fishing game, and is live on the App Store and Google Play.
- **Competition assessment:** Casual fishing is crowded. This one is about
  steering a hook between fish, then filling a bowl. The page targets the
  game's own name and "cozy fishing game", not general fishing searches.
- **Source and test coverage:** The game is `play/labs/lilyhook-bay/`, the same
  source the app is built from. This page frames it. The game's checks are in
  its `dev/` folder; `tests/visual/lilyhook-page.spec.mjs` covers this page.
- **Web interaction and accessibility:** Hold and release to cast, drag to
  steer. Keyboard: Space, left and right arrows, Tab and Escape. The game follows
  the reduced-motion setting on a first visit. Pause and every panel hold it.
- **Weight:** The game is about 7 MB to download, so it loads only when the player presses
  Go fishing.
- **Art:** Tile from the app icon; share card and cover from the app's Lily Koi
  key art. No placeholders.
- **Saves:** The game keeps its own save (`bobberbay_save_v1`) and continues
  from it, so there is no resume prompt. The page keeps only the best fish count.
- **Daily mode:** The game has its own Daily Spot. It is not on the shared daily
  hub because the spot can fall in a water that only the app opens.
- **Maintenance cost:** Low. The page uses `LilyhookHost` for pause and sound.
- **Fit:** Free, no ads, no sign-in. Other waters are named as part of the app.
