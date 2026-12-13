import * as T from './vendor/three.module.min.js';

// Kitchen scenery lives outside the drivable verge. All motion follows simulation
// ticks so it freezes on pause, and no presentation events consume racing RNG.
export const bakeryExit = [.37, .49];
export function kitchenScene(scene, track, low, place) {
  const actors = [];
  function anchor(s, side, radius) {
    const point = place(track, s, side, radius + 1.1, radius);
    if (!point) return null;
    const group = new T.Group();
    group.position.set(point.x, point.y, point.z);
    group.rotation.y = point.angle;
    scene.add(group);
    return group;
  }
  function part(parent, geometry, color, x, y, z) {
    const node = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: .8 }));
    node.position.set(x, y, z);
    node.userData.owned = true;
    parent.add(node);
    return node;
  }
  function box(parent, color, x,y,z,w,h,d) {
    return part(parent,new T.BoxGeometry(w,h,d),color,x,y,z);
  }
  const cream = 0xffe7a9, berry = 0xbd3c51, cocoa = 0x582f30;
  const side = track.mirror ? -1 : 1;
  if (track.theme === 'breakfast') {
    const stand = anchor(.33 * track.length, -side, 2.15);
    if (stand) {
      box(stand,berry,0,.45,0,3.9,.9,1.15);
      box(stand,cream,0,1,0,4.1,.22,1.3);
      const fans = [];
      for (let i = -1; i <= 1; i++) {
        const fan = new T.Group();
        stand.add(fan);
        fan.position.x = i * 1.2;
        part(fan,new T.SphereGeometry(.54,12,8),i ? 0xe69340 : cream,0,0,0);
        for (const x of [-.16,.16]) box(fan,cocoa,x,.08,-.51,.08,.15,.07);
        if (!low) box(fan,i ? cream : berry,0,.42,0,.74,.17,.65);
        fans.push(fan);
      }
      actors.push((race,still) => fans.forEach((fan,i) => {
        fan.position.y = 1.46 + (still ? 0 : .32 * Math.max(0,Math.sin(race.tick / 9 + i)));
      }));
    }
    const oven = anchor(.49 * track.length, side, 2);
    if (oven) {
      box(oven,0x408f91,0,1,0,3.6,2,1.7);
      box(oven,cream,0,2,0,3.9,.23,2);
      const lights = [-1,0,1].map(x => box(oven,cocoa,x,1,0,.78,.96,1.76));
      actors.push(race => lights.forEach((lamp,i) => {
        lamp.material.emissive.set(i <= race.player.lap ? race.ribbon ? 0x39cb89 : 0xffa21f : 0);
      }));
    }
  }
  if (track.theme === 'toaster') {
    for (const mark of track.hazards.filter(h => h.type === 'toast')) {
      const group = anchor(mark.s + 4, Math.sign(mark.offset), 1.6);
      if (!group) continue;
      box(group,berry,0,.68,0,2.6,1.36,1.34);
      box(group,cocoa,0,1.36,0,2.18,.08,.64);
      const lever = box(group,cream,1.45,1,0,.55,.25,.5);
      const slice = new T.Group();
      group.add(slice);
      box(slice,0xb95c24,0,0,0,1.85,1.7,.42);
      box(slice,cream,0,0,0,1.58,1.45,.45);
      box(slice,0xffb622,0,.12,0,.65,.43,.48).rotation.z = .32;
      let lastRace, pop = -100;
      actors.push((race,still) => {
        if (race !== lastRace) { pop = -100; lastRace = race; }
        for (const kart of race.karts) if (kart.lastHazard === mark) pop = race.tick;
        const lift = still ? 0 : Math.max(0,1 - (race.tick - pop) / 42);
        slice.position.y = 1.48 + lift * 1.65;
        slice.rotation.z = .18 * lift;
        lever.position.y = .4 + lift * .72;
      });
    }
  }
  return (race, reduced) => {
    for (const update of actors) update(race, reduced || low);
  };
}
