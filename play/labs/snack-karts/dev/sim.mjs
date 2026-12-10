import { readFileSync, readdirSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { kartVelocity } from '../contacts.js';
import { botInput } from '../ai.js';
import { TRACK_IDS, cupStandings } from '../data/cup.js';
import { fixtureState, makeRace, standings, stepRace } from '../engine.js';
import { rollItem } from '../items.js';
import { makeTrack } from '../track.js';

const tracks = TRACK_IDS.map(id => makeTrack(JSON.parse(
  readFileSync(new URL(`../data/tracks/${id}.json`, import.meta.url)),
)));

function drive(track, { seed = 187, skill = 'expert', cc = 100, solo = true, racer = 0,
  gridSlot = 0, record = false, replay, trainingLine = false, rivalSkill, catchUp = true, autoThrottle = false, learningPace = false } = {}) {
  const race = makeRace(track, { seed, cc, solo, racer, gridSlot, rivalSkill, catchUp, learningPace, tutorial: learningPace });
  const inputs = [];
  const states = [];
  const trajectory = [];
  let slow = 0;
  let maxSlow = 0;
  for (let index = 0; !race.done && index < 9700; index++) {
    const input = replay?.[index] ?? botInput(track, race.player, race.tick, skill, solo ? undefined : race.karts);
    if (trainingLine && !replay) {
      input.throttle *= 0.96;
      input.drift ||= Math.abs(input.steer) > 0.09;
    }
    if (autoThrottle && !replay) delete input.throttle;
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
const modes = opts.length ? opts : ['determinism', 'laps', 'drift', 'walls', 'surfaces', 'cup', 'fairness', 'ghost'];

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
      const collision = degrees => {
        const impact = makeRace(track, { solo: true });
        const side = 1;
        const offset = (track.bumperCurbs ? track.roadEdge : track.edgeLimit) - 0.27;
        const at = track.at(8, offset);
        Object.assign(impact.player, at, { heading: at.angle + side * degrees * Math.PI / 180, s: 8, speed: 16, offset });
        impact.tick = 0;
        stepRace(impact, { throttle: 0 });
        const velocity = kartVelocity(impact.player);
        const speed = Math.hypot(velocity.x, velocity.z);
        assert.equal(impact.player.wallHits, 1);
        assert(speed <= 16);
        return { impact, speed, velocity, at };
      };
      const graze = collision(5);
      assert(graze.speed >= 16 * 0.90);
      assert.equal(graze.impact.events.filter(event => event.type === 'wall').length, 0);
      const strike = collision(45);
      const square = collision(90);
      assert(strike.speed < graze.speed && square.speed < strike.speed);
      assert(square.velocity.x * Math.cos(square.at.angle) - square.velocity.z * Math.sin(square.at.angle) < 0);
      assert.equal(square.impact.events.filter(event => event.type === 'wall').length, 1);
      for (let step = 0; step < 30; step++) stepRace(square.impact, { steer: -1 });
      assert(Math.abs(square.impact.player.offset) < Math.abs(square.impact.track.project(square.at.x, square.at.z, square.at.index).offset) - 0.25);
      assert.equal(square.impact.player.respawns, 0);
      console.log(`walls ${track.id} · ${casual.maxSlow} stuck ticks · no respawn loops`);
    }
  } else if (mode === 'surfaces') {
    const data = JSON.parse(readFileSync(new URL('../data/tracks/breakfast-dash.json', import.meta.url)));
    for (const mirror of [false, true]) {
      const open = makeTrack(data, mirror);
      const bumper = makeTrack({ ...data, bumperCurbs: true }, mirror);
      const straight = 8;
      for (const side of [-1, 1]) {
        const offset = side * (open.roadEdge - 0.85);
        for (const track of [open, bumper]) {
          const race = makeRace(track, { solo: true });
          const pose = track.at(straight, offset);
          Object.assign(race.player, pose, {
            heading: pose.angle + side * Math.PI / 2, s: straight, offset, speed: 16,
          });
          race.tick = 0;
          const crossed = new Set();
          for (let tick = 0; tick < 8; tick++) {
            stepRace(race, {});
            crossed.add(race.player.surface);
            if (race.player.surface === 'dirt') break;
          }
          assert(crossed.has('curb'));
          assert.equal(crossed.has('dirt'), track === open);
          assert.equal(race.player.wallHits > 0, track === bumper);
          if (track === open) {
            race.player.heading = track.at(race.player.s).angle - side * Math.PI / 2;
            for (let tick = 0; tick < 16; tick++) stepRace(race, {});
            assert.equal(race.player.surface, 'road');
            assert.equal(race.player.wallHits, 0);
            assert.equal(race.player.respawns, 0);
          }
        }
      }
      for (const speed of [0, 18]) {
        const velocities = [0, open.roadEdge, open.curbEnd + 0.4].map(offset => {
          const race = makeRace(open, { solo: true });
          const pose = open.at(straight, offset);
          Object.assign(race.player, pose, { s: straight, offset, speed, heading: pose.angle });
          race.tick = 0;
          const ticks = speed ? 60 : 1;
          for (let tick = 0; tick < ticks; tick++) {
            Object.assign(race.player, pose, { s: straight, offset, heading: pose.angle });
            stepRace(race, {});
          }
          return race.player.speed;
        });
        assert(velocities[0] > velocities[1]);
        assert(velocities[1] > velocities[2]);
      }
    }
    console.log('Road, curb and dirt transitions, acceleration, speed, re-entry and raised curbs passed in both directions.');
  } else if (mode === 'cup') {
    const samples = 24;
    const rows = {};
    for (const skill of ['casual','good','expert']) {
      const ranks = [];
      const wins = [];
      let lapsField = 0;
      let totalLead = 0;
      for (let seed = 0; seed < samples; seed++) {
        const results = tracks.map((track, round) => {
          const { race } = drive(track, { solo: false, skill, autoThrottle: true, seed: 4 + seed*119 + round*173,
            gridSlot: (seed + round) % 3, racer: seed % 2, learningPace: round === 0 });
          const order = standings(race);
          if (race.player.progress - order.at(-1).progress >= track.length) lapsField++;
          totalLead += (race.player.progress - order.find(kart => kart.id !== 0).progress) / track.length;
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
        golds: wins.filter(Boolean).length, medianAttempts: sorted(retries)[samples / 2], lapsField, meanLead: totalLead / ranks.length };
      console.log(`cup ${skill} · ${JSON.stringify(rows[skill])}`);
    }
    assert(rows.casual.medianAttempts <= 3 && rows.casual.top3 >= 0.5);
    assert(rows.expert.golds >= samples * 0.7 && rows.expert.top3 >= 0.75 && rows.expert.lapsField === 0);
    assert(rows.good.wins < 0.9 && rows.good.meanLead <= 0.25,
      'Automatic-throttle players should face a competitive pack.');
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
    const publicData = new URL('../data/', import.meta.url);
    const nativePath = process.env.SNACK_KARTS_NATIVE_CONTENT;
    const sources = nativePath ? [publicData, pathToFileURL(resolve(nativePath) + sep)] : [publicData];
    for (const root of sources) {
      const files = readdirSync(new URL('tracks/', root)).filter(name => name.endsWith('.json'));
      for (const filename of files) {
        const track = makeTrack(JSON.parse(readFileSync(new URL(`tracks/${filename}`, root))));
        const ghost = JSON.parse(readFileSync(new URL(`ghosts/${filename}`, root)))['100'];
        const inputs = ghost.inputs.flatMap(([count, steer, throttle, drift]) =>
          Array.from({ length: count }, () => ({ steer, throttle, drift: Boolean(drift) })));
        const reference = drive(track, { seed: ghost.seed, skill: 'good', record: true });
        const replay = drive(track, { seed: ghost.seed, record: true, replay: inputs });
        assert.deepEqual(reference.states, replay.states);
        assert.equal(JSON.stringify(replay.trajectory), JSON.stringify(ghost.poses));
        assert.equal(finishing(replay), ghost.tick);
        const trials = Array.from({ length: 200 }, (_, i) => 61721 + i * 241);
        const goodRate = fraction(trials, seed => finishing(drive(track, { seed, skill: 'good' })) < ghost.tick);
        const expertRate = fraction(trials, seed => finishing(drive(track, { seed })) < ghost.tick);
        console.log(`ghost ${track.id} · ${ghost.tick} ticks · good ${goodRate} · expert ${expertRate}`);
        assert(goodRate >= 0.2 && goodRate <= 0.4 && expertRate > 0.8);
      }
    }
  } else throw new Error(`Unknown mode: ${mode}`);
}
