import assert from 'node:assert/strict';
import { BALLS } from '../engine.js';
import { HOSTS } from '../rules.js';
import { STAGES, worldStages } from '../stages.js';
import { recordEncore } from '../encore.js';
import { accessFor } from '../access.js';

export function auditEncores(playStage, boards) {
  assert(boards.length);
  assert.equal(STAGES.length, 42);
  for (const board of boards) {
    const id = board.id;
    const save = { stages: {}, stamps: {}, lastBoard: 'bh-01' };
    const open = (owned, review = false) => accessFor(save, owned, review).board(board).open;
    assert(!open(true) && !open(false) && open(false, true));
    assert(!worldStages(board.world).includes(board));
    save.stages[board.requires] = { stars: 1 };
    if (board.world === 'cellar') assert(!open(true));
    for (const boss of STAGES.filter(s => s.boss)) save.stages[boss.id] = { stars: 1 };
    assert(open(true));
    assert.equal(open(false), board.world === 'bakery');
    const unchanged = JSON.stringify(save);
    recordEncore(save, id, { score: 400, outcome: 'lost' });
    assert.deepEqual(save.encores[id], { best: 400, cleared: false });
    recordEncore(save, id, { score: 10000, outcome: 'won' });
    recordEncore(save, id, { score: 500, outcome: 'lost' });
    assert.deepEqual(save.encores[id], { best: 10000, cleared: true });
    assert.equal(accessFor(save, true).total, 4);
    delete save.encores;
    assert.equal(JSON.stringify(save), unchanged);

    const events = new Set();
    for (const assist of [false, true]) {
      let games = 0, wins = 0, longest = 0;
      for (const host of Object.keys(HOSTS)) for (const ball of Object.keys(BALLS)) {
        const r = playStage(board, 1200 + games++, 'careful', { host, ball, assist }, (run, world, batch) => {
          if (!world.rush) for (const event of batch) events.add(event.type);
        });
        assert(!r.escaped && !r.timedOut && !r.stars && !r.stamped && r.maxShot < 90, id + ' ' + host + ' ' + ball);
        longest = Math.max(longest, r.maxShot);
        if (r.won) wins++;
      }
      console.log(id, assist ? 'Assist' : 'normal', wins, '/', games, 'wins, longest shot', longest.toFixed(1));
      assert(wins > 0);
    }
    for (const type of { bakery:['flip'], harbour:['bell','honey'], ridge:['warp','vent'], cellar:['crack'] }[board.world]) {
      assert(events.has(type), id + ' missing ' + type);
    }
    const random = Array.from({length:20}, (_,i) => playStage(board, 2400+i, 'random'));
    assert(random.every(r => !r.escaped && !r.timedOut && r.maxShot < 90));
    const neighbour = worldStages(board.world).at(-2);
    const baseline = random.map((_,i) => playStage(neighbour, 2400+i, 'random'));
    console.log(id, 'random wins', random.filter(r => r.won).length, '/ 20 vs', neighbour.name,
      baseline.filter(r => r.won).length, '/ 20');
    assert(random.some(r => !r.won), id + ' cleared every random run');
  }
}
