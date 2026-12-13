import * as T from './vendor/three.module.min.js';

// Kitchen scenery lives outside the drivable verge. All motion follows simulation
// ticks so it freezes on pause, and no presentation events consume racing RNG.
export const bakeryExit = [.37, .49];
export function kitchenScene(scene, track, low, place, extension = null) {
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
  // Batch rigid parts in local space. Each moving group owns one buffer.
  function bake(group) {
    const positions = [], normals = [], colors = [];
    for (const mesh of [...group.children]) {
      mesh.updateMatrix();
      const source = mesh.geometry;
      const g = source.index ? source.toNonIndexed() : source;
      g.applyMatrix4(mesh.matrix);
      positions.push(...g.attributes.position.array);
      normals.push(...g.attributes.normal.array);
      const color = mesh.material.color;
      for (let i = 0; i < g.attributes.position.count; i++) {
        const shade = .85 + .15 * Math.min(1, Math.max(0, g.attributes.position.getY(i) + .3));
        colors.push(color.r * shade, color.g * shade, color.b * shade);
      }
      group.remove(mesh);
      if (g !== source) g.dispose();
      source.dispose();
      mesh.material.dispose();
    }
    const geometry = new T.BufferGeometry();
    for (const [name, values] of Object.entries({position:positions, normal:normals, color:colors})) {
      geometry.setAttribute(name,new T.Float32BufferAttribute(values,3));
    }
    const mesh = part(group,geometry,0xffffff,0,0,0);
    mesh.material.vertexColors = true;
  }
  const cream = 0xffe7a9, berry = 0xbd3c51, cocoa = 0x582f30;
  const side = track.mirror ? -1 : 1;
  if (track.scenic) {
    // Passing the whole module here would retain unused Three.js exports.
    const kit = { track,anchor,box,part,bake,low,actors,side,cream,berry,cocoa,
      T: { Group:T.Group, SphereGeometry:T.SphereGeometry, CylinderGeometry:T.CylinderGeometry,
        ConeGeometry:T.ConeGeometry, TorusGeometry:T.TorusGeometry } };
    kitchenPilot(kit);
    extension?.(kit);
  }
  if (track.theme === 'breakfast') {
    const stand = anchor(.355 * track.length, side, 2.15);
    if (stand) {
      box(stand,berry,0,.45,0,3.9,.9,1.15);
      box(stand,cream,0,1,0,4.1,.22,1.3);
      for (const x of [-1.5,-.5,.5,1.5]) box(stand,cream,x,.48,0,.44,.73,1.17);
      bake(stand);
      const fans = [];
      for (let i = -1; i <= 1; i++) {
        const fan = new T.Group();
        stand.add(fan);
        fan.position.x = i * 1.2;
        part(fan,new T.SphereGeometry(.54,12,8),i ? 0xe69340 : cream,0,0,0);
        for (const x of [-.16,.16]) box(fan,cocoa,x,.08,-.51,.08,.15,.07);
        if (!low) box(fan,i ? cream : berry,0,.42,0,.74,.17,.65);
        bake(fan);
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
      bake(oven);
      const lights = [-1,0,1].map(x => box(oven,cocoa,x,1,0,.78,.96,1.76));
      actors.push(race => lights.forEach((lamp,i) => {
        lamp.material.emissive.set(i <= race.player.lap ? race.ribbon ? 0x39cb89 : 0xffa21f : 0);
      }));
    }
  }
  if (track.theme === 'toaster') {
    for (const mark of track.hazards.filter(h => h.type === 'toast')) {
      // The outside verge keeps both housings in the chase camera on this S bend.
      const group = anchor(mark.s + (mark.offset * side < 0 ? 6 : 4), side, 1.6);
      if (!group) continue;
      box(group,cocoa,0,.09,0,2.42,.18,1.2);
      box(group,berry,0,.73,0,2.6,1.18,1.34);
      box(group,cream,0,1.30,0,2.63,.1,1.37);
      // The dial and cheeks read from either side of the bend.
      for (const sign of [-1,1]) {
        box(group,cocoa,.46 * sign,.81,0,.13,.29,1.37);
        box(group,0xff9175,.69 * sign,.6,0,.25,.1,1.37);
        box(group,cream,.12 * sign,.61,0,.29,.08,1.37).rotation.z = sign * .38;
        part(group,new T.CylinderGeometry(.26,.26,.1,12),cream,sign * 1.31,.73,0).rotation.z = Math.PI / 2;
        box(group,cocoa,sign * 1.37,.8,-.04,.04,.25,.07).rotation.x = -.55;
      }
      box(group,cocoa,0,1.36,0,2.18,.08,.64);
      bake(group);
      const lever = box(group,cream,1.45,1,0,.55,.25,.5);
      const slice = new T.Group();
      group.add(slice);
      box(slice,0xb95c24,0,0,0,1.85,1.7,.42);
      box(slice,cream,0,0,0,1.58,1.45,.45);
      box(slice,0xffb622,0,.12,0,.65,.43,.48).rotation.z = .32;
      // Overlapping round lobes form the crown, with a lighter inset crumb.
      for (const x of [-.46,.46]) {
        part(slice,new T.SphereGeometry(1,10,6),0xb95c24,x,.68,0).scale.set(.58,.44,.21);
        part(slice,new T.SphereGeometry(1,10,6),cream,x,.66,0).scale.set(.46,.34,.23);
      }
      bake(slice);
      actors.push((race,still) => {
        const pop = race.toastEntries?.get(mark);
        const lift = still || pop == null ? 0 : Math.max(0,Math.min(1,1 - (race.tick - pop) / 42));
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

function kitchenPilot({ T,track,anchor,box,part,bake,low,actors,side,cream,berry,cocoa }) {
  // Keep the route and art experiments independent. Each scenic assembly
  // batches the static parts and adds at most one moving group.
  const pilot = {
    sink:[.42,1,1.5], stove:[.40,-1,1.5],
  }[track.theme];
  if (pilot && track.scenic) {
    const [fraction,hand,radius] = pilot;
    const root = anchor(fraction*track.length,hand*side,radius);
    if (root) {
      root.name = 'scenic-'+track.theme;
      root.rotation.y += hand*side*({ sink:.89, stove:1.33 }[track.theme]);
      const blue=0x278188, white=0xfff6df;
      const round = (color,x,y,z,w,h,d) =>
        part(root,new T.SphereGeometry(1,low?10:16,low?6:10),color,x,y,z).scale.set(w,h,d);
      const drum = (color,y,r,h) =>
        part(root,new T.CylinderGeometry(r,r,h,16),color,0,y,0);
      const moving = new T.Group();
      if (track.theme === 'sink' || track.theme === 'stove') {
        const sink=track.theme==='sink';
        const mark=track.hazards.find(h=>h.type===(sink?'bubbles':'burner'));
        if (sink) {
          for(let j=0;j<6;j++) drum(j%2?blue:white,.15+j*.27,1.27,.26);
          box(root,blue,0,2.26,.75,.34,2.78,.34);
          box(root,blue,0,3.55,0,.34,.35,1.77);
          box(root,cream,0,3.37,-.74,.43,.28,.43);
          box(root,berry,0,3.88,.72,1.07,.17,.23);
          round(cream,0,3.9,.72,.21,.19,.21);
          box(moving,0x66dcff,0,-.85,0,.21,1.7,.21);
          moving.position.set(0,3.44,-.72);
        } else {
          round(berry,0,1.15,0,1.21,1.12,1.1);
          part(root,new T.TorusGeometry(.95,.14,6,18),cocoa,0,2.2,0);
          drum(cream,2.11,.78,.2);
          round(cocoa,0,2.38,0,.24,.23,.24);
          round(cream,0,1.16,-1.04,.55,.55,.11);
          moving.position.set(0,1.16,-1.19);
          box(moving,cocoa,0,.18,0,.11,.53,.08);
        }
        if (mark) actors.push((r,still)=>{
          const t=Math.max(0,r.tick)+mark.phase;
          if(sink) moving.scale.y=t%210<105?1:t%210>=180 ? .5 : .1;
          else moving.rotation.z=t%240>=142?1:t%240>=104?0:-1;
        });
      }
      bake(root);
      if (moving.children.length) { bake(moving); root.add(moving); }
    }
  }
}
