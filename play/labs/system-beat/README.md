# System Beat · phase 0 feel prototype

Unlisted lab page: `/play/labs/system-beat/`. Plan: `apps/system-beat/docs/PLAN.md` in the monorepo.

**What it tests:** whether one-tap rhythm timing feels fair on real phones and headphones, before any art or music money is spent. One placeholder song (synthesised from the chart, so its tempo is exact), tap and hold, Story (3 HP) and Hunter (1 HP), Overdrive 125%, calibration, instant restart, the Gate Break and a basic glow look.

## Mark's 20-minute test

On the Pixel and the iPhone, once on speaker or wired and once with Bluetooth earbuds:

1. Open the page, tap **Phone test** and choose what you are listening through. Each choice keeps its own timing offset.
2. Tap **Done**, then **Calibrate timing** three times. The Phone test list says whether the three agree within 15 ms.
3. Play Story at 100% three times, then Hunter once and Overdrive once. The list ticks them off.
4. When both lists are done tap **Copy test log** and paste it into the chat, with anything that felt unfair.

The questions: after calibration, do misses feel like your fault? Do you want one more try? Does Bluetooth feel playable? In the fastest parts, does a late tap ever turn into a miss you didn't deserve? (The log counts these as `skips`.)

## Files

- `engine.js`: chart events, path, judging, practice, chart checks, calibration (pure, tested by `dev/engine.test.cjs`)
- `phone-test.js`: what the phone test still needs, per audio route (pure, same tests)
- `progress.js`: one versioned save for grades, story clears, Hunter Rank, Mana Stones and titles (pure, tested by `dev/progress.test.cjs`)
- `dev/chart-editor.html`: chart songs by hand; needs a local server
- `chart.js`: the `lab` timing fixture, 120 BPM, 38 bars. `music.js` is its placeholder synth; `dev/render-song.mjs` renders it to `assets/w1e1.m4a`
- `songs/index.json`: the song list. `songs/<id>.json` and `songs/<id>.m4a` are each song's chart and audio
- `app.js`: Web Audio clock, input, Three.js scene, screens

Links: `?song=<id>` opens a song, `?drafts` lists drafts, `?fps` shows frame rate, `?bot` plays perfectly (never saves a best score).

## Adding a song

Index entry: `{ "id": "w1e1", "title": "Neon Ascent", "status": "draft", "chart": "songs/w1e1.json", "audio": "songs/w1e1.m4a" }`. Everything here is public once merged, including drafts, so never add a paid song.

Chart (bars and beats count from 0; this is an excerpt):

```json
{ "id": "w1e1", "world": "E-Rank Awakening", "title": "Neon Ascent", "bpm": 110, "offsetMs": 0, "bars": 40,
  "audioSha256": "<sha256 of songs/w1e1.m4a>",
  "sections": [{ "name": "intro", "from": 0, "to": 2, "energy": 0.35 }],
  "notes": [{ "beat": 8 }, { "beat": 10, "len": 2 }, { "beat": 156 }],
  "events": [{ "beat": 56, "fx": "drop" }, { "beat": 156, "fx": "gateBreak" }] }
```

Effects are `drop`, `accent`, the two world rules below, and one `gateBreak` on the last note.

- `shift` (World 3): a tap that throws the Core 2 m straight on to the next lane. Goes on a plain tap.
- `rewind` (World 4): the path runs backwards for 4 beats, 0.6 m up, then snaps back to where it began. Needs a plain tap at its start and 4 beats later, then a full beat of rest.

Neither changes when a tap is due. `?song=rules&drafts` plays both on the lab track. `sections` must cover every bar; `energy` (0 to 1) sets how hard the world pulses. Then run both checks. The second one tests spacing, structure, a perfect and a 40 ms-out player at 100% and 125%, every single-note omission, the audio hash, size and length.

```sh
node --test play/labs/system-beat/dev/*.test.cjs
node play/labs/system-beat/dev/check-songs.mjs
```

To use the editor, serve the website folder and open `/play/labs/system-beat/dev/chart-editor.html`. **Open files** loads a chart and its audio from disk. It shows the same rule check while you work. Nothing saves by itself: **Download JSON**, then add `audioSha256` before running the checks.
