// Greybox meshes. Every mesh is one merged geometry in figure space (origin at
// the feet), so the idle and tap deformations in the shader move all parts of a
// figure together. Codex replaces these with GLBs that carry the same
// attributes: position, normal, color and a vec4 oNormal: the smooth outline
// direction, then a colour mask in w (0 as painted, 1 shirt, 2 legs, 3 skin, 4 hair).
import * as THREE from './vendor/three.module.min.js';
THREE.ColorManagement.enabled = false;
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
const plane = (w, h) => new THREE.PlaneGeometry(w, h);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();

class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.o = []; }
  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(m.compose(new THREE.Vector3(), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1)));
    const c = new THREE.Color(color), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      this.p.push(v.x + (o.x || 0), v.y + (o.y || 0), v.z + (o.z || 0));
      this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      v.normalize(); this.o.push(v.x, v.y, v.z, o.mask || 0);
      this.c.push(c.r, c.g, c.b);
    }
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry(), f = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('oNormal', this.o.flat(), 4);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    return g;
  }
}
const INK = '#392832';
function eyes(b, y, z, gap = .05) { for (const s of [-1, 1]) b.add(plane(.034, .05), INK, { x: s * gap, y, z }); }

export function bodyMesh(body, pose) {
  const b = new Build(), w = {round:1.3,child:.8,tall:.84,elderly:1.08,mascot:1.42}[body]??1;
  const step = pose==='walk'?.07:pose==='peek'?.025:0;
  const reach = pose==='point'||pose==='carry';
  const raised = pose==='wave'||pose==='cheer';
  for (const s of [-1, 1]) b.add(box(.085, .2, .1), '#fff', { x: s * .058 * w, y: .1, z: s * step, mask: 2 });
  b.add(cyl(.085 * w, .13 * w, .25, 7), '#fff', { y: .31, mask: 1 });
  b.add(box(.06, .2, .06), '#fff', { x: -.15 * w, y: pose==='cheer'?.49:.33, z: -step, rz: -.35, mask: 1 });
  if (raised) b.add(box(.06, .22, .06), '#fff', { x: .16 * w, y: .5, rz: -.45, mask: 1 });
  else b.add(box(.06, .2, .06), '#fff', { x: .15 * w, y: reach?.39:.33, z: reach?.06:step, rz: reach?1.05:.35, mask: 1 });
  b.add(new THREE.SphereGeometry(.135, 8, 5), '#fff', { y: .54, mask: 3 }); eyes(b, .55, .134);
  const geometry=b.done();
  if (pose==='sit') geometry.scale(1,.87,1.02);
  if (body==='child') geometry.scale(1,.86,1);
  if (body==='tall') geometry.scale(1,1.13,1);
  return geometry;
}
const HY = .54;
const capShell = (r,n=6) => new THREE.SphereGeometry(r,n,2,0,Math.PI*2,0,1.57);
const openCylinder = (top,bottom,height,segments=6) => new THREE.CylinderGeometry(top,bottom,height,segments,1,true);
const HEAD = {
  short:b=>b.add(capShell(.148),'#fff',{y:HY+.012,z:-.02,mask:4}),
  long:b=>HEAD.short(b).add(box(.25,.20,.075),'#fff',{y:HY-.08,z:-.106,mask:4}),
  bun:b=>b.add(capShell(.148,5),'#fff',{y:HY+.012,z:-.02,mask:4}).add(ball(.075,0),'#fff',{y:HY+.19,mask:4}),
  cap:(b,c)=>b.add(capShell(.152),c,{y:HY+.02}).add(box(.18,.025,.13),c,{y:HY+.05,z:.17}),
  chef:(b,c)=>b.add(openCylinder(.122,.118,.09),c,{y:HY+.135}).add(cyl(.159,.126,.10,6),c,{y:HY+.22}),
  straw:(b,c)=>b.add(cyl(.24,.24,.025,6),c,{y:HY+.08}).add(openCylinder(.1,.13,.11),c,{y:HY+.14}),
  party:(b,c)=>b.add(cone(.11,.26,7),c,{y:HY+.23}),
  beanie:(b,c)=>b.add(capShell(.158),c,{y:HY+.02}),
  topper:(b,c)=>b.add(cyl(.20,.20,.025,6),c,{y:HY+.1}).add(openCylinder(.12,.115,.2),c,{y:HY+.2}),
  bow:b=>HEAD.short(b).add(cone(.07,.12,4),'#bf514c',{x:-.07,y:HY+.17,rz:-1.57}).add(cone(.07,.12,4),'#bf514c',{x:.07,y:HY+.17,rz:1.57}),
};
const hatDefault = {cap:'#416c9b',chef:'#fff3dd',straw:'#dfb760',party:'#c36083',beanie:'#618763',topper:'#453844'};
const accent = ['#b65c4e','#698992','#d6a452','#78546f','#739062','#a6694e'];
const hatPalettes = {
  cap:['#6b8099','#896579','#637b56'],
  chef:['#f3ecd0','#e7dfcd','#faf0de'],
  straw:['#d4a95e','#dbb875','#b99154'],
  party:['#c986a0','#b6725e','#e0aa51'],
  beanie:['#718750','#86566d','#5d8186'],
  topper:['#615151','#564653','#45596b'],
};
export const headMesh = id => {
  const [base,variant] = id.split('-');
  const geometry=HEAD[base](new Build(),hatPalettes[base]?.[Number(variant)-1]??hatDefault[base]).done();
  if (variant && !hatDefault[base]) geometry.scale(1+(Number(variant)-2)*.07,1,1);
  return geometry;
};
const stick = (length) => new THREE.CylinderGeometry(.008,.008,length,3,1,true);
const HELDS = {
  balloon:(b,c)=>b.add(stick(.4),'#8a7f78',{x:.22,y:.56}).add(ball(.12,0),c,{x:.22,y:.82,sy:1.15}),
  apple:(b,c)=>b.add(stick(.18),'#e9d6ac',{x:.21,y:.3,z:.06}).add(ball(.06,0),c,{x:.21,y:.42,z:.06}),
  flag:(b,c)=>b.add(stick(.5),'#8b6b45',{x:.22,y:.45}).add(box(.22,.14,.02),c,{x:.33,y:.63}),
  basket:(b,c)=>b.add(cyl(.1,.07,.1,5),c,{x:.22,y:.22,z:.06}).add(cone(.07,.05,4),'#be5144',{x:.22,y:.28,z:.06}),
  lantern:(b,c)=>b.add(stick(.3),'#a97652',{x:.22,y:.35}).add(box(.15,.17,.15),c,{x:.22,y:.54}),
};
const heldDefault={balloon:'#d26871',apple:'#b74845',flag:'#efc476',basket:'#b27a3e',lantern:'#dfa556'};
export const heldMesh=id=>{
  const [base,variant]=id.split('-');
  const tint=accent[(Number(variant)-1+Object.keys(HELDS).indexOf(base))%accent.length];
  return HELDS[base](new Build(),tint??heldDefault[base]).done();
};

