import { approach, bakery } from './data/shops.js';

export const stepSeconds = 1 / 30;
const start = { x: -4.7, z: -3.7 };
const names = ['shopper_postie', 'shopper_gran', 'shopper_kid'];

export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function actor(x, z) {
  return { x, z, heading: 0, moving: false, item: null, count: 0, nextTransfer: 0 };
}

export function createGame(seed = 12, stress = false) {
  const state = {
    tick: 0,
    elapsed: 0,
    seed,
    random: random(seed),
    stress,
    wallet: stress ? 220 : 0,
    till: 0,
    sold: 0,
    paid: 0,
    padSpend: 0,
    completed: [],
    firstPickup: null,
    events: [],
    player: actor(start.x, start.z),
    stocker: null,
    shoppers: [],
    nextShopper: .5,
    shopperSerial: 0,
    stations: Object.fromEntries(bakery.stations.map(data => [
      data.id, { ...data, stock: 0, ready: 0, cycleAt: 0 },
    ])),
  };
  if (stress) {
    state.player.item = 'bread';
    state.player.count = 40;
    for (let index = 0; index < 30; index += 1) spawnShopper(state);
  }
  return state;
}

export function activeStation(state, station) {
  return !station.pad || state.paid >= station.pad;
}

export function capacity(state) {
  return state.stress ? 40 : state.paid >= 4 ? 10 : bakery.initialCapacity;
}

