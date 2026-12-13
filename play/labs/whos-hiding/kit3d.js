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
  const reach = pose==='carry';
  const raised = pose==='wave'||pose==='cheer';
  for (const s of [-1, 1]) b.add(box(.085, .2, .1), '#fff', { x: s * .058 * w, y: .1, z: s * step, mask: 2 });
  b.add(cyl(.085 * w, .13 * w, .25, 7), '#fff', { y: .31, mask: 1 });
  b.add(box(.06, .2, .06), '#fff', { x: -.15 * w, y: pose==='cheer'?.49:.33, z: -step, rz: -.35, mask: 1 });
  if (pose==='point') b.add(box(.067,.25,.064),'#fff',{x:.15*w+.088,y:.414,z:.018,rz:-1.42,mask:1});
  else if (raised) b.add(box(.06, .22, .06), '#fff', { x: .16 * w, y: .5, rz: -.45, mask: 1.25 });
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
  if (c.id !== 'mabel' && c.ears!=='host') b.add(ball(.075, 0), c.belly, { y: .52, z: .15 }).add(box(.04, .03, .02), INK, { y: .54, z: .225 });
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
  if (c.id==='comb'||c.id==='pam') {
    const blue=c.id==='comb'?'#38596d':'#5879a4';
    b.add(cyl(.138,.185,.09,8),blue,{y:.689}).add(box(.185,.027,.115),blue,{y:.663,z:.161});
    b.add(ball(.047,0),'#e9b75d',{y:.69,z:.156,sz:.48});
  }
  if (c.id==='comb') {
    b.add(ball(.155,0),'#dca348',{y:.467,z:.12,sx:.97,sy:.7,sz:.65});
    for(const x of [-.086,.086]) b.add(ball(.075,0),'#e5b753',{x,y:.503,z:.152,sy:.51});
    b.add(box(.246,.23,.038),'#385b6e',{y:.26,z:.188});
    for(const y of [.25,.32]) b.add(ball(.025,0),'#dbb86d',{y,z:.217});
  }
  if (c.id==='pepper') {
    b.add(capShell(.177,7),'#633f41',{y:.59}).add(box(.21,.045,.14),'#a04f55',{y:.61,z:.123});
    for(const x of [-.085,-.031,.027,.081]) b.add(box(.043,.205,.043),x<0?'#a35f67':'#d5ac8e',{x,y:.28,z:.18});
    b.add(cone(.035,.101,5),'#c94648',{x:.072,y:.37,z:.207,rz:-.55});
    b.add(ball(.061,0),'#7b5145',{y:.503,z:.15,sx:1.26,sy:.52,sz:.72});
  }
  if (c.id==='pam') {
    b.add(capShell(.165),'#3f343a',{y:.550,z:-.055});
    b.add(box(.047,.28,.048),'#833f49',{x:-.041,y:.31,z:.182,rz:.39});
    b.add(box(.184,.154,.09),'#bd675d',{x:.129,y:.19,z:.19}).add(box(.063,.042,.067),'#ebc786',{x:.141,y:.231,z:.239});
  }
  return b.done();
}
export function animalMesh(id,pose='stand') {
  const b = new Build(), fur = { mask: 1 };
  const species=id;
  if (id==='puppy') {
    b.add(ball(.151),'#fff',{y:.207,sx:1.25,sy:.91,sz:.89,...fur});
    for (const x of [-.112,.115]) for (const z of [-.067,.067])
      b.add(box(.066,.148,.063),'#fff',{x,y:.081,z,...fur});
    b.add(ball(.133),'#fff',{x:.148,y:.32,z:.055,...fur});
    for (const z of [-.047,.16])
      b.add(ball(.083,0),'#6b422c',{x:.092,y:.32,z,sx:.98,sy:1.52,sz:.63,rz:-.38});
    b.add(ball(.074,0),'#ffe6bd',{x:.237,y:.304,z:.125,sx:1.2})
      .add(ball(.037,0),INK,{x:.283,y:.348,z:.16})
      .add(ball(.022,0),INK,{x:.201,y:.392,z:.14})
      .add(new THREE.TorusGeometry(.069,.029,5,9,4.8),'#fff',{x:-.19,y:.323,rz:-1.3,...fur});
  } else if (id==='goose') {
    b.add(ball(.151),'#fff',{y:.17,sx:1.35,sz:.9,...fur})
      .add(cyl(.046,.067,.293,7),'#fff',{x:.153,y:.339,z:.052,rz:-.34,...fur})
      .add(ball(.087),'#fff',{x:.208,y:.502,z:.058,...fur})
      .add(cone(.049,.135,6),'#f49726',{x:.318,y:.492,z:.075,rz:-1.64})
      .add(ball(.018,0),INK,{x:.244,y:.533,z:.137});
    for (const z of [-.1,.1]) b.add(ball(.102,0),'#fff',{x:-.043,y:.197,z,sx:1.48,sz:.62,...fur});
  } else if (id==='hen') {
    b.add(ball(.168),'#fff',{y:.2,sy:.95,...fur})
      .add(ball(.105),'#fff',{x:.126,y:.328,z:.058,...fur})
      .add(cone(.05,.098,5),'#ffb038',{x:.26,y:.323,z:.074,rz:-1.63})
      .add(ball(.02,0),INK,{x:.173,y:.359,z:.143});
    for(let i=-1;i<=1;i++) {
      b.add(ball(.046,0),'#ce4033',{x:.12+.054*i,y:.435-.016*Math.abs(i),z:.054,sy:1.25})
        .add(ball(.066,0),'#226366',{x:-.165,y:.307,z:i*.064,rz:.65,sy:1.9});
    }
  } else {
    if (id==='kitten'||id==='hare') id='cat';
    else if (id==='goat'||id==='calf'||id==='hedgehog') id='sheep';
    if (id === 'duck') b.add(ball(.14), '#fff', { y: .14, sz: 1.3, ...fur }).add(ball(.085), '#fff', { y: .3, z: .11, ...fur }).add(cone(.04, .1, 5), '#f08a2c', { y: .29, z: .21, rx: 1.57 });
    else {
      const fat = id === 'pig' ? 1.15 : id === 'cat' ? .75 : 1;
      b.add(ball(.16), '#fff', { y: .2, sx: 1.35, sy: fat, sz: fat, ...fur });
      for (const x of [-.12, .12]) for (const z of [-.06, .06]) b.add(box(.05, .12, .05), id === 'sheep' ? INK : '#fff', { x, y: .06, z, mask: id === 'sheep' ? 0 : 1 });
      b.add(ball(.11), '#fff', { x: .18, y: .31, z: .06, mask: id === 'sheep' ? 0 : 1 });
      if (id === 'sheep') b.add(ball(.1), INK, { x: .19, y: .31, z: .08 });
      if (id === 'cat') { for (const z of [-.05, .06]) b.add(cone(.045, .1, 4), '#fff', { x: .17 + z, y: .43, z: .06, ...fur }); b.add(box(.035, .26, .035), '#fff', { x: -.22, y: .32, rz: .3, ...fur }); }
      if (species==='cat') {
        b.add(ball(.023,0),INK,{x:.222,y:.378,z:.135})
          .add(ball(.042,0),'#fff0d6',{x:.269,y:.316,z:.103})
          .add(ball(.022,0),'#ad5455',{x:.297,y:.343,z:.117});
      }
      if (id === 'pig') b.add(cyl(.05, .05, .05, 7), '#f285ad', { x: .2, y: .3, z: .18, rx: 1.57 });
    }
  }
  if (species==='hare'||species==='goat') {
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
export const goldenMesh = () => { const b = new Build(); for (let i = -2; i <= 2; i++) b.add(ball(.1 - Math.abs(i) * .018, 0), i % 2 ? '#f0b21f' : '#ffd94a', { x: i * .075, y: .12 + (Math.abs(i) === 2 ? -.03 : 0) }); return b.done().scale(1,1.42,1); };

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
      b.add(cone(.13, .26, 3), ['#a94e62', '#e6ad45'][i % 2], { x: Math.sin(angle) * .14, y: .85 + Math.cos(angle) * .14, rz: angle, sz: .22, mask: -1 });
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
const wood='#97704e', cream='#f1d8ab', brick='#b7604c', teal='#4e877e', moss='#697e61';
const navy='#46657d', gold='#e4a553', ink='#4c3b47', petal='#c97f98', goldLight='#ffcf79';
function post(b,x,z,height=1.45,colour=wood) {
  return b.add(cyl(.047,.062,height,6),colour,{x,y:height/2,z});
}
function awning(b, width, depth, y, z, first, second) {
  for(let i=0;i<6;i++) b.add(box(width/6,.08,depth),i%2?second:first,{x:width*(i+.5)/6-width/2,y,z,rx:.19});
}
// Workshop window. Negative masks identify sliding panels and the cuckoo
// for the shared outline, picking and colour vertex pass.
export function clockMesh(){
  const b=new Build();
  b.add(box(.94,.77,.18),wood,{z:-.11}).add(box(.8,.68,.06),ink,{z:-.006});
  b.add(box(1.09,.09,.42),cream,{y:-.39,z:.04});
  for(const side of [-1,1]){
    b.add(box(.63,.11,.4),brick,{x:side*.25,y:.47,rz:-side*.39});
    const mask=side<0?-2:-3, x=side*.195;
    b.add(box(.386,.64,.06),teal,{x,z:.17,mask});
    for(const y of [-.26,.26]) b.add(box(.37,.045,.04),cream,{x,y,z:.211,mask});
    b.add(box(.22,.22,.04),gold,{x:side*.078,z:.235,rz:.785,mask});
    b.add(ball(.04,0),cream,{x:side*.31,z:.226,mask});
  }
  const bird=(g,c,x,y,z,o={})=>b.add(g,c,{x,y,z,...o,mask:-4});
  bird(ball(.23,1),goldLight,0,-.084,.055,{sz:.31});
  bird(ball(.185,1),gold,0,.116,.062,{sz:.37});
  for(const x of [-1,1]){
    bird(ball(.036,0),ink,x*.076,.144,.126);
    bird(ball(.085,0),brick,x*.202,-.084,.065,{sy:1.4,sz:.55});
  }
  bird(cone(.06,.082,5),brick,0,.071,.125,{rx:1.57});
  return b.done();
}

function facade(b,width,height,depth,finish,roof,trim) {
  b.add(box(width,height,depth),finish,{y:height/2});
  gable(width*1.1,.72,depth*1.12,roof,b,height+.21);
  for(const side of [-1,1]) {
    b.add(box(.5,.55,.06),trim,{x:side*width*.29,y:height*.67,z:depth/2+.045});
    b.add(box(.4,.44,.06),goldLight,{x:side*width*.29,y:height*.67,z:depth/2+.053});
  }
  for(const sign of [-1,1]){
    const x=sign*width*.29,y=height*.67,z=depth/2+.10;
    b.add(box(.046,.47,.044),trim,{x,y,z}).add(box(.42,.046,.045),trim,{x,y,z});
    b.add(box(.62,.084,.095),cream,{x,y:y-.3,z});
    b.add(box(.107,height,.11),trim,{x:sign*(width/2-.049),y:height/2,z:depth/2});
    for(let i=0;i<3;i++) b.add(box(width*.16,.06,.124),cream,{x:sign*width*(.172+i*.142),y:height+.26-i*.107,z:depth*.54,rz:-sign*.26});
  }
  b.add(box(.7,.09,.13),wood,{y:.065,z:depth/2+.08});
  b.add(box(.41,.79,.08),wood,{y:.48,z:depth/2+.1});
  b.add(ball(.04,0),gold,{x:.13,y:.48,z:depth/2+.108});
  b.add(box(.54,.94,.09),trim,{y:.47,z:depth/2+.056});
}
function lantern(b,x,y,z,col) {
  return b.add(cyl(.13,.16,.27,7),col,{x,y,z}).add(cyl(.05,.09,.065,5),ink,{x,y:y+.163,z});
}
function bunch(b,x,y,z,colour) {
  return b.add(ball(.15,0),colour,{x,y,z,sx:1.18}).add(ball(.10,0),colour,{x:x+.08,y:y+.09,z:z-.04});
}
const REGIONAL = {
  lighthouse:b=>{
    b.add(cyl(1.06,1.25,.32,11),wood,{y:.16});
    for(let i=0;i<5;i++) b.add(cyl(.68-i*.067,.76-i*.067,.56,10),i%2?brick:cream,{y:.56+i*.53});
    b.add(cyl(.68,.70,.21,10),teal,{y:3.16}).add(cyl(.45,.45,.65,10),goldLight,{y:3.56});
    for(let i=0;i<8;i++)
      b.add(cyl(.036,.036,.66,5),ink,{x:Math.sin(i*Math.PI/4)*.46,z:Math.cos(i*Math.PI/4)*.46,y:3.56});
    b.add(box(.34,.44,.1),'#fff5b6',{y:3.58,z:.462,mask:-5});
    for(let i=0;i<3;i++){
      const y=1.22+.56*i,z=.69-.067*i;
      b.add(cyl(.155,.155,.096,10),gold,{y,z,rx:1.57}).add(cyl(.107,.107,.11,10),navy,{y,z:z+.02,rx:1.57});
    }
    b.add(cone(.69,.48,10),brick,{y:4}).add(ball(.095,0),gold,{y:4.22});
    b.add(box(.43,.73,.06),teal,{y:.51,z:.72});
  },
  fishingBoat:b=>{
    b.add(cyl(1,.7,.48,7),teal,{y:.31,sx:1.24,sz:.58}).add(cyl(.94,.88,.095,7),cream,{y:.54,sx:1.22,sz:.58});
    b.add(box(.66,.57,.7),brick,{x:-.43,y:.84}).add(box(.72,.115,.76),cream,{x:-.43,y:1.15});
    b.add(box(.28,.24,.04),navy,{x:-.42,y:.92,z:.365});
    b.add(cyl(.04,.05,.81,5),wood,{x:.46,y:.93}).add(cone(.20,.42,3),cream,{x:.6,y:1.04,sz:.26});
  },
  shellShop:b=>{
    facade(b,2.5,1.73,1.78,'#86a195',navy,teal);
    for(const x of [-.78,.78]){
      b.add(box(.76,.38,.33),wood,{x,y:.42,z:1.09});
      for(let i=-1;i<=1;i++) b.add(ball(.115,0),i===0?petal:cream,{x:x+i*.206,y:.67,z:1.15,sy:1.21});
      b.add(cyl(.23,.23,.084,10),brick,{x,y:1.91,z:1.02,rx:1.57});
      b.add(cyl(.142,.142,.09,10),cream,{x,y:1.91,z:1.035,rx:1.57});
    }
    awning(b,2.62,.79,1.49,1.15,cream,teal);
    for(const x of [-.93,-.62,.65,.93]) b.add(ball(.1,0),goldLight,{x,y:.70,z:1.02,sz:.55});
  },
  driftRock:b=>b.add(ball(.43,0),'#9b8580',{y:.27,sx:1.17,sy:.73}).add(ball(.26,0),'#a08e85',{x:.23,y:.2}),
  beacon:b=>{
    post(b,0,0,1.02);
    b.add(cyl(.24,.24,.12,7),teal,{y:.92}).add(cyl(.16,.16,.25,8),goldLight,{y:1.10}).add(cone(.25,.24,7),brick,{y:1.30});
  },
  hive:b=>{
    post(b,0,0,.46);
    for(let i=0;i<4;i++) b.add(cyl(.33-i*.042,.33-i*.035,.175,9),i%2?'#d4964b':gold,{y:.43+i*.155});
    b.add(ball(.09,0),ink,{y:.54,z:.27,sz:.35});
  },
  gull:b=>{
    b.add(ball(.20,0),cream,{y:.30,sx:1.23,sy:.72}).add(ball(.116,0),'#fff2d9',{x:.18,y:.46});
    b.add(cone(.055,.17,5),gold,{x:.32,y:.42,rz:-1.57});
    for(const z of [-.13,.13]) b.add(box(.33,.07,.13),navy,{y:.29,z});
    b.add(box(.12,.09,.08),gold,{x:.02,y:.12});
  },
  sandcastle:b=>{
    b.add(box(.81,.46,.55),'#d5ae6f',{y:.24});
    for(const [x,z] of [[-.34,-.21],[.34,-.21],[-.34,.21],[.34,.21]]) {
      b.add(cyl(.18,.21,.64,7),cream,{x,y:.32,z}).add(cyl(.23,.18,.10,7),'#cfaa73',{x,y:.66,z});
    }
    b.add(cyl(.19,.23,.42,7),'#e5bd7f',{y:.64}).add(cone(.23,.31,7),cream,{y:.94});
  },
  beachchair:b=>{
    b.add(box(.66,.08,.48),wood,{y:.30}).add(box(.76,.08,.61),navy,{y:.54,z:-.13,rx:-.98});
    for(const x of [-.30,.30]) b.add(box(.055,.63,.063),cream,{x,y:.31,rz:.15});
    for(const x of [-.2,0,.2]) b.add(box(.08,.083,.54),cream,{x,y:.54,z:-.13,rx:-.98});
  },
  buoy:b=>b.add(cyl(.28,.34,.28,8),brick,{y:.14}).add(cyl(.12,.26,.53,8),cream,{y:.48}).add(ball(.111,0),brick,{y:.79}),
  ropepost:b=>post(b,0,0,.69).add(cyl(.13,.13,.12,7),cream,{y:.5}),
  shell:b=>{
    b.add(ball(.19,0),cream,{y:.13,sy:.55,sz:.82});
    for(const x of [-.12,-.04,.04,.12]) b.add(cone(.044,.22,4),'#d69f89',{x,y:.185,rx:1.4});
  },
  adobe:b=>{
    for(const x of [-1.08,-.65,.65,1.08]) {
      b.add(box(.124,.16,.24),wood,{x,y:1.89,z:1.14});
      lantern(b,x,1.65,1.13,x<0?goldLight:brick);
    }
    facade(b,2.7,2.05,2.06,'#b97965','#804e57',ink);
    b.add(box(2.87,.22,.12),'#d18e68',{y:1.94,z:1.04}).add(box(.44,.32,.45),'#9b6053',{x:-.74,y:2.5,z:-.51});
    b.add(box(.5,.19,.22),'#96594d',{x:.62,y:.60,z:1.09}); lantern(b,.90,1.15,1.12,goldLight);
  },
  chilliStall:b=>{
    for(let i=-3;i<=3;i++){
      const x=i*.303;
      b.add(cone(.146,.239,3),i%2?goldLight:teal,{x,y:1.33,z:.61,rz:Math.PI,sz:.25});
      b.add(box(.287,.22,.09),i%2?brick:gold,{x,y:.39,z:.414});
      b.add(cone(.074,.305,5),i%2?'#ce4537':moss,{x,y:.878,z:.39,rz:2.6});
    }
    b.add(box(2.31,.086,.95),cream,{y:.61});
    b.add(box(2.13,.61,.79),'#875354',{y:.30});
    for(const x of [-1.01,1.01]) post(b,x,-.27,1.59,ink);
    awning(b,2.27,1.10,1.57,.05,brick,cream);
    for(const x of [-.8,-.38,.05,.49,.9]) bunch(b,x,.7,.24,brick);
    lantern(b,-.87,1.2,.30,goldLight); lantern(b,.87,1.2,.30,goldLight);
  },
  ridgeRock:b=>b.add(ball(.70,0),'#a66558',{y:.45,sx:1.32,sy:.86,sz:1.02})
    .add(ball(.46,0),'#be7c69',{x:.45,y:.37,z:.22}).add(ball(.30,0),'#8f5962',{x:-.58,y:.25,z:.17}),
  lanternArch:b=>{
    for(const x of [-1.13,1.13]) post(b,x,0,2.12,ink);
    b.add(box(2.34,.075,.07),wood,{y:2.08});
    for(const x of [-.88,-.42,.04,.5,.92]) lantern(b,x,1.91-Math.abs(.1-x)*.16,.032,Math.abs(x)<.5?goldLight:'#ec9870');
  },
  lanternStand:b=>{
    post(b,0,0,1.6,ink);b.add(box(.51,.067,.07),wood,{x:.14,y:1.57});lantern(b,.26,1.4,.04,goldLight);
  },
  pepperPot:b=>{
    b.add(cyl(.25,.18,.38,8),'#b77861',{y:.19});
    for(let i=0;i<6;i++) {
      const x=Math.sin(i*2.4)*.18,z=Math.cos(i*2.4)*.18,y=.48+(i%3)*.14;
      b.add(cone(.10,.27,5),moss,{x,y,z,rz:.5}).add(cone(.055,.19,5),brick,{x:x+.05,y:y-.04,z:z+.08,rz:-.65});
    }
  },
  popcornCart:b=>{
    b.add(box(1.11,.63,.58),brick,{y:.48}).add(box(1.21,.07,.65),cream,{y:.81});
    for(const x of [-.35,.35]) {
      b.add(cyl(.17,.17,.07,9),navy,{x,y:.17,z:.30,rx:1.57});
      bunch(b,x,.93,.02,'#ffe69d');bunch(b,x+.13,1.04,-.03,cream);
    }
  },
  cookpot:b=>{
    b.add(cyl(.34,.25,.50,9),ink,{y:.32}).add(cyl(.31,.31,.06,9),brick,{y:.59});
    for(const x of [-.37,.37]) b.add(box(.17,.07,.16),ink,{x,y:.5});
    b.add(cone(.07,.27,6),cream,{y:.75,rz:.5});
  },
  drum:b=>b.add(cyl(.31,.28,.40,8),brick,{y:.27}).add(cyl(.337,.33,.055,8),cream,{y:.49})
    .add(box(.323,.03,.035),gold,{y:.55,z:.09,rz:.2}),
  townhouse:b=>{
    for(const side of [-1,1]){
      for(let i=-1;i<=1;i++) b.add(ball(.094,0),i?petal:goldLight,{x:side*.68+i*.158,y:1.3,z:1.07});
      b.add(box(.64,.154,.16),teal,{x:side*.68,y:1.19,z:1.085});
      b.add(box(.6,.092,.19),cream,{x:side*.68,y:1.89,z:1.06,rx:.25});
    }
    facade(b,2.35,2.26,2.04,'#ca9c9e','#76657f',navy);
    b.add(box(.49,.17,.11),cream,{y:2.533,z:1.101});
    b.add(box(.22,.22,.122),teal,{y:2.52,z:1.106,rz:.785});
    b.add(box(2.45,.16,.13),'#e7bc88',{y:.84,z:1.06}).add(box(.34,.67,.39),brick,{x:.62,y:2.72,z:-.5});
    for(const x of [-.59,.59]) b.add(box(.48,.15,.17),wood,{x,y:1.18,z:1.065});
  },
  cornerShop:b=>{
    facade(b,3.05,1.97,2.1,'#d4aa8b','#996689',teal);
    awning(b,3.23,1.01,1.37,1.22,cream,'#cb8d69');
    b.add(box(.89,.39,.04),brick,{x:-.8,y:.73,z:1.085}).add(box(.65,.28,.055),goldLight,{x:-.8,y:.74,z:1.094});
  },
  paradeFloat:b=>{
    for(let i=-5;i<=5;i++){
      b.add(ball(.113,0),i%2?gold:cream,{x:i*.24,y:.604,z:.73,sz:.55});
      b.add(ball(.08,0),i%2?brick:cream,{x:.553*Math.sin(i*.54),y:1.22,z:.553*Math.cos(i*.54)});
    }
    b.add(box(2.78,.48,1.42),'#ae6f95',{y:.53}).add(box(2.66,.10,1.46),gold,{y:.79});
    for(const x of [-.93,.93]) for(const z of [-.65,.65]) b.add(cyl(.26,.26,.10,10),navy,{x,y:.29,z,rx:1.57});
    b.add(cyl(.57,.65,.56,10),petal,{y:1.03}).add(cyl(.42,.53,.36,8),cream,{y:1.48});
    b.add(ball(.17,0),brick,{y:1.84});
    for(const x of [-1.09,1.09]) b.add(cone(.21,.40,5),gold,{x,y:1.73,rz:.46});
  },
  gazebo:b=>{
    b.add(cyl(1.25,1.28,.27,9),wood,{y:.135});
    for(let i=0;i<8;i++) post(b,Math.sin(i*Math.PI/4)*1.04,Math.cos(i*Math.PI/4)*1.04,1.88,teal);
    b.add(cone(1.28,.71,9),'#8c6383',{y:2.19}).add(ball(.14,0),gold,{y:2.61});
    b.add(cyl(.42,.45,.30,7),navy,{y:.46});
  },
  mailbox:b=>{
    post(b,0,0,.73,ink);b.add(box(.45,.31,.36),brick,{y:.85}).add(box(.33,.07,.039),cream,{y:.90,z:.192});
  },
  wheelie:b=>b.add(box(.49,.64,.51),teal,{y:.39}).add(box(.59,.085,.56),navy,{y:.74})
    .add(cyl(.12,.12,.53,7),ink,{y:.13,z:-.21,rz:1.57}),
  bike:b=>{
    for(const x of [-.46,.46]) {
      b.add(new THREE.TorusGeometry(.225,.038,5,10),ink,{x,y:.255});
      b.add(box(.045,.42,.043),cream,{x,y:.25,rz:.8});
    }
    b.add(box(.91,.054,.06),brick,{y:.42,rz:.11}).add(box(.05,.49,.05),teal,{x:.22,y:.52,rz:-.46});
    b.add(box(.22,.051,.10),navy,{x:-.21,y:.64}).add(box(.29,.22,.30),wood,{x:.49,y:.61});
  },
  pennants:b=>{
    for(const x of [-1.05,1.05]) post(b,x,0,1.89);
    b.add(box(2,.039,.046),wood,{y:1.76});
    for(let i=0;i<7;i++) b.add(cone(.11,.22,3),[petal,teal,gold,cream][i%4],
      {x:i*.29-.87,y:1.66-(3-Math.abs(3-i))*.029,rz:Math.PI,sz:.18});
  },
  paradeCake:b=>b.add(cyl(.39,.44,.41,10),petal,{y:.26}).add(cyl(.31,.4,.31,9),cream,{y:.63})
    .add(cyl(.13,.24,.15,8),goldLight,{y:.84}).add(ball(.11,0),brick,{y:1.01}),
  feteGame:b=>{
    b.add(box(1.09,.13,.77),brick,{y:.24}).add(box(.97,.53,.15),teal,{y:.72,z:-.31});
    for(const x of [-.36,.36]) post(b,x,.22,.50);
    for(const x of [-.29,0,.29]) b.add(cyl(.13,.12,.042,9),goldLight,{x,y:.79,z:-.21,rx:1.57});
  },
  puppyCart:b=>{
    b.add(box(.77,.16,.62),wood,{y:.19}).add(ball(.19,0),cream,{y:.36,sx:1.24}).add(ball(.127,0),'#c9986c',{x:.2,y:.50});
    for(const z of [-.085,.085]) b.add(box(.07,.16,.08),teal,{x:.23,y:.46,z,rz:.3});
  },
};

export const propMesh = type => { const b = new Build(); (PROP[type] ?? REGIONAL[type])(b); return b.done(); };
export const groundMesh = (w, d, color) => new Build().add(plane(w, d), color, { rx: -Math.PI / 2 }).done();

export function groundDecor(place) {
  const model=new Build();
  for(const [i,[x,z,scale]] of place.paving.entries()) {
    for(const side of [-1,1]) {
      const long = i < 64;
      model.add(box((long?.65:.63)*scale,.013,(long?.64:.67)*scale),
        (place.colour?.paving ?? ['#e0c7a0','#e5cda7','#d9bf97','#ddc39e'])[i%4],
        {x:x+(long?0:side*.34),y:.013,z:z+(long?side*.34:0),ry:(i%5-2)*.025});
    }
  }
  for(const [i,[x,z,scale]] of place.meadow.entries()) {
    model.add(ball(.13,0),place.colour?.meadow ?? (i%3?'#9ba66b':'#99a06b'),{x,y:.022,z,sy:.12,sx:scale*1.7,sz:scale});
  }
  return model.done();
}

// Village Green review scene. Keep the shipped pond mesh and bank intact.
export function pondParts() {
  const pool = new Build()
    .add(cyl(.49,.43,.56,12),'#bb7741',{y:.28,sz:.84})
    .add(cyl(.495,.49,.055,12),'#724732',{y:.47,sz:.84})
    .add(cyl(.53,.51,.105,12),'#8b5330',{y:.592,sz:.84})
    .add(cyl(.47,.47,.025,12),'#479db8',{y:.65,sz:.84});
  const duck = new Build()
    .add(ball(.15),'#ffda58',{sx:1.34,sy:.84})
    .add(ball(.115),'#ffe478',{x:.12,y:.125})
    .add(ball(.085,0),'#ed822f',{x:.235,y:.105,sy:.43})
    .add(ball(.083,0),'#fff0a9',{x:-.035,z:.096,sx:1.24,sy:.76})
    .add(ball(.026,0),INK,{x:.168,y:.168,z:.092});
  const ripple = new Build().add(new THREE.TorusGeometry(.31,.014,4,24),'#d2fbff',{rx:Math.PI/2,sz:.76});
  const spoon = new Build()
    .add(ball(.142),'#ecfcff',{y:.21,sy:1.17,sz:.46})
    .add(ball(.104),'#76bdd8',{y:.212,z:.035,sy:1.21,sz:.4})
    .add(box(.077,.37,.068),'#f8fcff',{y:-.075})
    .add(ball(.065,0),'#ea5351',{y:-.246,sy:1.38});
  const glint = new Build();
  for (let i=0;i<4;i++) {
    const a = i*Math.PI/2;
    glint.add(cone(.035,.12,4),'#fff6ac',{x:-Math.sin(a)*.06,y:Math.cos(a)*.06,rz:a});
  }
  return {pool:pool.done(), duck:duck.done(), ripple:ripple.done(), spoon:spoon.done(), glint:glint.done()};
}

// The Jetty review uses the same ink and colour shader as the scenery.
export function jettyParts() {
  function bird() {
    const b = new Build()
      .add(ball(.19),'#fff5da',{y:.28,sx:1.26,sy:.77})
      .add(ball(.132),'#fff9ea',{x:.155,y:.45})
      .add(cone(.063,.185,5),'#ffab31',{x:.339,y:.424,rz:-1.57})
      .add(ball(.027,0),INK,{x:.207,y:.49,z:.109})
      .add(ball(.027,0),INK,{x:.207,y:.49,z:-.109});
    for(const z of [-.145,.145]) {
      b.add(ball(.115,0),'#55718a',{x:-.082,y:.29,z,sx:1.58,sy:.6,sz:.58});
      b.add(box(.116,.062,.065),'#e39a37',{x:.028,y:.114,z:z*.42});
    }
    return b.done();
  }
  const bucket = new Build()
    .add(cyl(.244,.18,.35,10),'#bb4548',{y:.19})
    .add(cyl(.232,.214,.07,10),'#fff2c6',{y:.21})
    .add(cyl(.26,.26,.06,10),'#ef6750',{y:.378})
    .add(cyl(.213,.213,.014,10),'#742e39',{y:.412});
  const chip = new Build()
    .add(box(.115,.4,.115),'#f89e24',{rz:-.32})
    .add(box(.072,.345,.055),'#ffe073',{rz:-.32,z:.044});
  return {gull:bird(),friend:bird(),bucket:bucket.done(),chip:chip.done()};
}

// Review models use the same merged geometry and material as the GLB bank.
function fairStall(b,goods='pies') {
  const fabricColour={pies:'#ac3430',fruit:'#23786e',honey:'#4569a0'}[goods];
  b.add(box(2,.53,.78),'#9b5939',{y:.27})
    .add(box(2.06,.075,.88),'#e3a75e',{y:.54})
    .add(box(1.94,.11,.038),'#734433',{y:.425,z:.4});
  for (const x of [-.94,.94]) b.add(cyl(.045,.054,1.4,6),'#75442c',{x,y:.7,z:-.35});
  for (let i=-3;i<=3;i++) {
    const x=i*.3, fabric=i%2 ? fabricColour : '#ffedc3';
    b.add(box(.3,.065,.925),fabric,{x,y:1.392,z:-.17,rx:.36})
      .add(cyl(.15,.15,.056,10),fabric,{x,y:1.223,z:.264,rx:Math.PI/2})
      .add(box(.3,.055,.065),i%2?fabricColour:'#d1ae7a',{x,y:1.235,z:.295});
  }
  for (const x of [-.48,.48]) {
    b.add(box(.83,.07,.5),'#693f32',{x,y:.61,z:.135})
      .add(box(.83,.08,.045),'#e8bf77',{x,y:.664,z:.38});
  }
  for (let i=-3;i<=3;i++){
    b.add(box(.255,.23,.024),i%2?'#b16c3e':'#c58246',{x:i*.275,y:.197,z:.4});
    b.add(cone(.105,.145,3),i%2?'#ffce5d':fabricColour,{x:i*.274,y:.39,z:.464,rz:Math.PI,sz:.15});
  }
  if(goods==='fruit'){
    for(const side of [-1,1]) for(let i=-1;i<=1;i++){
      const x=.48*side+i*.242;
      for(const z of [.045,.235]){
        b.add(ball(.128,0),side<0?'#d83328':'#96b336',{x,y:.743,z})
          .add(ball(.053,0),'#477133',{x:x+.04,y:.85,z,sx:1.28,sy:.42});
      }
    }
    return;
  }
  if(goods==='honey'){
    for(const side of [-1,1]) for(let i=-1;i<=1;i++){
      const x=.48*side+i*.25;
      b.add(cyl(.104,.11,.245,7),side<0?'#d88a20':'#922b45',{x,y:.756,z:.13})
        .add(cyl(.112,.118,.058,7),'#ffdf82',{x,y:.899,z:.13})
        .add(box(.13,.105,.018),'#fff2c5',{x,y:.758,z:.234});
    }
    return;
  }
  for (const x of [-.74,-.49,-.24]) {
    b.add(ball(.122,0),'#df8b37',{x,y:.7,z:.13,sz:1.65,sy:.86});
    for (const z of [.065,.185]) b.add(box(.129,.018,.033),'#ffe0a1',{x,y:.8,z,ry:.28});
  }
  for (const x of [.285,.675]) {
    b.add(cyl(.18,.133,.083,9),'#e1a548',{x,y:.693,z:.125})
      .add(cyl(.14,.14,.025,9),'#a03438',{x,y:.74,z:.125});
    for(const sign of [-1,1]) b.add(box(.26,.028,.03),'#ffe09b',{x,y:.76,z:.125,ry:sign*.7});
  }
}

// Trim is separate from the GLB silhouettes. No changes to the placement map.
export function fairTrim(type){
  const b=new Build();
  if(type==='cottage'){
    for(const side of [-1,1]){
      b.add(box(.10,1.48,.09),'#9b5034',{x:side*1.29,y:.74,z:1.02});
      for(const k of [-1,1]) b.add(box(.115,.57,.06),'#28615c',{x:.85*side+.33*k,y:.84,z:1.06});
      for(let i=-2;i<=2;i++){
        b.add(ball(.076,0),i%2?'#bd2843':'#ffe070',{x:side*.85+i*.114,y:.66,z:1.16});
      }
    }
    b.add(box(2.66,.095,.08),'#884737',{y:1.29,z:1.05})
      .add(box(.72,.08,.31),'#9e8667',{y:.04,z:1.13})
      .add(ball(.042,0),'#ffbf48',{x:.155,y:.43,z:1.112});
    for(let i=-3;i<=3;i++) b.add(box(.107,.055,.366),i%2?'#c33e31':'#ffe9ba',
      {x:i*.107,y:1.066,z:1.17,rx:.38});
  } else if(type==='table'){
    for(let i=-6;i<=6;i++) b.add(box(.051,.009,.655),'#db7760',{x:i*.115,y:.482});
    for(let i=-2;i<=2;i++) b.add(box(1.5,.01,.052),'#e59b7d',{y:.484,z:i*.126});
    for(const x of [-.45,0,.45]){
      b.add(cyl(.185,.156,.027,10),'#ffdd99',{x,y:.5})
        .add(cyl(.125,.13,.022,10),'#ae382c',{x,y:.57});
      for(const a of [-.75,.75]) b.add(box(.24,.026,.031),'#ffce73',{x,y:.59,ry:a});
    }
  } else if(type==='tree'){
    for(const side of [-1,1]) b.add(ball(.266,0),side<0?'#709330':'#95ae39',{x:side*.34,y:1.36,z:.215});
    for(let i=0;i<4;i++) b.add(ball(.077,0),i%2?'#e53a24':'#ffb52c',
      {x:(i-1.5)*.245,y:1.35+.135*(i%2),z:i===0||i===3?.45:.52});
  } else if(type==='tent'){
    // Alternate actual fabric panels following the original octagonal roof.
    for(let i=0;i<8;i+=2){
      b.add(new THREE.CylinderGeometry(0,2.108,1.105,1,1,true,i*Math.PI/4,Math.PI/4),
        '#c53e32',{y:1.725,sz:.72});
    }
    b.add(ball(.115,0),'#ffc54e',{y:2.29});
    for(let i=-4;i<=4;i++){
      const x=i*.344;
      b.add(cone(.17,.245,4),i%2?'#ffd24e':'#27756c',{x,y:1.056,z:1.29-.32*x*x,sz:.14,rz:Math.PI});
    }
  }
  return b.done();
}

function fairStage(b) {
  // Stage bunting and a parquet sunburst stay below the performers' feet.
  for (let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    b.add(box(.09,.006,.29),i%2?'#fff1b0':'#a95332',
      {x:.58*Math.sin(a),y:.344,z:.58*Math.cos(a),ry:a});
    b.add(cone(.12,.19,4),['#287476','#e45439','#f4c03e'][i%3],
      {x:1.56*Math.sin(a),y:.18,z:1.25*Math.cos(a),rz:Math.PI,ry:a});
  }
  b.add(cyl(.335,.335,.01,12),'#ab5731',{y:.344})
    .add(cyl(.27,.27,.012,12),'#ffda63',{y:.347});
  b.add(cyl(1.57,1.6,.29,12),'#8a4930',{y:.145,sz:.8})
    .add(cyl(1.595,1.58,.055,12),'#e6a754',{y:.29,sz:.8})
    .add(cyl(1.49,1.49,.022,12),'#edbe80',{y:.325,sz:.8});
  for (let i=-4;i<=4;i++) {
    const z=i*.24;
    b.add(box(2.76*Math.sqrt(1-(z/1.16)**2),.004,.014),'#c78e55',{y:.338,z});
  }
  for(let i=-2;i<=2;i++) {
    const a=i*Math.PI/6;
    b.add(ball(.09,0),'#f7c555',{x:1.57*Math.sin(a),y:.156,z:1.25*Math.cos(a),sy:.75});
  }
}

function marshal(b,lead=true) {
  b.add(cyl(.174,.188,.135,6),'#244e70',{y:.68})
    .add(box(.32,.04,.155),'#faa641',{y:.629,z:.112})
    .add(cyl(.178,.18,.045,6),'#ef5142',{y:.717})
    .add(box(.3,.085,.04),'#faad3b',{y:.318,z:.153,rz:-.65})
    .add(box(.105,.12,.056),'#244e70',{x:-.074,y:.335,z:.153})
    .add(box(.052,.052,.018),'#ffe29e',{x:-.072,y:.34,z:.19,rz:.78});
  if (!lead) return;
  b.add(cone(.082,.23,5),'#ffe29e',{x:-.102,y:.826,rz:.35})
    .add(cyl(.022,.023,.405,6),'#ffedc6',{x:.31,y:.46,rz:-.29})
    .add(ball(.061,0),'#ee5244',{x:.367,y:.657});
}

function mailBundle(b) {
  for (let i=0;i<3;i++) b.add(box(.424,.068,.306),['#b86946','#ffe9bb','#fff6de'][i],{y:.038+i*.071,ry:(i-2)*.059});
  b.add(box(.049,.23,.32),'#326687',{y:.115})
    .add(box(.433,.23,.042),'#326687',{y:.115})
    .add(cyl(.06,.06,.033,9),'#bf4136',{y:.244})
    .add(box(.078,.012,.066),'#df9556',{x:.132,y:.218,z:-.086});
}
function tallGift(b) {
  b.add(box(.324,.39,.301),'#218383',{y:.196})
    .add(box(.35,.073,.327),'#42b2a1',{y:.396})
    .add(box(.069,.44,.338),'#ffca59',{y:.22})
    .add(box(.36,.44,.068),'#ffca59',{y:.22});
  for(const s of [-1,1]) b.add(new THREE.TorusGeometry(.064,.019,5,10),'#ffbe42',
    {x:s*.07,y:.488,rz:s*.48,sx:1.32,sy:.71});
}

const reviewModels = {fairStall,fruit:b=>fairStall(b,'fruit'),honey:b=>fairStall(b,'honey'),fairStage,marshal,crew:b=>marshal(b,false),mailBundle,tallGift,
  musician:b=>b.add(ball(.112),'#ae482b',{x:.104,y:.295,z:.169,sy:1.16,sz:.53})
    .add(ball(.077),'#e49a3c',{x:-.019,y:.364,z:.171,sz:.57})
    .add(box(.263,.053,.059),'#663a28',{x:-.142,y:.421,z:.17,rz:-.47})
    .add(ball(.046,0),'#4b322e',{x:.063,y:.33,z:.23,sz:.27}),
};
export function reviewMesh(name) {
  const b=new Build();
  reviewModels[name](b);
  return b.done();
}

// The moving parts have their own vertex masks. One batch per landmark,
// including its small coral pennant. Coordinates are relative to the prop.
export function errandMesh(name){
  const b=new Build(), red='#ef5848', yellow='#ffd067', white='#fff1cf', blue='#347f98';
  function flag(x,y,z){
    b.add(cyl(.018,.022,.57,5),wood,{x,y:y+.25,z});
    b.add(box(.32,.2,.046),red,{x:x+.15,y:y+.42,z,mask:-6});
    b.add(box(.104,.104,.054),white,{x:x+.15,y:y+.42,z,rz:.785});
  }
  function parcel(x,y,z,col){
    b.add(box(.47,.36,.37),col,{x,y,z});
    b.add(box(.081,.375,.385),yellow,{x,y,z}).add(box(.485,.064,.385),yellow,{x,y,z});
    for(const s of [-1,1]) b.add(ball(.085,0),yellow,{x:x+s*.067,y:y+.23,z,sy:.66});
  }
  function worker(x,y,z,c,chef=false){
    b.add(cyl(.146,.225,.43,8),c,{x,y:y+.22,z});
    b.add(ball(.213), '#bd784f',{x,y:y+.592,z});
    for(const s of [-1,1]){
      b.add(ball(.03,0),INK,{x:x+s*.075,y:y+.6,z:z+.194});
      b.add(ball(.047,0), '#f49b79',{x:x+s*.139,y:y+.535,z:z+.147});
    }
    b.add(cyl(.17,.217,.11,8),chef?white:navy,{x,y:y+.766,z});
    if(chef) for(const s of [-1,0,1]) b.add(ball(.123,0),white,{x:x+s*.12,y:y+.865,z});
    else b.add(box(.34,.05,.2),navy,{x,y:y+.721,z:z+.138});
    b.add(box(.37,.05,.35),red,{x,y:y+.397,z});
  }
  switch(name){
    case 'pump':
      flag(-.47,1.34,-.22);
      b.add(cyl(.057,.059,.32,7),teal,{x:-.27,y:.888,z:.13,rx:1.57});
      for(let i=0;i<3;i++) b.add(ball(.052,0),'#74e2ff',{x:-.27,y:.872,z:.29,mask:-15-i});
      b.add(cyl(.08,.11,.85,7),wood,{y:1.44});
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2;
        for(const [r,w,h,c] of [[.34,.056,.68,wood],[.46,.218,.43,white],[.583,.224,.091,red]]){
          b.add(box(w,h,.064),c,{x:-r*Math.sin(a),y:1.67+r*Math.cos(a),z:c===wood?.42:.48,rz:a,mask:-7});
        }
      }
      b.add(cyl(.12,.13,.58,8),yellow,{y:1.67,z:.295,rx:Math.PI/2});
      break;
    case 'vine':
      flag(.21,.18,0);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        b.add(ball(.206,0),'#f18a27',{x:.174*Math.sin(a),z:.174*Math.cos(a),y:.268,sy:1.3});
      }
      for(const s of [-1,1]) b.add(ball(.133,0),moss,{x:s*.125,y:.544,sy:.48,rz:s*.46});
      break;
    case 'prize':
      flag(-.63,.5,0);
      for(const s of [-1,1]) b.add(box(.13,.38,.04),blue,{x:.53+s*.083,y:.68,z:.263,rz:s*.29});
      b.add(cyl(.19,.19,.08,10),blue,{x:.53,y:.89,z:.29,rx:1.57});
      b.add(cyl(.126,.126,.09,10),yellow,{x:.53,y:.89,z:.3,rx:1.57,mask:-8});
      break;
    case 'cargo': flag(-.45,1.55,.76);parcel(0,.22,1.031,red);break;
    case 'signal':
      b.add(cyl(.775,.775,.09,12),yellow,{y:2.86});
      flag(.58,2.88,0);
      for(const s of [-1,1]) b.add(ball(.147,0),yellow,{x:s*.52,y:3.56,z:.2,mask:-8});
      break;
    case 'skipper':
      worker(0,.51,-.36,blue);
      flag(.17,.65,.12);parcel(-.079,1.135,.35,red);
      for(const s of [-1,1]) b.add(ball(.166,0),white,{x:s*.514,y:.063,z:.1,sz:2.87,sy:.19});
      break;
    case 'spice':
      flag(-.86,1.6,0);
      b.add(ball(.235),red,{y:1.87,sy:1.32,rz:.5});
      b.add(cone(.147,.39,6),red,{x:.2,y:1.718,rz:-2.2});
      b.add(cyl(.037,.05,.22,6),moss,{x:-.12,y:2.17,rz:.58});
      break;
    case 'chef':
      worker(0,.3,-.41,white,true); flag(.42,.32,-.34);
      b.add(cyl(.2,.195,.068,9),red,{y:.498});
      for(let i=0;i<3;i++) b.add(ball(.047,0),white,{x:-.16+i*.16,y:.53,z:.112,mask:-12-i});
      b.add(cyl(.028,.037,.56,7),wood,{y:.734,z:.034,mask:-9});
      for(const s of [-1,1]){
        b.add(ball(.088,0),'#bd784f',{x:s*.061,y:.844,z:.017,mask:-9});
        b.add(box(.117,.122,.346),white,{x:s*.14,y:.8,z:-.18,mask:-9});
      }
      break;
    case 'gong':
      flag(-.51,.39,0);
      for(const x of [-.36,.36]) b.add(box(.05,.8,.068),wood,{x,y:.65});
      b.add(box(.91,.067,.095),brick,{y:1.04});
      b.add(cyl(.29,.29,.085,12),gold,{y:.728,rx:1.57,mask:-10});
      b.add(ball(.104,0),yellow,{y:.72,z:.064,mask:-10}); break;
    case 'letter':
      flag(-.67,2.02,1.12);
      b.add(box(.84,.5,.09),white,{y:2.15,z:1.32});
      for(const s of [-1,1]) b.add(box(.45,.035,.04),wood,{x:s*.193,y:2.228,z:1.378,rz:s*.53});
      b.add(ball(.087,0),red,{y:2.111,z:1.39});break;
    case 'post':
      flag(-.42,.32,0);parcel(.41,.69,.02,blue);break;
    case 'party':
      flag(-1.06,.86,0);
      for(const s of [-1,1]){
        b.add(cyl(.019,.02,1.08,4),white,{x:s*.87,y:1.342});
        b.add(ball(.26),s<0?blue:red,{x:s*.87,y:1.98,sy:1.15,mask:-11});
      }
      for(const x of [-.27,0,.27]){
        b.add(cyl(.043,.043,.295,6),teal,{x,y:1.786,z:.19});
        b.add(ball(.066,0),yellow,{x,y:1.99,z:.19,sy:1.57,mask:-8});
      }
      break;
    default: throw Error('Missing model '+name);
  }
  return b.done();
}

