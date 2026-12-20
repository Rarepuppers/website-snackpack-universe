// Presentation only. Never feed these events into scoring or the challenge predicates.
import { cards } from './cards.js';
import { stageById } from './stages.js';

export const shots = [
  null,
  ['Double dip', 'Two gold pegs in one launch'],
  ['Whisk rescue', 'Flipped a falling ball into gold'],
  ['Bell special', 'Rang the bell, then hit gold'],
];

export function startTricks() {
  return { balls: new Map(), gold: new Set(), rank: 0, closed: false };
}

export function trackTrick(run, event, fx) {
  const shot = run.tricks;
  if (!shot || shot.closed || run.rushStarted) return;
  if (event.type === 'shot-end' || event.type === 'last-gold') {
    shot.closed = true;
    if (shot.rank) {
      run.bestTrick = Math.max(run.bestTrick || 0, shot.rank);
      fx.push({ type: 'trick', rank: shot.rank });
    }
    return;
  }
  // Area effects (Snowburst) are not ball contacts.
  const id = event.ballId;
  if (id == null) return;
  if (event.type === 'drain') { shot.balls.delete(id); return; }
  const history = shot.balls.get(id) || {};
  if (event.type === 'flip') history.rescue = event.descending;
  else if (event.type === 'bell') history.bell = true;
  else if (event.type === 'peg' && event.kind === 'gold' && !shot.gold.has(event.id)) {
    shot.gold.add(event.id);
    const rank = history.bell ? 3 : history.rescue ? 2 : shot.gold.size >= 2 ? 1 : 0;
    shot.rank = Math.max(shot.rank, rank);
  } else return;
  shot.balls.set(id, history);
}

export const finishes = {
  bakery: 'Brass oven plate', harbour: 'Honey glass', ridge: 'Pepper enamel',
  cellar: 'Cellar crest', grand: 'Four-world marquee',
};
export function collection(save) {
  return Object.keys(finishes).map(id => {
    const group = cards.filter(c => id === 'grand' || stageById(c.id).world === id);
    const missing = group.filter(c => !save.stamps?.[c.id]);
    return { id, missing, total: group.length, earned: group.length > 0 && !missing.length };
  });
}
export function equipped(save) {
  return collection(save).find(item => item.earned && item.id === save.kit?.finish)?.id || '';
}

// One enamel die per cabinet, also used for the matching end-of-board rosette.
const dies = {
  bakery: 'M5 9H27V25H5Z M9 21V17A7 6 0 0 1 23 17V21Z M10 5H22 M14 17H18',
  harbour: 'M16 4L26 10V22L16 28L6 22V10Z M9 19H23 M16 8V23 M12 13L16 9L20 13 M10 18Q16 27 22 18',
  ridge: 'M6 24C21 22 12 10 21 10C32 10 25 30 6 24Z M20 10Q20 4 25 4 M18 12L22 15L26 12',
  cellar: 'M6 7L16 4L26 7V16Q26 23 16 28Q6 23 6 16Z M12 16L16 10L20 16L16 22Z',
  grand: 'M5 10L11 15L16 6L21 15L27 10L24 22H8Z M10 26H22 M16 16V18',
};
export function seal(id) {
  return '<svg viewBox="0 0 32 32" aria-hidden="true" class="seal" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + dies[id] + '"/></svg>';
}
