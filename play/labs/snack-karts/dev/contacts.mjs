import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeTrack } from '../track.js';
import { makeRace } from '../engine.js';
import { resolveKartContacts } from '../contacts.js';
import { updateItems } from '../items.js';

const track = makeTrack(JSON.parse(readFileSync(new URL('../data/tracks/breakfast-dash.json', import.meta.url))));

function position(kart, s, offset, speed) {
  const pose = track.at(s, offset);
  Object.assign(kart, pose, { s, progress: s, offset, speed, heading: pose.angle });
}

function pair({ together = false } = {}) {
  const race = makeRace(track, { items: false });
  race.karts.length = 2;
  const [a,b] = race.karts;
  position(a, 12, 0, 16);
  position(b, together ? 12 : 12.86, 0, 7);
  return { race, a, b };
}

const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
{
  const { race, a, b } = pair();
  const before = distance(a,b);
  resolveKartContacts(race);
  assert(distance(a,b) > before);
  assert(a.speed < 16 && a.speed > 13);
  assert(Math.hypot(b.contactX, b.contactZ) > 0);
  assert.equal(race.events.filter(event => event.type === 'bump').length, 1);
  resolveKartContacts(race);
  assert.equal(race.events.filter(event => event.type === 'bump').length, 1);
}
{
  const { race, a, b } = pair({ together: true });
  resolveKartContacts(race);
  assert(distance(a,b) > 0 && Number.isFinite(a.x) && Number.isFinite(b.z));
}
{
  const { race, a, b } = pair();
  b.y += 2;
  const before = distance(a,b);
  resolveKartContacts(race);
  assert.equal(distance(a,b), before);
  assert.equal(race.events.length, 0);
}
{
  const { race, a, b } = pair({ together: true });
  const edge = track.edgeLimit - 0.12;
  position(a, 12, edge, 10);
  position(b, 12, edge - 0.3, 10);
  resolveKartContacts(race);
  const offset = Math.abs(track.project(a.x, a.z, a.index).offset);
  assert(offset <= track.edgeLimit + 1e-8);
  assert(offset > track.curbEnd, 'kart contact keeps the kart on the shoulder');
}

{
  const { race, a } = pair();
  race.tick = 60;
  race.boxes = [{ s: a.s, offset: a.offset, readyAt: 0 }];
  const before = a.speed;
  updateItems(race, 1 / 60, [{},{}], race.karts);
  assert(a.item, 'entering the tin footprint awards an item');
  assert.equal(a.speed, before, 'a pickup is not a physical barrier');
  assert.equal(race.boxes[0].readyAt, 240);
  assert(race.events.some(event => event.type === 'item'));
}
console.log('Kart knockback, contact cooldown, coincident bodies, stacked roads, shoulder boundary and pass-through item collection passed.');