// Small workshops in the two outer Grand Tour neighbourhoods. Local to
// each host prop, so the renderer can drop an entire display off camera.
export const tourDisplays={
  'bakery-hills':['apples','table'],
  'honey-harbour':['fishingBoat','hive'],
  'chilli-ridge':['pepperPot','table'],
  snackville:['bike','paradeFloat'],
};
export function tourDisplay(type){
  const b=new Build();
  function sprig(x,y,z){
    for(const side of [-1,1]) b.add(ball(.091,0),moss,{x:x+side*.068,y,z,sy:.43,rz:side*.54});
  }
  if(type==='apples'){
    b.add(cyl(.39,.32,.25,9),wood,{y:.157});
    for(const y of [.084,.26]) b.add(cyl(.397,.397,.039,9),ink,{y});
    for(let i=0;i<7;i++){
      const x=.24*Math.sin(i*.898),z=.24*Math.cos(i*.898);
      b.add(ball(.122,0),i%3?'#ca4937':'#9cba49',{x,y:.345,z});
      if(i%2) sprig(x,.46,z);
    }
  }else if(type==='table'){
    b.add(box(1.46,.26,.038),teal,{y:.339,z:.327});
    for(let i=-2;i<=2;i++) b.add(cone(.14,.21,3),i%2?cream:goldLight,{x:i*.28,y:.36,z:.361,rz:3.14,sz:.21});
    for(const x of [-.51,.51]){
      b.add(cyl(.134,.105,.19,8),cream,{x,y:.685});
      b.add(cyl(.115,.115,.021,8),brick,{x,y:.782});
      sprig(x,.813,0);
    }
  }else if(type==='fishingBoat'){
    b.add(cyl(.023,.033,1.23,5),wood,{x:.16,y:1.12});
    b.add(box(.36,.2,.042),brick,{x:.33,y:1.6});
    for(const side of [-1,1]){
      b.add(new THREE.TorusGeometry(.156,.048,5,10),cream,{x:-.39,y:.571,z:side*.56});
      for(const x of [-.55,-.23]) b.add(box(.09,.084,.113),brick,{x,y:.571,z:side*.56});
    }
    for(let i=-1;i<=1;i++) b.add(box(.19,.146,.32),gold,{x:.62+i*.192,y:.636,z:.06});
  }else if(type==='hive'){
    for(const x of [-.305,.305]){
      b.add(cyl(.017,.028,.52,5),moss,{x,y:.27,z:.238});
      for(let i=0;i<6;i++) b.add(ball(.072,0),goldLight,{x:x+.115*Math.sin(i*1.047),y:.525+.115*Math.cos(i*1.047),z:.238});
      b.add(ball(.079,0),wood,{x,y:.525,z:.28});
    }
  }else if(type==='pepperPot'){
    for(const x of [-.184,.166]){
      b.add(cone(.075,.314,6),brick,{x,y:.73,z:.209,rz:2.91});
      sprig(x,.871,.205);
    }
  }else if(type==='bike'){
    for(let i=-1;i<=1;i++){
      b.add(box(.225,.169,.03),i?cream:goldLight,{x:.5,y:.783,z:i*.074,rz:i*.19});
      b.add(ball(.037,0),brick,{x:.5,y:.788,z:i*.074+.02});
    }
    b.add(box(.35,.21,.301),navy,{x:-.44,y:.615});
  }else if(type==='paradeFloat'){
    for(const side of [-1,1]){
      const x=side*.836;
      b.add(cyl(.018,.022,1.17,5),cream,{x,y:1.35});
      for(let i=-1;i<=1;i++) b.add(ball(.176),[teal,goldLight,brick][i+1],{x:x+i*.164,y:1.93-.2*Math.abs(i),sy:1.23,z:i*.062,mask:-11});
    }
  }else throw Error('Unknown tour display '+type);
  return b.done();
}

