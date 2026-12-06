import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { botInput } from '../ai.js';
import { TRACK_IDS, cupStandings } from '../data/cup.js';
import { fixtureState, makeRace, standings, stepRace } from '../engine.js';
import { rollItem } from '../items.js';
import { makeTrack } from '../track.js';

const tracks = TRACK_IDS.map(id => makeTrack(JSON.parse(
  readFileSync(new URL(`../data/tracks/${id}.json`, import.meta.url)),
)));
const samples = 50;

function drive(track, { seed = 187, skill = 'expert', cc = 100, solo = true, racer = 0,
  gridSlot = 0, record = false, replay, trainingLine = false, rivalSkill, catchUp = true } = {}) {
  const race = makeRace(track, { seed, cc, solo, racer, gridSlot, rivalSkill, catchUp });
  const inputs = [];
  const states = [];
  const trajectory = [];
  let slow = 0;
  let maxSlow = 0;
  for (let index = 0; !race.done && index < 9700; index++) {
    const input = replay?.[index] ?? botInput(track, race.player, race.tick, skill);
    if (trainingLine && !replay) {
      input.throttle *= 0.96;
      input.drift ||= Math.abs(input.steer) > 0.09;
    }
    if (record) inputs.push(input);
    stepRace(race, input);
    slow = race.tick > 180 && race.player.speed < 2 && race.player.spin <= 0 ? slow + 1 : 0;
    maxSlow = Math.max(maxSlow, slow);
    if (record && race.tick % 60 === 0) states.push(fixtureState(race));
    if (record && race.tick >= 0 && race.tick % 6 === 0) {
      const { x, y, z, heading } = race.player;
      trajectory.push([x, y, z, heading].map(value => Math.round(value * 1000) / 1000));
    }
  }
  return { race, inputs, states, trajectory, maxSlow };
}

const sorted = values => [...values].sort((a,b) => a-b);
const fraction = (values, predicate) => values.filter(predicate).length / values.length;
const finishing = run => run.race.player.finish ?? Infinity;
const opts = process.argv.slice(2);
const modes = opts.length ? opts : ['determinism', 'laps', 'drift', 'walls', 'cup', 'fairness', 'ghost'];

