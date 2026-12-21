# Private logic puzzles

Open index.html locally. This collection lives under tests, excluded from Pages. Each game has the first 24 boards from its free Easy pack. There are no network or analytics calls. Progress and up to 80 undo steps per puzzle stay in browser storage when available.

Edit the TypeScript engines in Brain Games Vol 2 (Star Battle and Binairo) or Vol 3 (Tents & Trees, Shikaku and Akari), then regenerate rules.js here with `node build.cjs`. Keep the website nested alongside apps. The generator uses the Vol 3 TypeScript installation and puzzle loader.

Run the following from this directory with the website's Playwright Chromium installation.

```sh
node build.cjs --check
node check.cjs
node browser.cjs
node apps.cjs /path/to/vol2-web-export /path/to/vol3-web-export
```

The browser checks use touch controls on the first board at three widths and complete each remaining board with DOM clicks at 390 px. The Expo checks use fresh offline profiles, trigger a conflict, undo it and complete the first puzzle of Star Battle, Tents & Trees and Shikaku. See [strategy previews](../strategy-pilots/README.md) for Binairo and Akari. These previews do not exercise native Android or iOS builds.
