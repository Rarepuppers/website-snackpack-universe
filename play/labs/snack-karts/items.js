import { clamp } from './track.js';

export const ITEMS = {
  peel: { name: 'Cheese Peel', color: '#ffcf62', description: 'Drops a hazard behind your kart.' },
  shield: { name: 'Bubblegum Shield', color: '#ffc0e0', description: 'Absorbs one hit.' },
  espresso: { name: 'Espresso Shot', color: '#efae84', description: 'Gives a short speed boost.' },
  rocket: { name: 'Fizzy Soda Rocket', color: '#9de3ff', description: 'Chases the nearest racer ahead.' },
  sugar: { name: 'Mega Sugar Rush', color: '#e8b6ff', description: 'Speeds up your kart and briefly protects it from hits.' },
};

const weights = [
  [38, 38, 24, 0, 0],
  [24, 23, 32, 21, 0],
  [8, 9, 45, 17, 21],
];
const kinds = Object.keys(ITEMS);
export const PICKUP_COOLDOWN_TICKS = 180;

function itemWeights(position, catchUp) {
  return weights[position === 1 ? 0 : position <= 4 || !catchUp ? 1 : 2];
}

export function itemPool(position, catchUp) {
  const row = itemWeights(position, catchUp);
  return kinds.filter((_, index) => row[index] > 0);
}

export function rollItem(position, random, catchUp = true) {
  const row = itemWeights(position, catchUp);
  let roll = random * 100;
  for (const [index, weight] of row.entries()) {
    roll -= weight;
    if (roll < 0) return kinds[index];
  }
  return 'espresso';
}

export function boost(kart, tier, seconds) {
  if (kart.boost > 0 && kart.boostTier > tier) return;
  kart.boostTier = tier;
  kart.boost = Math.max(kart.boost, seconds);
  kart.boostSource = kart.boost;
}

export function hit(race, kart, source) {
  if (kart.immunity > 0 || kart.sugar > 0 || kart.finish !== null) return false;
  if (kart.shield) {
    kart.shield = false;
    kart.shieldBreakTick = race.tick;
    if (kart.id === 0) race.events.push({ type: 'shield' });
    return false;
  }
  kart.spin = 0.9;
  kart.immunity = 1.45;
  kart.speed *= 0.30;
  kart.drift = 0;
  kart.tier = 0;
  if (kart.id === 0) race.events.push({ type: 'hit', source });
  return true;
}

function projection(race, kart, distance, offset) {
  const { track } = race;
  return { ...track.at(distance, offset), progress: distance, offset, owner: kart.id };
}

function fire(race, kart, order) {
  const item = kart.item;
  kart.item = null;
  if (kart.id === 0) race.events.push({ type: 'fire', item });
  if (item === 'espresso') boost(kart, 2, 1.15);
  if (item === 'shield') kart.shield = true;
  if (item === 'sugar') kart.sugar = 4;
  if (item === 'peel') {
    race.objects.push({ type: item, age: 0, lifetime: 12,
      ...projection(race, kart, kart.progress - 1.15, kart.offset) });
  }
  if (item === 'rocket') {
    const rank = order.indexOf(kart);
    const ahead = order.slice(0, rank).reverse()
      .find(other => other.finish === null && other.progress > kart.progress + 0.4);
    if (ahead) race.objects.push({ type: item, age: 0, lifetime: 6, target: ahead.id,
      ...projection(race, kart, kart.progress + 0.55, kart.offset) });
  }
}

export function updateItems(race, dt, controls, order) {
  for (const [index, kart] of order.entries()) {
    if (kart.finish !== null) continue;
    if (kart.item && !kart.flight && controls[kart.id].fire) fire(race, kart, order);
    for (const box of race.boxes) {
      if (kart.flight || kart.lift>.55 || kart.item || box.readyAt > race.tick) continue;
      const difference = race.track.distanceBetween(kart.s, box.s);
      if (Math.abs(difference) > 0.74 || Math.abs(box.offset - kart.offset) > 0.92) continue;
      kart.item = box.item ?? rollItem(index + 1, race.itemRandom(), race.catchUp);
      box.collectedAt = race.tick;
      box.readyAt = race.tick + PICKUP_COOLDOWN_TICKS;
      if (kart.id === 0) race.events.push({ type: 'item', item: kart.item, position: index + 1 });
    }
    if (kart.sugar > 0 || kart.shield) {
      for (const other of order) {
        if (Math.abs((kart.lift??0)-(other.lift??0))>.55) continue;
        if (other === kart || other.sugar > 0 || other.finish !== null) continue;
        if (Math.abs(other.progress - kart.progress) > 0.92 || Math.abs(other.offset - kart.offset) > 0.64) continue;
        if (kart.sugar > 0) hit(race, other, 'sugar');
        else if (other.spin <= 0 && other.shove <= 0) {
          other.speed *= 0.82;
          other.shove = 0.52;
        }
      }
    }
  }

  race.objects = race.objects.filter(object => {
    object.age += dt;
    if (object.age >= object.lifetime) return false;
    if (object.type === 'rocket') {
      const target = race.karts[object.target];
      if (target.finish !== null) return false;
      const remaining = target.progress - object.progress;
      if (remaining < -1) return false;
      const offset = object.offset + clamp(target.offset - object.offset, -3.5 * dt, 3.5 * dt);
      const progress = Math.min(object.progress + 27 * dt, target.progress + 0.1);
      Object.assign(object, projection(race, race.karts[object.owner], progress, offset));
      object.y += 0.32;
      if (Math.abs(remaining) > 0.78 || Math.abs(target.offset - offset) > 0.68) return true;
      if (target.flight || target.lift>.55) return false;
      hit(race, target, 'rocket');
      return false;
    }
    if (object.age < 0.34) return true;
    const target = order.find(kart => !kart.flight && !(kart.lift>.55) && kart.id !== object.owner && kart.finish === null &&
      !(kart.boost > 0 && kart.boostTier === 3) &&
      Math.abs(kart.progress - object.progress) < 0.72 && Math.abs(kart.offset - object.offset) < 0.62);
    if (!target) return true;
    hit(race, target, 'peel');
    return false;
  });
}
