import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { botInput } from '../ai.js';
import { fixtureState, makeRace, stepRace } from '../engine.js';
import { makeTrack } from '../track.js';

const track = makeTrack(JSON.parse(readFileSync(new URL('../data/tracks/breakfast-dash.json', import.meta.url))));

function drive({ seed = 187, skill = 'expert', cc = 100, solo = true, racer = 0, record = false, replay } = {}) {
  const race = makeRace(track, { seed, cc, solo, racer });
  const inputs = [];
  const states = [];
  let slow = 0;
  let maxSlow = 0;
  for (let index = 0; !race.done && index < 10000; index++) {
    const input = replay?.[index] ?? botInput(track, race.player, race.tick, skill);
    if (record) inputs.push(input);
    stepRace(race, input);
    slow = race.tick > 180 && race.player.speed < 2 ? slow + 1 : 0;
    maxSlow = Math.max(maxSlow, slow);
    if (race.tick % 60 === 0) states.push(fixtureState(race));
  }
  return { race, inputs, states, maxSlow };
}

const modes = process.argv[2] ? [process.argv[2]] : ['determinism', 'laps', 'drift', 'walls'];
for (const mode of modes) {
  if (mode === 'determinism') {
    const first = drive({ solo: false, record: true });
    const second = drive({ solo: false });
    const replay = drive({ solo: false, replay: first.inputs });
    assert.deepEqual(first.states, second.states);
    assert.deepEqual(first.states, replay.states);
    assert.equal(first.race.player.finish, replay.race.player.finish);
    console.log(`determinism: ${first.states.length} matching snapshots, finish tick ${first.race.player.finish}`);
  } else if (mode === 'laps') {
    for (const [cc, lo, hi] of [[100, 45, 60], [150, 40, 55]]) {
      const { race } = drive({ cc });
      const time = race.player.finish / 60;
      console.log(`laps: ${cc}cc, ${race.player.lap} laps, ${time.toFixed(2)} s, ${race.player.wallHits} contacts`);
      assert.equal(race.player.lap, track.laps);
      assert(time >= lo && time <= hi, `Expected ${lo}–${hi}s, got ${time}s`);
    }
  } else if (mode === 'drift') {
    const { race } = drive({ racer: 1 });
    console.log(`drift: ${race.player.purples} purple boosts, ${race.player.finish / 60}s`);
    assert(race.player.purples >= 5, 'Breakfast Dash must support five purple boosts');
  } else if (mode === 'walls') {
    const { race, maxSlow } = drive({ skill: 'casual', solo: false });
    assert.equal(race.player.lap, track.laps);
    assert.equal(race.player.respawns, 0);
    assert(maxSlow < 60);
    for (const angle of [Math.PI / 2, Math.PI / 5]) {
      const impact = makeRace(track, { solo: true });
      const at = track.at(8, track.width / 2 - 0.35);
      Object.assign(impact.player, at, { heading: at.angle + angle, s: 8, speed: 16, offset: 3.05 });
      impact.tick = 0;
      for (let step = 0; step < 120; step++) {
        stepRace(impact, {});
        assert(impact.player.speed >= 2);
      }
      assert(impact.player.wallHits > 0);
      assert.equal(impact.player.respawns, 0);
    }
    console.log(`walls: six-kart casual run and both scripted impacts, ${maxSlow} consecutive stuck ticks`);
  } else {
    throw new Error(`Unknown mode: ${mode}`);
  }
}
