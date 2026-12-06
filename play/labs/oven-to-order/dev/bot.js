import { approach, bakery } from '../data/shops.js';
import { capacity, distance, order, stepSeconds } from '../engine.js';

export function createBot(mode = 'focused') {
  let destination = null;
  let stationaryUntil = 0;
  let nextDecision = 0;

  function choose(state) {
    const { stations, player, wallet, padSpend, till, paid } = state;
    const pad = order(paid);
    const ovens = [stations.oven, stations.oven2, stations.oven3].slice(0, paid >= 8 ? 3 : paid >= 2 ? 2 : 1);
    const shelves = [stations.shelf, stations.shelf2].slice(0, paid >= 1 ? 2 : 1);
    const available = shelves.find(shelf => shelf.stock < shelf.capacity);
    if (pad && wallet + padSpend >= pad.cost - .001) return { point: pad, duration: 1.65 };
    if (till && (till + wallet + padSpend >= (pad?.cost ?? 15) - .001 || !player.count)) return { point: bakery.cash, duration: .10 };
    if (player.count) {
      const targets = { flour: [stations.mixer], dough: ovens, bread: shelves };
      const target = targets[player.item].find(candidate => candidate.stock < (candidate.capacity ?? 8));
      if (!target) return { point: bakery.bin, duration: .11 };
      return { point: approach(target), duration: Math.min(player.count, (target.capacity ?? 8)-target.stock)*.14+.07 };
    }
    const bread = ovens.find(candidate => candidate.ready >= 2);
    if (available && bread) return { point: approach(bread), duration: Math.min(bread.ready, capacity(state))*.14+.16 };
    if (stations.mixer.ready >= 2 && ovens.some(candidate => candidate.stock < 7)) {
      return { point: approach(stations.mixer), duration: Math.min(stations.mixer.ready, capacity(state))*.14+.08 };
    }
    if (paid < 7 && stations.mixer.stock < 4 && stations.mixer.ready < 5) {
      return { point: approach(stations.flour), duration: capacity(state)*.14+.10 };
    }
    return null;
  }

  return state => {
    if (!destination && state.elapsed >= nextDecision) {
      destination = choose(state);
      nextDecision = state.elapsed + (mode === 'casual' ? .60 : .10);
      stationaryUntil = 0;
    }
    if (!destination) return;
    const gap = distance(destination.point, state.player);
    if (gap < .22) {
      stationaryUntil ||= state.elapsed + destination.duration;
      if (state.elapsed >= stationaryUntil) destination = null;
      return;
    }
    const dx = destination.point.x - state.player.x;
    const dz = destination.point.z - state.player.z;
    const moveBy = Math.max(gap, stepSeconds * bakery.speed);
    const speed = mode === 'casual' ? .76 : 1;
    return { x: speed*dx/moveBy, z: speed*dz/moveBy };
  };
}
