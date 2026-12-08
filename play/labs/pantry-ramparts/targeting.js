import { distance } from './paths.js';

export const PRIORITIES = ['first','last','strongest','fliers'];

export function targetAt(position, enemies, range, priority='first', groundOnly=false) {
  let best;
  let score=-Infinity;
  for (const enemy of enemies) {
    if (enemy.hp<=0 || enemy.escaped || (groundOnly && enemy.flying) || distance(position,enemy)>range) continue;
    const progress=enemy.distance/enemy.routeLength;
    const rank=priority==='last' ? -progress : priority==='strongest' ? enemy.hp :
      priority==='fliers' ? Number(enemy.flying)+progress : progress;
    if (rank>score) {
      best=enemy;
      score=rank;
    }
  }
  return best;
}
