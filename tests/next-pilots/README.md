# Private classics

Open index.html locally. The website excludes tests from GitHub Pages. These previews use browser storage, with separate saves per game. No live analytics or store changes.

Crazy Eights uses Vol 2 Rummy 500 deck helpers. Its private route is /game/crazy-eights in development or an Expo export built with EXPO_PUBLIC_TABLE_PILOTS=1. Leave that flag unset for releases. Five in a Row and Bridges use existing Vol 3 routes /game/gomoku and /game/hashi. Only the 24 free Small Islands puzzles are included here.

From this directory with the app and website checkouts in their usual locations, run the following with Node 26 and the website's Playwright Chromium installation.

```sh
node build.mjs --check
node check.mjs
node browser.cjs
node apps.cjs /path/to/pilot-enabled-vol2-web-export /path/to/vol3-web-export
```

After editing an engine, run `node build.mjs` to regenerate rules.js before checking. The app test loads offline web exports and uses fresh synthetic profiles. It covers a four-player hand and replay, a pass-and-play win and replay, and a solved puzzle with automatic advance. Native device testing is still needed before release.
