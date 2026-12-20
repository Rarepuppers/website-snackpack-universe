// All progression comes from campaign stars. Never infer a purchase from a save.
import { STAGES, WORLDS, worldStages, stageById } from './stages.js';
import { HOSTS, BALL_STARS } from './rules.js';

export const bosses = ['bh-12', 'hh-12', 'cr-12'];
const freeCap = STAGES.filter(s => WORLDS.find(w => w.id === s.world).free).length * 3;
const worldById = id => WORLDS.find(w => w.id === id);
export function accessFor(save, owned, review = false) {
  const stars = id => save.stages[id]?.stars || 0;
  const total = STAGES.reduce((n,s) => n + stars(s.id), 0);
  const missing = bosses.filter(id => !stars(id)).map(stageById);
  function state(paid, goal = '', target = null) {
    const purchase = !review && !owned && paid;
    if (review) goal = '';
    return { open: !purchase && !goal, purchase, goal, target,
      label: [purchase && 'Full Game', goal].filter(Boolean).join(' + ') };
  }
  function world(w) {
    const needs = w.bonus && missing.length;
    return state(!w.free, needs ? (bosses.length - missing.length) + '/3 bosses' : '',
      needs ? missing.find(s => owned || worldById(s.world).free) : null);
  }
  function board(s) {
    const region = world(worldById(s.world));
    if (!region.open) return region;
    if (s.encore) {
      const boss = stageById(s.requires);
      return stars(boss.id) ? state(false) : state(false, 'Beat ' + boss.name, boss);
    }
    const prev = worldStages(s.world)[s.n - 2];
    return prev && !stars(prev.id) ? state(false, 'Clear ' + prev.name, prev) : state(false);
  }
  function reward(n) {
    return state(n > freeCap && total < n, total < n ? total + '/' + n + ' ★' : '');
  }
  function host(id) {
    const h = HOSTS[id];
    if (id === 'mabel') return state(false);
    if (!h.world) return reward(h.stars);
    const w = worldById(h.world);
    return state(!w.free, worldStages(w.id).some(s => stars(s.id)) ? '' : 'Earn a star in ' + w.name, worldStages(w.id)[0]);
  }
  const ball = id => reward(id === 'golden' ? STAGES.length * 3 : BALL_STARS[id] ?? Infinity);
  const endless = state(true);
  function next() {
    const available = STAGES.filter(s => board(s).open);
    const last = stageById(save.lastBoard);
    if (last && board(last).open) {
      if (!stars(last.id)) return last;
      const nearby = worldStages(last.world).find(s => !stars(s.id) && board(s).open);
      if (nearby) return nearby;
    }
    return available.find(s => !stars(s.id)) || available.find(s => stars(s.id) < 3) || available[0];
  }
  return { world, board, host, ball, total, missing, endless, next };
}
