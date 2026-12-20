// node dev/sim.mjs --challenge-audit
// Check actual engine events independently of the progress counters.
import assert from 'node:assert/strict';
import { cards, award } from '../cards.js';
import { stageById } from '../stages.js';
import { HOSTS } from '../rules.js';
import { BALLS } from '../engine.js';

const goals = {
  'hh-02': t => t.honey >= 5,
  'hh-06': t => t.maxGold >= 5,
  'hh-12': t => t.bell >= 1,
  'cr-04': t => t.warp >= 3,
  'cr-06': t => t.vent >= 4,
  'cr-12': t => t.cart >= 5,
  'cc-01': t => t.honey > 0 && t.warp > 0,
  'cc-03': t => t.maxHits >= 18,
  'cc-06': t => t.finalScore >= 11000,
};

function replay(playStage, id, seed, bot, kit) {
  const card = cards.find(c => c.id === id);
  const seen = new Set();
  const tally = { honey: 0, warp: 0, vent: 0, bell: 0, cart: 0, maxGold: 0, maxHits: 0 };
  let hits = 0, gold = 0, run;
  const result = playStage(stageById(id), seed, bot, kit, (r, world, events) => {
    run = r;
    for (const e of events) {
      if (world.rush) continue;
      if (e.type === 'fire') hits = gold = 0;
      if (e.type === 'peg') {
        assert(!seen.has(e.id), id + ' repeated a lit peg');
        seen.add(e.id);
        tally.maxHits = Math.max(tally.maxHits, ++hits);
        if (e.kind === 'gold') tally.maxGold = Math.max(tally.maxGold, ++gold);
      }
      if (Object.hasOwn(r.contacts, e.type)) tally[e.type]++;
    }
    for (const key of Object.keys(r.contacts)) assert.equal(r.contacts[key], tally[key], id + ' ' + key);
    assert.equal(r.bestGold, tally.maxGold, id);
    assert.equal(r.bestHits, tally.maxHits, id);
  });
  const label = id + ' seed ' + seed + ' ' + JSON.stringify(kit);
  assert(!result.escaped && !result.timedOut && result.maxShot < 90, label);
  assert(['won','lost'].includes(run.outcome), label);
  tally.finalScore = result.score;
  const expected = result.won && goals[id](tally);
  const save = { stages: { [id]: { stars: 1 } } };
  assert.equal(result.stamped, expected, label);
  assert.equal(!!award(save, 'campaign', run), expected, label);
  assert.equal(award(JSON.parse(JSON.stringify(save)), 'campaign', run), null, label);
  assert.equal(award({ stages: {} }, 'campaign', run), null, label);
  assert.equal(!!save.stamps?.[id], expected, label);
  return result;
}

export function auditChallenges(playStage) {
  const hosts = Object.keys(HOSTS), balls = Object.keys(BALLS);
  for (const id of Object.keys(goals)) {
    for (const assist of [false, true]) {
      const results = [];
      for (const host of hosts) for (const ball of balls) {
        results.push(replay(playStage, id, 2001 + results.length, 'careful', { host, ball, assist }));
      }
      const wins = results.filter(r => r.won).length;
      const stamps = results.filter(r => r.stamped).length;
      assert(stamps > 0, id + ' unreachable in sample');
      console.log(id, assist ? 'assist' : 'normal', results.length, 'runs', wins, 'wins', stamps, 'stamps');
    }
    const random = Array.from({length: 20}, (_, i) => replay(playStage, id, 3101+i, 'random', {}));
    console.log(id, 'random', random.length, 'runs', random.filter(r=>r.won).length, 'wins', random.filter(r=>r.stamped).length, 'stamps');
  }
}