export function castMesh(c,pose='stand') {
  const b = new Build();
  const corgi = c.id === 'corgi';
  const panda = c.id === 'panda';
  const fox = c.id === 'foxy';
  const mabel = c.id === 'mabel';
  const honey = c.id === 'honey';
  const pork = c.id === 'pork';
  for (const s of [-1, 1]) b.add(box(.1, corgi?.11:.16, .12), panda ? INK : c.fur, { x: s * .075, y: corgi?.055:.08 });
  b.add(ball(.18), c.id === 'mabel' ? '#4f86c6' : c.fur, { y: .28, sy: 1.1 }).add(ball(.13), c.belly, { y: .27, z: .08 });
  for (const s of [-1, 1]) b.add(box(.07, .2, .08), c.id === 'panda' ? INK : c.fur, { x:s*.2,y:pose==='wave'&&s===1?.48:.3, z:pose==='walk'?s*.04:0, rz:pose==='wave'&&s===1?-.9:s*.5 });
  b.add(ball(.175), c.fur, { y: .56 });
  if (c.id !== 'mabel') b.add(ball(.075, 0), c.belly, { y: .52, z: .15 }).add(box(.04, .03, .02), INK, { y: .54, z: .225 });
  eyes(b, .6, .18, .068);
  if (c.ears === 'point') for (const s of [-1, 1]) b.add(cone(.07, .17, 5), c.fur, { x: s * .11, y: .76, rz: -s * .25 });
  if (c.ears === 'round') for (const s of [-1, 1]) b.add(ball(.07, 0), c.id === 'panda' ? INK : c.fur, { x: s * .13, y: .7 });
  if (c.ears === 'flop') for (const s of [-1, 1]) b.add(box(.09, .12, .04), '#e6808f', { x: s * .13, y: .68, rz: -s * .5 });
  if (c.ears === 'bun') b.add(new THREE.SphereGeometry(.19, 8, 4, 0, 6.3, 0, 1.4), '#b9b4ad', { y: .58, z: -.02 }).add(ball(.09, 0), '#b9b4ad', { y: .8 });
  if (honey) {
    b.add(new THREE.SphereGeometry(.177, 8, 3, 0, Math.PI * 2, 0, 1.4), '#5482aa', { y:.59 });
    b.add(box(.22,.035,.12),'#385c85',{y:.61,z:-.16});
    for (let stripe=0;stripe<3;stripe++) b.add(box(.27,.035,.045),stripe%2?'#fff9e5':'#b8534c',{y:.23+stripe*.046,z:.176});
    b.add(cyl(.095,.082,.09,8),'#bc853d',{x:.22,y:.18,z:.13});
    b.add(box(.022,.19,.022),'#805432',{x:.21,y:.33,z:.15,rz:.5});
  }
  if (fox) {
    b.add(box(.25,.14,.055),'#4c7f9e',{y:.22,z:.16});
    for (const x of [-.081,.081]) b.add(box(.04,.16,.045),'#4c7f9e',{x,y:.34,z:.14});
    b.add(ball(.09,0),'#d36f43',{x:-.2,y:.23,z:-.11,sy:1.2,rz:-.8}).add(ball(.055,0),'#fff3db',{x:-.27,y:.28,z:-.12});
    b.add(box(.017,.25,.022),'#9c6c47',{x:.23,y:.34,z:.09,rz:.62}).add(cone(.034,.08,5),'#7ca78b',{x:.16,y:.48,z:.09,rz:.62});
  }
  if (panda) {
    for (const s of [-1,1]) b.add(plane(.07,.09),INK,{x:s*.07,y:.6,z:.176});
    for (let layer=0;layer<3;layer++) b.add(cyl(.184,.184,.043,10),layer===1?'#f6d183':'#d8944e',{y:.16+layer*.052});
    b.add(box(.21,.17,.035),'#fff2d4',{y:.25,z:.183}).add(box(.075,.046,.024),'#89a477',{x:.041,y:.21,z:.208});
  }
  if (pork) b.add(box(.24,.13,.06),'#80aec8',{y:.31,z:.13});
  if (pork) b.add(ball(.08, 0), '#b8752f', { x: .18, y: .26, z: .17 }).add(box(.22, .03, .03), '#6b4023', { x: .3, y: .34, z: .17, rz: .6 });
  if (corgi) {
    for (const x of [-.174,.174]) b.add(ball(.061,0),'#efbd4a',{x,y:.57,z:.025,sy:1.6});
    b.add(cyl(.046,.046,.022,7),'#efc56a',{y:.345,z:.211,rx:Math.PI/2});
    b.add(ball(.055,0),'#fff0bb',{x:-.08,y:.14,z:-.19});
  }
  if (mabel) {
    b.add(box(.24,.23,.038),'#fdf6df',{y:.25,z:.17}).add(box(.28,.035,.045),'#b4594a',{y:.235,z:.197});
    b.add(cyl(.095,.087,.025,9),'#c17c39',{x:.235,y:.35,z:.12});
    b.add(ball(.078,0),'#e7ab5e',{x:.235,y:.375,z:.12,sy:.38});
  }
  return b.done();
}
export function animalMesh(id,pose='stand') {
  const b = new Build(), fur = { mask: 1 };
  const species=id;
  if (id==='goose'||id==='hen') id='duck';
  else if (id==='kitten'||id==='hare'||id==='puppy') id='cat';
  else if (id==='goat'||id==='calf'||id==='hedgehog') id='sheep';
  if (id === 'duck') b.add(ball(.14), '#fff', { y: .14, sz: 1.3, ...fur }).add(ball(.085), '#fff', { y: .3, z: .11, ...fur }).add(cone(.04, .1, 5), '#f08a2c', { y: .29, z: .21, rx: 1.57 });
  else {
    const fat = id === 'pig' ? 1.15 : id === 'cat' ? .75 : 1;
    b.add(ball(.16), '#fff', { y: .2, sx: 1.35, sy: fat, sz: fat, ...fur });
    for (const x of [-.12, .12]) for (const z of [-.06, .06]) b.add(box(.05, .12, .05), id === 'sheep' ? INK : '#fff', { x, y: .06, z, mask: id === 'sheep' ? 0 : 1 });
    b.add(ball(.11), '#fff', { x: .18, y: .31, z: .06, mask: id === 'sheep' ? 0 : 1 });
    if (id === 'sheep') b.add(ball(.1), INK, { x: .19, y: .31, z: .08 });
    if (id === 'cat') { for (const z of [-.05, .06]) b.add(cone(.045, .1, 4), '#fff', { x: .17 + z, y: .43, z: .06, ...fur }); b.add(box(.035, .26, .035), '#fff', { x: -.22, y: .32, rz: .3, ...fur }); }
    if (id === 'pig') b.add(cyl(.05, .05, .05, 7), '#f285ad', { x: .2, y: .3, z: .18, rx: 1.57 });
  }
  if (species==='goose'||species==='hen') {
    b.add(cone(.05,.13,5),'#c56a4e',{y:.39,z:.11});
  } else if (species==='hare'||species==='goat') {
    for (const z of [-.05,.06]) b.add(cone(.035,.16,5),species==='hare'?'#d5a68a':'#cbbb99',{x:.18+z,y:.47,z:.07});
  } else if (species==='hedgehog') {
    for (let i=0;i<5;i++) b.add(cone(.049,.12,4),'#6e5447',{x:-.11+i*.045,y:.31+(i%2)*.04,z:.045,rz:.5});
  }
  const geometry=b.done();
  if (species==='kitten') geometry.scale(.82,.85,.85);
  if (species==='calf') geometry.scale(1.12,1.23,1.12);
  if (pose==='sit') geometry.scale(1,.86,1);
  if (pose==='walk') geometry.rotateY(.12);
  return geometry;
}
export function objectMesh(id) {
  const b = new Build();
  if (id === 'parcel') b.add(box(.34, .24, .28), '#c08a52', { y: .12 }).add(box(.06, .25, .29), '#e2483d', { y: .12 }).add(ball(.07, 0), '#e2483d', { y: .27 });
  if (id === 'trophy') b.add(cyl(.13, .06, .18, 9), '#cfd6df', { y: .3 }).add(cyl(.03, .03, .12, 6), '#cfd6df', { y: .17 }).add(box(.2, .1, .2), '#5b4636', { y: .05 }).add(new THREE.TorusGeometry(.15, .022, 4, 10), '#cfd6df', { y: .32 });
  if (id === 'umbrella') b.add(cone(.27, .17, 8), '#8c5cc4', { y: .38 }).add(cone(.14, .1, 8), '#f5c93b', { y: .45 }).add(box(.025, .34, .025), '#5b4636', { y: .17 });
  return b.done();
}
export const goldenMesh = () => { const b = new Build(); for (let i = -2; i <= 2; i++) b.add(ball(.1 - Math.abs(i) * .018, 0), i % 2 ? '#f0b21f' : '#ffd94a', { x: i * .075, y: .12 + (Math.abs(i) === 2 ? -.03 : 0) }); return b.done().scale(1,1.27,1); };

