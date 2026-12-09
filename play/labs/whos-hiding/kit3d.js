// Greybox meshes. Every mesh is one merged geometry in figure space (origin at
// the feet), so the idle and tap deformations in the shader move all parts of a
// figure together. Codex replaces these with GLBs that carry the same
// attributes: position, normal, color and a vec4 oNormal: the smooth outline
// direction, then a colour mask in w (0 as painted, 1 shirt, 2 legs, 3 skin, 4 hair).
import * as THREE from './vendor/three.module.min.js';
THREE.ColorManagement.enabled = false;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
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
const INK = '#2b2028';
function eyes(b, y, z, gap = .05) { for (const s of [-1, 1]) b.add(plane(.034, .05), INK, { x: s * gap, y, z }); }

export function bodyMesh(body, pose) {
  const b = new Build(), w = body === 'round' ? 1.35 : 1, step = pose === 'walk' ? .07 : 0;
  for (const s of [-1, 1]) b.add(box(.085, .2, .1), '#fff', { x: s * .058 * w, y: .1, z: s * step, mask: 2 });
  b.add(cyl(.085 * w, .13 * w, .25, 7), '#fff', { y: .31, mask: 1 });
  b.add(box(.06, .2, .06), '#fff', { x: -.15 * w, y: .33, z: -step, rz: -.35, mask: 1 });
  if (pose === 'wave') b.add(box(.06, .22, .06), '#fff', { x: .16 * w, y: .5, rz: -.45, mask: 1 });
  else b.add(box(.06, .2, .06), '#fff', { x: .15 * w, y: .33, z: step, rz: .35, mask: 1 });
  b.add(ball(.135), '#fff', { y: .54, mask: 3 }); eyes(b, .55, .134);
  return b.done();
}
const HY = .54;
const HEAD = {
  short: b => b.add(new THREE.SphereGeometry(.148, 7, 3, 0, 6.3, 0, 1.45), '#fff', { y: HY + .012, z: -.02, mask: 4 }),
  long: b => b.add(new THREE.SphereGeometry(.15, 7, 3, 0, 6.3, 0, 1.4), '#fff', { y: HY + .012, z: -.02, mask: 4 }).add(box(.25, .24, .08), '#fff', { y: HY - .1, z: -.11, mask: 4 }),
  bun: b => b.add(new THREE.SphereGeometry(.148, 7, 3, 0, 6.3, 0, 1.4), '#fff', { y: HY + .012, z: -.02, mask: 4 }).add(ball(.075, 0), '#fff', { y: HY + .19, mask: 4 }),
  cap: b => b.add(new THREE.SphereGeometry(.152, 7, 3, 0, 6.3, 0, 1.4), '#2f61b3', { y: HY + .02 }).add(box(.18, .025, .13), '#2f61b3', { y: HY + .05, z: .17 }),
  chef: b => b.add(cyl(.12, .115, .1, 8), '#fff', { y: HY + .14 }).add(cyl(.165, .13, .1, 8), '#fff', { y: HY + .24 }),
  straw: b => b.add(cyl(.24, .24, .025, 10), '#eac66a', { y: HY + .08 }).add(cyl(.1, .13, .11, 8), '#eac66a', { y: HY + .14 }),
  party: b => b.add(cone(.11, .26, 7), '#ea4b8b', { y: HY + .23 }),
  beanie: b => b.add(new THREE.SphereGeometry(.155, 7, 3, 0, 6.3, 0, 1.5), '#3b8f6c', { y: HY + .02 }),
  topper: b => b.add(cyl(.2, .2, .025, 9), '#33303c', { y: HY + .1 }).add(cyl(.12, .115, .2, 9), '#33303c', { y: HY + .2 }),
  bow: b => { HEAD.long(b); for (const s of [-1, 1]) b.add(cone(.07, .13, 5), '#e2483d', { x: s * .07, y: HY + .17, rz: s * 1.57 }); return b; },
};
export const headMesh = id => HEAD[id](new Build()).done();
const HELDS = {
  balloon: b => b.add(box(.012, .4, .012), '#8a7f78', { x: .22, y: .56 }).add(ball(.12), '#e94f64', { x: .22, y: .82, sy: 1.15 }),
  apple: b => b.add(box(.018, .18, .018), '#e9d6ac', { x: .21, y: .3, z: .06 }).add(ball(.06, 0), '#c9242f', { x: .21, y: .42, z: .06 }),
  flag: b => b.add(box(.02, .5, .02), '#8b6b45', { x: .22, y: .45 }).add(box(.22, .14, .02), '#f5c93b', { x: .33, y: .63 }),
  basket: b => b.add(cyl(.1, .07, .1, 7), '#b27a3e', { x: .22, y: .22, z: .06 }).add(ball(.06, 0), '#d8452f', { x: .22, y: .28, z: .06 }),
};
export const heldMesh = id => HELDS[id](new Build()).done();

