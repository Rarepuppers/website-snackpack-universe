# System Beat · phase 0 feel prototype

Unlisted lab page: `/play/labs/system-beat/`. Plan: `apps/system-beat/docs/PLAN.md` in the monorepo.

**What it tests:** whether one-tap rhythm timing feels fair on real phones and headphones, before any art or music money is spent. One placeholder song (synthesised from the chart, so its tempo is exact), tap and hold, Story (3 HP) and Hunter (1 HP), Overdrive 125%, calibration, instant restart, the Gate Break and a basic glow look.

## Mark's 20-minute test

On the Pixel and the iPhone, once with wired or phone-speaker audio and once with Bluetooth earbuds:

1. Open the page, tap **Calibrate timing**, Begin, tap along with the last 8 clicks.
2. Play Story at 100% three or four times. Then try Hunter and Overdrive.
3. After each run, read the timing line on the results ("your taps land N ms late"). If it offers a shift, accept it and play again.
4. At the end tap **Copy test log** and paste it into the chat.

The questions: after calibration, do misses feel like your fault? Do you want one more try? Does Bluetooth feel playable after recalibrating?

## Files

- `engine.js`: chart events, path, judging windows, calibration (pure, tested by `dev/engine.test.cjs`)
- `chart.js`: Episode 1 chart, 120 BPM, 38 bars
- `music.js`: the synth that makes the placeholder track; `dev/render-song.mjs` renders it to `assets/w1e1.m4a` (rendering live in the browser took ~20 s)
- `app.js`: Web Audio clock, input, Three.js scene, screens

Dev flags: `?fps` shows frame rate, `?bot` plays perfectly (bot runs never save a best score).

```sh
node --test play/labs/system-beat/dev/
```