const gable = (w, h, d, color, b, y) => b.add(new THREE.CylinderGeometry(.5, .5, 1, 3), color, { rx: Math.PI / 2, sx: w * 1.16, sy: h * 1.35, sz: d, y });
const PROP = {
  cottage: b => { b.add(box(2.7, 1.5, 2), '#f4e2bd', { y: .75 }); gable(3.1, 1.4, 2.3, '#c9563d', b, 1.75); b.add(box(.63,.94,.07),'#66493a',{y:.47,z:1.02}).add(box(.48,.86,.08),'#778456',{y:.43,z:1.055});
    b.add(box(.36,.82,.38),'#b76b51',{x:-.81,y:1.93,z:-.49}).add(box(.45,.12,.46),'#804d42',{x:-.81,y:2.39,z:-.49});
    for (const x of [-.85,.85]) {
      b.add(box(.54,.53,.05),'#7a593a',{x,y:.83,z:1.031}).add(box(.44,.43,.06),'#f4c776',{x,y:.83,z:1.046});
      b.add(box(.04,.43,.07),'#945f42',{x,y:.83,z:1.08}).add(box(.43,.04,.07),'#945f42',{x,y:.83,z:1.08});
      b.add(box(.62,.15,.19),'#b57f4e',{x,y:.56,z:1.04});
    } },
  tent: b => { for (const x of [-1.5, 1.5]) for (const z of [-1, 1]) b.add(cyl(.05, .05, 1.2, 5), '#fff', { x, y: .6, z }); b.add(cone(2.1, 1.1, 8), '#fff6e4', { y: 1.72, sz: .72 }); for (let i = 0; i < 4; i++) b.add(box(.36, .24, .04), i % 2 ? '#fff' : '#e2483d', { x: -1.1 + i * .73, y: 1.12, z: 1.12 }); b.add(box(3, .5, .4), '#c9995c', { y: .25, z: -.5 }); },
  stall: b => { b.add(box(2, .55, .8), '#b9834a', { y: .28 }); for (const x of [-.95, .95]) b.add(cyl(.04, .04, 1.4, 5), '#6f4a2c', { x, y: .7, z: -.35 }); for (let i = 0; i < 5; i++) b.add(box(.43, .06, 1), i % 2 ? '#fff1d9' : '#4d7755', { x: -.86 + i * .43, y: 1.36, rx: .4 }); for (let i = 0; i < 5; i++) b.add(ball(.1, 0), ['#e2483d', '#f08a2c', '#f5c93b', '#7fbf4d', '#c9242f'][i], { x: -.75 + i * .37, y: .64, z: .15 }); },
  tree: b => { b.add(cyl(.12, .16, .7, 7), '#7a5232', { y: .35 }).add(ball(.6), '#78934e', { y: 1.2 }).add(ball(.31,0),'#ac9c55',{x:.24,y:1.48,z:.18}); for (let i = 0; i < 6; i++) b.add(ball(.07, 0), '#e2483d', { x: Math.cos(i * 1.05) * .45, y: 1 + (i % 3) * .2, z: .28 + (i % 2) * .16 }); },
  bandstand: b => { b.add(cyl(1.6, 1.7, .34, 12), '#d9b37c', { y: .17, sz: .8 }); b.add(cyl(1.45, 1.45, .02, 12), '#f0d6a4', { y: .35, sz: .8 }); },
  hay: b => b.add(box(.95, .55, .6), '#e8c45c', { y: .275 }).add(box(.06, .57, .62), '#b98f35', { x: -.22, y: .275 }).add(box(.06, .57, .62), '#b98f35', { x: .22, y: .275 }),
  fence: b => { for (const x of [-.9, -.3, .3, .9]) b.add(box(.1, .5, .08), '#fbf4e4', { x, y: .25 }); for (const y of [.18, .38]) b.add(box(2, .07, .05), '#fbf4e4', { y }); },
  barrel: b => b.add(cyl(.23, .21, .58, 9), '#95602f', { y: .29 }).add(cyl(.24, .24, .06, 9), '#54474a', { y: .42 }).add(cyl(.23, .23, .06, 9), '#54474a', { y: .14 }),
  crate: b => b.add(box(.52, .48, .52), '#c9995c', { y: .24 }).add(box(.54, .07, .54), '#936737', { y: .45 }),
  lamp: b => b.add(cyl(.04, .06, 1.4, 6), '#3d3a48', { y: .7 }).add(box(.2, .26, .2), '#ffe39a', { y: 1.5 }).add(cone(.18, .13, 4), '#3d3a48', { y: 1.68, ry: .78 }),
  bush: b => b.add(ball(.34), '#4c9844', { y: .28 }).add(ball(.25, 0), '#61b053', { x: .3, y: .2 }).add(ball(.25, 0), '#3f853b', { x: -.3, y: .2 }),
  pumpkin: b => b.add(ball(.24), '#ee8a2a', { y: .18, sy: .78 }).add(cyl(.03, .04, .1, 5), '#4b7a35', { y: .39 }),
  table: b => { b.add(box(1.5, .08, .65), '#fff8ea', { y: .44 }); for (const x of [-.6, .6]) b.add(box(.08, .42, .5), '#936737', { x, y: .21 }); for (let i = 0; i < 3; i++) b.add(cyl(.16, .12, .09, 8), ['#d9a05b', '#c9242f', '#8c5cc4'][i], { x: -.45 + i * .45, y: .52 }); },
  well: b => { b.add(cyl(.5, .52, .5, 10), '#9b9aa3', { y: .25 }).add(cyl(.4, .4, .02, 10), '#3d7bd9', { y: .51 }); for (const x of [-.42, .42]) b.add(box(.07, .7, .07), '#7a5232', { x, y: .8 }); gable(1.1, .45, .8, '#c9563d', b, 1.2); },
  bench: b => {
    b.add(box(.88,.08,.31),'#c29561',{y:.24}).add(box(.88,.22,.06),'#a7774e',{y:.415,z:-.13});
    for (const x of [-.31,.31]) b.add(box(.07,.28,.24),'#795c40',{x,y:.14});
  },
  flowerbox: b => {
    b.add(box(.59,.19,.34),'#ad7243',{y:.095});
    for (let i=0;i<5;i++) {
      const x=-.23+i*.115;
      b.add(cone(.068,.19,4),'#688150',{x,y:.22,z:.01});
      b.add(ball(.06,0),i%2?'#fff4d1':'#f5bd62',{x,y:.32,z:.01});
    }
  },
  scarecrow: b => {
    b.add(cyl(.026,.043,.93,5),'#916343',{y:.46}).add(box(.68,.075,.075),'#b59152',{y:.67});
    b.add(box(.26,.33,.17),'#a86854',{y:.53}).add(ball(.113,0),'#e5b782',{y:.81});
    b.add(cyl(.17,.17,.04,7),'#d3a85d',{y:.89}).add(cyl(.09,.108,.09,7),'#e4b96c',{y:.94});
  },
  banner: b => {
    for (const x of [-.6, .6]) b.add(cyl(.035, .05, 1.25, 5), '#884e31', { x, y: .625 });
    for (let i = 0; i < 5; i++) b.add(cone(.12, .23, 3), ['#a44648', '#e7b74f', '#507954'][i % 3], { x: -.46 + i * .23, y: 1.08 - (2 - Math.abs(i-2)) * .055, rz: Math.PI, sz: .22 });
  },
  apples: b => {
    b.add(cyl(.26, .18, .3, 8), '#a17845', { y: .15 });
    for (let i = 0; i < 7; i++) b.add(ball(.11, 0), i % 3 ? '#c34d44' : '#88a357', { x: Math.sin(i * 2) * .15, z: Math.cos(i * 2) * .15, y: .29 + .05 * (i % 3) });
  },
  duckpond: b => {
    b.add(cyl(.52, .47, .16, 9), '#725a49', { y: .08, sz: .8 }).add(cyl(.47, .47, .025, 10), '#6eb2ba', { y: .17, sz: .8 });
    b.add(ball(.14, 0), '#fff2b6', { x: .17, y: .22, sx: 1.4 }).add(ball(.075, 0), '#fff2b6', { x: .31, y: .31 }).add(cone(.04, .09, 5), '#e38d39', { x: .39, y: .3, rz: -1.57 });
  },
  pinwheel: b => {
    b.add(cyl(.02, .03, .94, 5), '#9f6943', { y: .47 });
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;
      b.add(cone(.13, .26, 3), ['#a94e62', '#e6ad45'][i % 2], { x: Math.sin(angle) * .14, y: .85 + Math.cos(angle) * .14, rz: angle, sz: .22 });
    }
  },
  bell: b => {
    b.add(box(.58, .1, .46), '#b47b47', { y: .05 }).add(cyl(.035, .055, .86, 5), '#704936', { y: .49 });
    b.add(cyl(.11, .21, .29, 8), '#edb946', { y: .95, x: .07 }).add(ball(.035, 0), '#987040', { y: .78, x: .07 });
  },
  sheep: b => { b.add(ball(.3), '#fffaf0', { y: .36, sx: 1.25 }).add(ball(.15), INK, { x: .36, y: .48, z: .1 }); for (const x of [-.18, .18]) b.add(box(.08, .2, .08), INK, { x, y: .1, z: .08 }); },
  tractor: b => { b.add(box(1, .4, .6), '#e2483d', { x: .2, y: .6 }).add(box(.55, .7, .7), '#e2483d', { x: -.45, y: .72 }).add(box(.65, .08, .8), '#b9352c', { x: -.45, y: 1.12 }); for (const s of [-1, 1]) b.add(cyl(.42, .42, .16, 10), '#33303c', { x: -.45, y: .42, z: s * .46, rx: 1.57 }).add(cyl(.25, .25, .14, 10), '#33303c', { x: .5, y: .25, z: s * .36, rx: 1.57 }); b.add(cyl(.05, .05, .45, 6), '#54474a', { x: .45, y: 1 }); },
  pie: b => b.add(cyl(.26, .26, .36, 9), '#936737', { y: .18 }).add(cyl(.28, .22, .12, 10), '#dfa04e', { y: .42 }).add(ball(.22, 0), '#c97c2f', { y: .47, sy: .35 }),
};
export const propMesh = type => { const b = new Build(); PROP[type](b); return b.done(); };
export const groundMesh = (w, d, color) => new Build().add(plane(w, d), color, { rx: -Math.PI / 2 }).done();

export function groundDecor(place) {
  const model=new Build();
  for(const [i,[x,z,scale]] of place.paving.entries()) {
    for(const side of [-1,1]) {
      const long = i < 64;
      model.add(box((long?.65:.63)*scale,.013,(long?.64:.67)*scale),
        ['#e0c7a0','#e5cda7','#d9bf97','#ddc39e'][i%4],
        {x:x+(long?0:side*.34),y:.013,z:z+(long?side*.34:0),ry:(i%5-2)*.025});
    }
  }
  for(const [i,[x,z,scale]] of place.meadow.entries()) {
    model.add(ball(.13,0),i%3?'#9ba66b':'#99a06b',{x,y:.022,z,sy:.12,sx:scale*1.7,sz:scale});
  }
  return model.done();
}