export function order(stage) {
  return bakery.pads[stage];
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function event(state, kind, details = {}) {
  state.events.push({ kind, ...details });
}

function move(person, direction, speed) {
  const length = Math.hypot(direction.x, direction.z);
  person.moving = length > .01;
  if (!person.moving) return;
  const scale = stepSeconds * speed / Math.max(length, 1);
  person.x = Math.max(-6.55, Math.min(6.55, person.x + direction.x * scale));
  person.z = Math.max(-8.5, Math.min(9.1, person.z + direction.z * scale));
  person.heading = Math.atan2(direction.x, direction.z);
}

function toward(person, destination, speed) {
  const x = destination.x - person.x;
  const z = destination.z - person.z;
  if (Math.hypot(x, z) <= stepSeconds * speed) {
    person.x = destination.x;
    person.z = destination.z;
    person.moving = false;
    return true;
  }
  const length = Math.hypot(x, z);
  move(person, { x: x / length, z: z / length }, speed);
  return false;
}

function transfer(state, person, station) {
  if (state.elapsed < person.nextTransfer) return;
  const room = person.count < capacity(state);
  const fits = !person.count || person.item === station.output;
  if (station.output && fits && room && (station.id === 'flour' || station.ready > 0)) {
    if (station.id !== 'flour') station.ready -= 1;
    person.item = station.output;
    person.count += 1;
    person.nextTransfer = state.elapsed + bakery.carryInterval;
    if (person === state.player) {
      state.firstPickup ??= state.elapsed;
      event(state, 'pickup', { station: station.id, item: person.item, count: person.count });
    }
  } else if (person.count && station.input === person.item && station.stock < (station.capacity ?? 8)) {
    const item = person.item;
    station.stock += 1;
    person.count -= 1;
    if (!person.count) person.item = null;
    person.nextTransfer = state.elapsed + bakery.carryInterval;
    if (person === state.player) event(state, 'drop', { station: station.id, item, count: person.count });
  }
}

function updateMachines(state) {
  for (const station of Object.values(state.stations)) {
    if (!station.cycle || !activeStation(state, station)) continue;
    if (station.cycleAt && state.elapsed >= station.cycleAt) {
      station.cycleAt = 0;
      station.ready += 1;
      if (station.output === 'bread') event(state, 'oven_ding', { station: station.id });
    }
    if (!station.cycleAt && station.stock > 0 && station.ready < 8) {
      station.stock -= 1;
      const multiplier = station.id === 'mixer' && state.paid >= 5 ? .65 : 1;
      station.cycleAt = state.elapsed + station.cycle * multiplier;
    }
  }
}

function spawnShopper(state) {
  const index = state.shopperSerial++;
  const quantity = index === 0 ? 1 : 1 + Math.floor(state.random() * 3);
  const offset = state.stress ? index * .21 : (state.random() - .5) * .9;
  const person = actor(bakery.door.x + offset, bakery.door.z);
  Object.assign(person, { id: index, model: names[index % names.length], phase: 'enter', quantity, since: state.elapsed });
  if (state.stress) {
    person.x = (index % 6 - 2.5) * 1.65;
    person.z = (Math.floor(index / 6) - 1) * 2.8;
  }
  state.shoppers.push(person);
}

function updateShoppers(state) {
  if (state.stress) {
    for (const person of state.shoppers) {
      const angle = state.elapsed * (.5 + (person.id % 3) * .12) + person.id;
      toward(person, { x: Math.cos(angle) * (2 + person.id % 5 * .85), z: Math.sin(angle) * (2 + person.id % 7 * .7) }, 3);
    }
    return;
  }
  if (state.elapsed >= state.nextShopper && state.shoppers.length < 10) {
    spawnShopper(state);
    state.nextShopper = state.elapsed + bakery.orderInterval * (.82 + state.random() * .36) * (state.paid >= 6 ? .72 : 1);
  }
  const queues = state.shoppers.filter(person => person.phase === 'checkout');
  const shelves = [state.stations.shelf, state.stations.shelf2].filter(station => activeStation(state, station));
  state.shoppers = state.shoppers.filter(person => {
    if (person.phase === 'exit') {
      return !toward(person, bakery.door, 3.2);
    }
    if (person.phase === 'checkout') {
      const slot = queues.indexOf(person);
      if (toward(person, { x: bakery.cash.x + .8 + slot * .55, z: 5.3 + slot * .18 }, 3.1) &&
        slot === 0 && state.elapsed >= person.since + 1) {
        const amount = person.count * (bakery.salePrice + (state.paid >= 6 ? 2 : 0));
        state.sold += person.count;
        if (state.paid >= 3) state.wallet += amount;
        else state.till += amount;
        event(state, 'register_bell', { amount });
        person.phase = 'exit';
      }
      return true;
    }
    const shelf = shelves.find(candidate => candidate.stock > 0) ?? shelves[0];
    const reached = toward(person, { x: shelf.x - 1.4, z: shelf.z + .2 }, 3.2);
    if (reached && shelf.stock) {
      person.count = Math.min(shelf.stock, person.quantity);
      shelf.stock -= person.count;
      person.item = 'bread';
      person.phase = 'checkout';
      person.since = state.elapsed;
      event(state, 'shopper_happy');
    } else if (state.elapsed - person.since > 20) {
      person.phase = 'exit';
      event(state, 'shopper_sad');
    }
    return true;
  });
}

function updateStocker(state) {
  if (state.paid < 7) return;
  const worker = state.stocker ??= actor(-4, -4);
  let station = state.stations[worker.destination];
  if (!station || (worker.count === 0 && worker.destination !== 'flour') ||
    (worker.count === 4 && worker.destination === 'flour')) {
    station = state.stations[worker.count ? 'mixer' : 'flour'];
    worker.destination = station.id;
  }
  if (worker.destination === 'mixer' && station.stock >= 8) {
    worker.moving = false;
    return;
  }
  if (toward(worker, approach(station), 3.4)) transfer(state, worker, station);
}

export function step(state, direction = { x: 0, z: 0 }) {
  state.events.length = 0;
  state.tick += 1;
  state.elapsed = state.tick * stepSeconds;
  const player = state.player;
  move(player, direction, bakery.speed);
  let closest = null;
  let range = .84;
  for (const station of Object.values(state.stations)) {
    if (!activeStation(state, station)) continue;
    const gap = distance(player, approach(station));
    if (gap < range) {
      closest = station;
      range = gap;
    }
  }
  if (closest) transfer(state, player, closest);
  if (player.count && distance(player, bakery.bin) < .7) {
    player.item = null;
    player.count = 0;
    event(state, 'drop');
  }
  if (state.till && distance(player, bakery.cash) < .88) {
    state.wallet += state.till;
    event(state, 'cash_sweep', { amount: state.till });
    state.till = 0;
  }
  const pad = order(state.paid);
  if (pad && distance(player, pad) < .78 && state.wallet > 0) {
    const payment = Math.min(state.wallet, pad.cost - state.padSpend, pad.cost * stepSeconds / 1.5);
    if (payment > 0) {
      if (state.padSpend === 0 || Math.floor(state.padSpend / (pad.cost / 6)) !== Math.floor((state.padSpend + payment) / (pad.cost / 6))) {
        event(state, 'pad_tick');
      }
      state.wallet -= payment;
      state.padSpend += payment;
      if (pad.cost - state.padSpend < 1e-6) {
        state.padSpend = 0;
        state.paid += 1;
        state.completed.push(state.elapsed);
        event(state, 'pad_build', { pad: state.paid });
      }
    }
  }
  updateMachines(state);
  updateShoppers(state);
  updateStocker(state);
  return state.events;
}
