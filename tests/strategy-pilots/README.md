# Private strategy previews

Open index.html locally for Nine Men’s Morris. The Binairo and Akari links open the shared puzzle player in logic-pilots. No public listing, external assets or analytics are required.

The browser uses the Vol 1 Morris rules and CPU. Casual, Standard and Pass & Play are available. A legal action log restores pending captures and allows undo across the computer’s reply. The puzzle player includes 24 free starter boards each from Vol 2 Binairo and Vol 3 Akari.

## Rebuild and check

These commands assume the website checkout is nested beside apps and Playwright Chromium is installed. Run from this directory. Omit `--check` on either build command to regenerate after changing app code or art.

```sh
node build.cjs --check
node ../logic-pilots/build.cjs --check
node check.cjs
node browser.cjs
node ../logic-pilots/browser.cjs
node apps.cjs /path/to/vol1-web-export /path/to/vol2-web-export /path/to/vol3-web-export
```

art.cjs checks the exact PNGs from the app bundles. This directory supplies the walnut texture, Morris and Mancala pieces and classic Five in a Row stones. The logic directory supplies the clue marker, star, bulb, tent and tree. The web layouts and app layouts adapt independently.

The app tests use offline Expo web exports with new profiles. They play a Morris match, use Binairo hints to finish a randomly selected board and solve the first Lantern Alleys board. Native device checks are separate.