// Original orchard miniatures. Keep the normal colour-mask and pick shader.
export function picnicMesh(id){
  const b=new Build(), dark='#4d2827', honey='#eba23c', cream='#fff5cf', green='#307363';
  const dot=(x,y,z,r,c,s={})=>b.add(ball(r),c,{x,y,z,...s});
  const rect=(x,y,z,w,h,d,c,s={})=>b.add(box(w,h,d),c,{x,y,z,...s});
  const sides=[-1,1];
  if(id==='biscuit'){
    rect(0,.11,0,.49,.15,.19,honey);
    for(const s of sides){
      for(const t of sides)dot(s*.23,.11,t*.09,.124,honey);
      rect(s*.08,.193,0,.042,.02,.195,cream);
    }
  }else if(id==='bunny'){
    dot(0,.17,0,.165,'#df9ba5');
    dot(0,.375,0,.193,'#ffccd0');
    for(const s of sides){
      dot(s*.107,.59,0,.079,'#fcbbc1',{sy:2.2,rz:-s*.32});
      dot(s*.068,.399,.175,.024,dark);
      dot(s*.125,.07,.09,.07,'#ffccd0');
    }
    dot(0,.344,.19,.032,'#c24861');
    for(let i=0;i<3;i++)rect(0,.18,.158,.03,.136,.018,cream,{rz:i*Math.PI/3});
  }else if(id==='camera'){
    rect(0,.2,0,.52,.34,.22,green);
    rect(-.1,.39,0,.16,.075,.14,honey);
    for(const [z,r,c] of [[.14,.14,cream],[.17,.103,dark],[.2,.062,'#80c5c7']])
      b.add(cyl(r,r,.05,16),c,{z,y:.2,rx:Math.PI/2});
    dot(.19,.305,.115,.033,cream);
  }else if(id==='tripod'){
    for(let i=-1;i<=1;i++){
      rect(i*.12,.35,0,.057,.76,.055,dark,{rz:i*.34});
      rect(i*.18,.18,0,.065,.11,.063,honey,{rz:i*.34});
    }
    rect(0,.74,0,.33,.12,.23,green);
  }else{
    const bea=id==='bea';
    for(const s of sides){
      dot(s*.09,.1,0,.084,dark,{sy:1.5});
      dot(s*.2,.32,.02,.067,'#ad6845',{sy:1.7});
    }
    b.add(cyl(.13,.21,.32),bea?green:'#b84257',{y:.31});
    dot(0,.6,0,.206,'#b87349');
    dot(0,.696,-.045,.215,dark);
    for(const s of sides)dot(s*.067,.619,.19,.022,dark);
    if(bea){
      b.add(cyl(.33,.32,.05,18),honey,{y:.773});
      b.add(cyl(.16,.22,.15,18),'#fad476',{y:.86});
      rect(-.2,.27,.173,.24,.18,.19,'#c46739');
      for(const s of sides)rect(-.2+s*.06,.32,.27,.055,.059,.01,cream);
    }
    const x=bea?.126:.291,y=bea?.849:.54;
    if(!bea)rect(x,.35,.17,.032,.42,.032,green);
    for(let i=0;i<8;i++)dot(x+Math.cos(i*.785)*.095,y+Math.sin(i*.785)*.095,.227,.055,'#ffda36');
    dot(x,y,.26,.071,dark);
  }
  return b.done();
}
