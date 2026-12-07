import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeTrack } from '../track.js';
import { makeRace } from '../engine.js';
import { kartVelocity, resolveKartContacts } from '../contacts.js';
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
  // Deep overlap alone must never inject a bump.
  const { race, a, b } = pair({ together: true });
  position(a, 12, 0, 16);
  position(b, 12, 0.47, 16);
  resolveKartContacts(race);
  assert.equal(a.speed, 16);
  assert.equal(b.speed, 16);
  assert.equal(Math.hypot(a.contactX, a.contactZ), 0);
  assert.equal(race.events.length, 0);
}

{
  // While already separating, retain velocity and fix only penetration.
  const { race, a, b } = pair();
  a.speed = 5;
  b.speed = 13;
  const before = [kartVelocity(a), kartVelocity(b)];
  resolveKartContacts(race);
  assert.deepEqual([kartVelocity(a), kartVelocity(b)], before);
  assert.equal(race.events.length, 0);
}

{
  // A second rival remains physical during the first rival's cue cooldown.
  const race = makeRace(track, { items: false });
  race.karts.length = 3;
  const [a, b, c] = race.karts;
  position(a, 12, 0, 16);
  position(b, 12.86, 0, 7);
  position(c, 16, 0, 7);
  resolveKartContacts(race);
  position(a, 12, 0, 16);
  position(b, 16, 0, 7);
  position(c, 12.86, 0, 7);
  Object.assign(a, { contactX: 0, contactZ: 0 });
  resolveKartContacts(race);
  assert.equal(race.events.filter(event => event.type === 'bump').length, 2);
  assert(Math.hypot(c.contactX, c.contactZ) > 0);
}

{
  // An outer kart may have no room to move. The inside kart yields.
  const { race, a, b } = pair({ together: true });
  position(a, 12, track.edgeLimit - 0.35, 12);
  position(b, 12, track.edgeLimit - 0.68, 12);
  resolveKartContacts(race);
  assert(a.offset <= track.edgeLimit - 0.30);
  assert(a.offset - b.offset > 0.64);
  assert(Math.abs(a.heading - b.heading) < 1e-6);
}

{
  // Three karts can separate at the shoulder without crossing the boundary.
  const race = makeRace(track, { items: false });
  race.karts.length = 3;
  const [outer, middle, inner] = race.karts;
  position(outer, 12, track.edgeLimit - 0.36, 12);
  position(middle, 12, track.edgeLimit - 0.70, 12);
  position(inner, 12, track.edgeLimit - 1.04, 12);
  for (let tick = 0; tick < 8; tick++) resolveKartContacts(race);
  assert(outer.offset <= track.edgeLimit - 0.30);
  assert(outer.offset - middle.offset > 0.65);
  assert(middle.offset - inner.offset > 0.65);
  assert.equal(race.events.length, 0);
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
console.log('Kart impulses, separating contacts, equal-speed rubbing, separate rival cues, wall pinch, stacked roads and item pickups passed.');