for (const mode of modes) {
  if (mode === 'determinism') {
    for (const track of tracks) {
      const first = drive(track, { solo: false, record: true });
      const second = drive(track, { solo: false, record: true });
      const replay = drive(track, { solo: false, record: true, replay: first.inputs });
      assert.deepEqual(first.states, second.states);
      assert.deepEqual(first.states, replay.states);
      assert.equal(finishing(first), finishing(replay));
      console.log(`determinism ${track.id} · ${first.states.length} snapshots · finish ${finishing(first)}`);
    }
  } else if (mode === 'laps') {
    for (const track of tracks) {
      const runs = [100, 150].map(cc => finishing(drive(track, { cc })) / 60);
      console.log(`laps ${track.id} · ${runs.map(value => value.toFixed(2)).join(' / ')} s`);
      assert(runs[0] >= 45 && runs[0] <= 60 && runs[1] >= 40 && runs[1] <= 55);
    }
  } else if (mode === 'drift') {
    for (const track of tracks) {
      const { race } = drive(track, { racer: 1, trainingLine: true });
      console.log(`drift ${track.id} · ${race.player.purples} purple boosts`);
      assert(race.player.purples >= 5);
    }
  } else if (mode === 'walls') {
    for (const track of tracks) {
      const casual = drive(track, { skill: 'casual', solo: false });
      assert.equal(casual.race.player.lap, track.laps);
      assert.equal(casual.race.player.respawns, 0);
      assert(casual.maxSlow < 60);
      for (const angle of [Math.PI / 2, Math.PI / 5]) {
        const impact = makeRace(track, { solo: true });
        const at = track.at(8, track.width / 2 - 0.35);
        Object.assign(impact.player, at, { heading: at.angle + angle, s: 8, speed: 16, offset: 3.05 });
        impact.tick = 0;
        for (let step = 0; step < 120; step++) { stepRace(impact, {}); assert(impact.player.speed >= 2); }
        assert(impact.player.wallHits > 0);
      }
      console.log(`walls ${track.id} · ${casual.maxSlow} stuck ticks · no respawn loops`);
    }
  } else if (mode === 'cup') {
    const rows = {};
    for (const skill of ['casual','good','expert']) {
      const ranks = [];
      const wins = [];
      let lapsField = 0;
      for (let seed = 0; seed < samples; seed++) {
        const results = tracks.map((track, round) => {
          const { race } = drive(track, { solo: false, skill, seed: 4 + seed*119 + round*173,
            gridSlot: (seed + round) % 6, racer: seed % 2 });
          const order = standings(race);
          if (race.player.progress - order.at(-1).progress >= track.length) lapsField++;
          ranks.push(order.indexOf(race.player));
          return order.map(kart => kart.id);
        });
        wins.push(cupStandings(results)[0].id === 0);
      }
      const retries = wins.map((_, i) => {
        for (let offset = 0; offset < wins.length; offset++) if (wins[(i + offset) % wins.length]) return offset + 1;
        return Infinity;
      });
      rows[skill] = { wins: fraction(ranks, rank => rank === 0), top3: fraction(ranks, rank => rank < 3),
        golds: wins.filter(Boolean).length, medianAttempts: sorted(retries)[samples / 2], lapsField };
      console.log(`cup ${skill} · ${JSON.stringify(rows[skill])}`);
    }
    assert(rows.casual.medianAttempts <= 3 && rows.casual.top3 >= 0.5);
    assert(rows.expert.wins >= 0.7 && rows.expert.lapsField === 0);
  } else if (mode === 'fairness') {
    for (let rank = 1; rank <= 6; rank++) {
      for (let n = 0; n < 1000; n++) {
        const item = rollItem(rank, n/1000);
        if (rank === 1) assert.notEqual(item, 'rocket');
        if (rank <= 4) assert.notEqual(item, 'sugar');
      }
    }
    const gridWins = Array(6).fill(0);
    const recovery = [0,0];
    for (let seed = 0; seed < 1000; seed++) {
      const track = tracks[seed % tracks.length];
      const config = { skill: 'good', rivalSkill: 'good', solo: false, gridSlot: seed % 6,
        seed: 174 + seed * 31, racer: Math.floor(seed / 6) % 2 };
      const results = [true, false].map(catchUp => standings(drive(track, { ...config, catchUp }).race));
      gridWins[results[0][0].slot]++;
      results.forEach((order, i) => { recovery[i] += 5 - order.findIndex(kart => kart.slot === 5); });
    }
    console.log(`fairness · starting-slot wins ${gridWins.join('/')} · last-slot recovery ${recovery.map(n => (n/1000).toFixed(2)).join(' with vs ')} without full catch-up`);
    assert(Math.max(...gridWins) <= 350);
  } else if (mode === 'ghost') {
    for (const track of tracks) {
      const calibration = Array.from({length: samples}, (_,i) => 210 + i*181);
      const trials = Array.from({length: samples}, (_,i) => 38312 + i*233);
      const ranked = calibration.map(seed => ({ seed, finish: finishing(drive(track, { seed, skill:'good' })) }))
        .sort((a,b) => a.finish-b.finish);
      const benchmark = ranked[Math.floor(samples * 0.32)];
      const reference = drive(track, { seed: benchmark.seed, skill: 'good', record: true });
      const replay = drive(track, { seed: benchmark.seed, record: true, replay: reference.inputs });
      assert.deepEqual(reference.states, replay.states);
      const goodRate = fraction(trials, seed => finishing(drive(track, { seed, skill:'good' })) < benchmark.finish);
      const expertRate = fraction(trials, seed => finishing(drive(track, { seed })) < benchmark.finish);
      console.log(`ghost ${track.id} · ${benchmark.finish} ticks · good ${goodRate} · expert ${expertRate}`);
      assert(goodRate >= 0.2 && goodRate <= 0.4 && expertRate > 0.8);
      const destination = new URL('../data/ghosts/', import.meta.url);
      mkdirSync(destination, { recursive: true });
      const inputs = [];
      for (const control of reference.inputs) {
        const key = [control.steer, control.throttle, Number(control.drift), Number(control.fire)];
        if (inputs.at(-1)?.slice(1).every((input,i) => input === key[i])) inputs.at(-1)[0]++;
        else inputs.push([1, ...key]);
      }
      writeFileSync(new URL(`${track.id}.json`, destination), JSON.stringify({
        revision: 1, track: track.id, cc: 100, seed: benchmark.seed, rules: 'cup1-g2',
        mode: 'time-trial', racer: 0, assist: false, tick: benchmark.finish,
        inputFormat: '[count,steer,throttle,drift,fire]', inputs, framesPerSecond: 10, trajectory: reference.trajectory,
      })+'\n');
    }
  } else throw new Error(`Unknown mode: ${mode}`);
}
