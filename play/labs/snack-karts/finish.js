import * as T from './vendor/three.module.min.js';

// The start_gate asset has posts 3.26 units either side of the centre.
// Cloth and gold binding share one double-sided, vertex-coloured buffer.
export function finishFlags(scene, track, low) {
  const gate = track.at(.45);
  const positions = [], colors = [], indices = [];
  for (const sign of [-1,1]) {
    for (let col=0; col<7; col++) for (let row=0; row<4; row++) {
      const start = positions.length / 3;
      const color = new T.Color(col === 0 ? 0xffb832 : (col+row)%2 ? 0xfff3ce : 0x312135);
      for (const [dx,dy] of [[0,0],[1,0],[1,1],[0,1]]) {
        const u = (col+dx)/7;
        positions.push(sign*(3.26+u*1.68), 3.06-(row+dy)*.28-.16*u, .08);
        colors.push(color.r,color.g,color.b);
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  const geometry = new T.BufferGeometry();
  const xyz = new T.Float32BufferAttribute(positions,3);
  geometry.setAttribute('position',xyz);
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0,2.4,0),5.4);
  const cloth = new T.Mesh(geometry,new T.MeshBasicMaterial({ vertexColors:true,side:T.DoubleSide }));
  cloth.position.set(gate.x,gate.y,gate.z);
  cloth.rotation.y = gate.angle;
  cloth.userData.owned = true;
  cloth.visible = false;
  scene.add(cloth);
  let last = null;
  return (race, reduced) => {
    const p = race.player;
    cloth.visible = race.kind !== 'lesson' && race.tick >= 0 && p.lap >= track.laps-1;
    if (!cloth.visible) return;
    const elapsed = race.tick - (p.finalLapTick ?? -Infinity);
    const still = reduced || low || p.solo;
    const opening = !still && elapsed < 18;
    const waving = !still && (opening || p.s < 10 || p.s > track.length-30);
    const frame = waving ? race.tick : -1;
    if (frame === last) return;
    last = frame;
    const amount = opening ? 1-Math.pow(1-elapsed/18,3) : 1;
    for(let i=0; i<xyz.count; i++) {
      const x = positions[i*3], sign = Math.sign(x), reach = Math.abs(x)-3.26;
      const ripple = waving ? Math.sin(reach*3.4-frame*.17)*reach : 0;
      xyz.setXYZ(i,sign*(3.26+reach*amount),positions[i*3+1]+ripple*.045,.08+ripple*.11);
      const shade = 1-Math.abs(ripple)*.15;
      geometry.attributes.color.setXYZ(i,colors[i*3]*shade,colors[i*3+1]*shade,colors[i*3+2]*shade);
    }
    geometry.attributes.color.needsUpdate = xyz.needsUpdate = true;
  };
}

// Coalesce a pile-up, with a real spin taking precedence over contact.
export function collisionPulse(events, tick, previous) {
  if (tick-previous < 15) return 0;
  let tier = 0;
  for (const event of events) {
    if (event.type === 'hit') return 1;
    if (event.type === 'wall' || event.type === 'bump')
      tier = Math.max(tier, event.strength >= .75 ? 2 : 1);
  }
  return tier;
}