export function castMesh(c) {
  const b = new Build();
  for (const s of [-1, 1]) b.add(box(.1, .16, .12), c.id === 'panda' ? INK : c.fur, { x: s * .075, y: .08 });
  b.add(ball(.18), c.id === 'mabel' ? '#4f86c6' : c.fur, { y: .28, sy: 1.1 }).add(ball(.13), c.belly, { y: .27, z: .08 });
  for (const s of [-1, 1]) b.add(box(.07, .2, .08), c.id === 'panda' ? INK : c.fur, { x: s * .2, y: .3, rz: s * .5 });
  b.add(ball(.175), c.fur, { y: .56 });
  if (c.id !== 'mabel') b.add(ball(.075, 0), c.belly, { y: .52, z: .15 }).add(box(.04, .03, .02), INK, { y: .54, z: .225 });
  eyes(b, .6, .18, .068);
  if (c.ears === 'point') for (const s of [-1, 1]) b.add(cone(.07, .17, 5), c.fur, { x: s * .11, y: .76, rz: -s * .25 });
  if (c.ears === 'round') for (const s of [-1, 1]) b.add(ball(.07, 0), c.id === 'panda' ? INK : c.fur, { x: s * .13, y: .7 });
  if (c.ears === 'flop') for (const s of [-1, 1]) b.add(box(.09, .12, .04), '#e6808f', { x: s * .13, y: .68, rz: -s * .5 });
  if (c.ears === 'bun') b.add(new THREE.SphereGeometry(.19, 8, 4, 0, 6.3, 0, 1.4), '#b9b4ad', { y: .58, z: -.02 }).add(ball(.09, 0), '#b9b4ad', { y: .8 });
  if (c.id === 'honey') { b.add(new THREE.TorusGeometry(.19, .025, 4, 10, Math.PI), '#f5c93b', { y: .58 }); for (const s of [-1, 1]) b.add(cyl(.07, .07, .05, 8), '#f5c93b', { x: s * .19, y: .57, rz: 1.57 }); }
  if (c.id === 'foxy') b.add(cyl(.16, .18, .08, 8), '#3d7bd9', { y: .43 });
  if (c.id === 'panda') { for (const s of [-1, 1]) b.add(plane(.07, .09), INK, { x: s * .07, y: .6, z: .176 }); b.add(cyl(.1, .1, .09, 8), '#f7a8c4', { x: .24, y: .34, z: .1 }); }
  if (c.id === 'pork') b.add(ball(.08, 0), '#b8752f', { x: .18, y: .26, z: .17 }).add(box(.22, .03, .03), '#6b4023', { x: .3, y: .34, z: .17, rz: .6 });
  if (c.id === 'corgi') b.add(ball(.08, 0), '#f5d24a', { x: .24, y: .34, z: .1, sy: 1.7 });
  return b.done();
}
export function animalMesh(id) {
  const b = new Build(), fur = { mask: 1 };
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
  return b.done();
}
export function objectMesh(id) {
  const b = new Build();
  if (id === 'parcel') b.add(box(.34, .24, .28), '#c08a52', { y: .12 }).add(box(.06, .25, .29), '#e2483d', { y: .12 }).add(ball(.07, 0), '#e2483d', { y: .27 });
  if (id === 'trophy') b.add(cyl(.13, .06, .18, 9), '#cfd6df', { y: .3 }).add(cyl(.03, .03, .12, 6), '#cfd6df', { y: .17 }).add(box(.2, .1, .2), '#5b4636', { y: .05 }).add(new THREE.TorusGeometry(.15, .022, 4, 10), '#cfd6df', { y: .32 });
  if (id === 'umbrella') b.add(cone(.27, .17, 8), '#8c5cc4', { y: .38 }).add(cone(.14, .1, 8), '#f5c93b', { y: .45 }).add(box(.025, .34, .025), '#5b4636', { y: .17 });
  return b.done();
}
export const goldenMesh = () => { const b = new Build(); for (let i = -2; i <= 2; i++) b.add(ball(.1 - Math.abs(i) * .018, 0), i % 2 ? '#f0b21f' : '#ffd94a', { x: i * .075, y: .12 + (Math.abs(i) === 2 ? -.03 : 0) }); return b.done(); };

const gable = (w, h, d, color, b, y) => b.add(new THREE.CylinderGeometry(.5, .5, 1, 3), color, { rx: Math.PI / 2, sx: w * 1.16, sy: h * 1.35, sz: d, y });
const PROP = {
  cottage: b => { b.add(box(2.7, 1.5, 2), '#f4e2bd', { y: .75 }); gable(3.1, 1.4, 2.3, '#c9563d', b, 1.75); b.add(box(.5, .9, .05), '#8b5a35', { y: .45, z: 1.02 }); for (const x of [-.85, .85]) b.add(box(.5, .5, .05), '#8fd0e8', { x, y: .85, z: 1.02 }); },
  tent: b => { for (const x of [-1.5, 1.5]) for (const z of [-1, 1]) b.add(cyl(.05, .05, 1.2, 5), '#fff', { x, y: .6, z }); b.add(cone(2.1, 1.1, 8), '#fff6e4', { y: 1.72, sz: .72 }); for (let i = 0; i < 4; i++) b.add(box(.36, .24, .04), i % 2 ? '#fff' : '#e2483d', { x: -1.1 + i * .73, y: 1.12, z: 1.12 }); b.add(box(3, .5, .4), '#c9995c', { y: .25, z: -.5 }); },
  stall: b => { b.add(box(2, .55, .8), '#b9834a', { y: .28 }); for (const x of [-.95, .95]) b.add(cyl(.04, .04, 1.4, 5), '#6f4a2c', { x, y: .7, z: -.35 }); for (let i = 0; i < 5; i++) b.add(box(.43, .06, 1), i % 2 ? '#fff8ea' : '#3fa35b', { x: -.86 + i * .43, y: 1.36, rx: .4 }); for (let i = 0; i < 5; i++) b.add(ball(.1, 0), ['#e2483d', '#f08a2c', '#f5c93b', '#7fbf4d', '#c9242f'][i], { x: -.75 + i * .37, y: .64, z: .15 }); },
  tree: b => { b.add(cyl(.12, .16, .7, 7), '#7a5232', { y: .35 }).add(ball(.6), '#57a64a', { y: 1.2 }); for (let i = 0; i < 6; i++) b.add(ball(.07, 0), '#e2483d', { x: Math.cos(i * 1.05) * .45, y: 1 + (i % 3) * .2, z: .28 + (i % 2) * .16 }); },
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
  sheep: b => { b.add(ball(.3), '#fffaf0', { y: .36, sx: 1.25 }).add(ball(.15), INK, { x: .36, y: .48, z: .1 }); for (const x of [-.18, .18]) b.add(box(.08, .2, .08), INK, { x, y: .1, z: .08 }); },
  tractor: b => { b.add(box(1, .4, .6), '#e2483d', { x: .2, y: .6 }).add(box(.55, .7, .7), '#e2483d', { x: -.45, y: .72 }).add(box(.65, .08, .8), '#b9352c', { x: -.45, y: 1.12 }); for (const s of [-1, 1]) b.add(cyl(.42, .42, .16, 10), '#33303c', { x: -.45, y: .42, z: s * .46, rx: 1.57 }).add(cyl(.25, .25, .14, 10), '#33303c', { x: .5, y: .25, z: s * .36, rx: 1.57 }); b.add(cyl(.05, .05, .45, 6), '#54474a', { x: .45, y: 1 }); },
  pie: b => b.add(cyl(.26, .26, .36, 9), '#936737', { y: .18 }).add(cyl(.28, .22, .12, 10), '#dfa04e', { y: .42 }).add(ball(.22, 0), '#c97c2f', { y: .47, sy: .35 }),
};
export const propMesh = type => { const b = new Build(); PROP[type](b); return b.done(); };
export const groundMesh = (w, d, color) => new Build().add(plane(w, d), color, { rx: -Math.PI / 2 }).done();
