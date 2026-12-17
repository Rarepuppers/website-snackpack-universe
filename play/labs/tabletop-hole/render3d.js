// Tabletop Hole renderer: draws the 2D physics table in 3D with Three.js r170.
// One InstancedMesh per prop type, all props code-built for phase 0. The hole
// is a stencil cutout in the table with a dark pit mesh underneath, so props
// really drop through it. Real GLBs swap in per prop type through models.json
// (the finale already borrows Snack Haul's cottage, windmill, oak and tuk-tuk).
import { activity } from "./journey-activity.js";
import { assets, assetURL } from "./assets.js";
import * as THREE from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { MascotFace } from "./mascot-face.js";
import { buildRim, buildPlace } from "./christmas.js";

const TH = window.TabletopHole;
const { PROPS } = TH;

// ---------- code-built props ----------
const haloColor = new THREE.Color();
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
function part(list, geo, color, o = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute("uv");
  tmpE.set(o.rx || 0, o.ry || 0, o.rz || 0);
  tmpM.compose(tmpV.set(o.x || 0, o.y || 0, o.z || 0), tmpQ.setFromEuler(tmpE), tmpS.set(o.sx || 1, o.sy || 1, o.sz || 1));
  g.applyMatrix4(tmpM);
  if (color===null && g.attributes.color) { list.push(g); return; }
  const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  list.push(g);
}
const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sph = (r, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h);
const tor = (r, t, arc = Math.PI * 2, rs = 8, ts = 20) => new THREE.TorusGeometry(r, t, rs, ts, arc);

// White parts take the per-instance tint (mugs, macarons, sprinkles...).
const TINTS = {
  sprinkle: ["#ff6fa8", "#ffd23f", "#5ec8f2", "#8be07a", "#ffffff", "#c58cff"],
  macaron: ["#f7a8c4", "#b9e3a8", "#c7b4f2", "#fde28a", "#a8d8f0"],
  mug: ["#e8553f", "#4a8fd8", "#f2c14e", "#ffffff", "#6cbf84"],
  cupcake: ["#ffd6e6", "#fff3c4", "#d6f0ff"],
  teapot: ["#7fb6e8", "#f29bb8", "#ffffff"],
  bowl: ["#7fb6e8", "#f2a65a"],
  bauble: ["#e8443f", "#f2c14e", "#3f9d6b", "#6fa8e8"],
  gift_small: ["#e8443f", "#3f9d6b", "#f2c14e", "#6fa8e8"],
  gift_large: ["#c9353f", "#2f8a63", "#5b7fd0"],
  flowers: ["#ff6f91", "#ffd23f", "#b48cff", "#ff9f43"],
  cottage: ["#fff4e0", "#ffe3c2", "#e7f0ff"]
};

const BUILD = {
  // Christmas stand-ins, until the models arrive.
  gingerbread: (L) => {
    part(L,cyl(.11,.11,.07,12),"#b9743a",{y:.04,z:-.12});
    part(L,box(.16,.07,.24),"#b9743a",{y:.04,z:.04});
    part(L,box(.5,.07,.09),"#b9743a",{y:.04});
    for (const x of [-.07,.07]) part(L,box(.09,.07,.14),"#b9743a",{x,y:.04,z:.14});
    for (const z of [-.02,.06]) part(L,sph(.025,6,4),"#ffffff",{y:.085,z});
  },
  candy_cane: (L) => {
    for (let i=0; i<7; i++) part(L,cyl(.035,.035,.055,8),i%2 ? "#ffffff" : "#e23b40",{rz:Math.PI/2,x:-.22+i*.055,y:.035,z:.08});
    for (let i=0; i<5; i++) { const a = i*Math.PI/4; part(L,sph(.04,8,6),i%2 ? "#e23b40" : "#ffffff",{x:.16+Math.sin(a)*.08,y:.035,z:Math.cos(a)*.08}); }
  },
  carrot: (L) => {
    part(L,new THREE.ConeGeometry(.09,.52,10),"#f08a2c",{rz:Math.PI/2,x:-.1,y:.09});
    for (const z of [-.05,0,.05]) part(L,cyl(.02,.012,.2,5),"#4f9d3a",{rz:-Math.PI/2,x:.26,y:.09,z});
  },
  milk: (L) => { part(L,cyl(.4,.32,.8,18),"#dfeaf0",{y:.4}); part(L,cyl(.36,.36,.02,18),"#ffffff",{y:.81}); },
  bauble: (L) => { part(L,sph(.28,14,10),"#ffffff",{y:.28}); part(L,cyl(.07,.07,.08,8),"#e8c25a",{y:.58}); },
  gift_small: (L) => gift(L,.6,.5,.6),
  gift_large: (L) => gift(L,1.3,.8,1.1),
  toy_train: (L) => {
    part(L,box(.5,.2,1.5),"#c9353f",{y:.2});
    part(L,cyl(.22,.22,.8,12),"#2f8a63",{rx:Math.PI/2,y:.48,z:.3});
    part(L,box(.5,.5,.45),"#f2c14e",{y:.5,z:-.42});
    part(L,cyl(.09,.06,.26,8),"#3a3a40",{y:.72,z:.52});
    for (const x of [-.27,.27]) for (const z of [-.5,0,.5]) part(L,cyl(.14,.14,.08,10),"#3a3a40",{rz:Math.PI/2,x,y:.14,z});
  },
  armchair: (L) => {
    part(L,box(2.1,.6,1.9),"#8a3f4d",{y:.4});
    part(L,box(2.1,1.5,.45),"#9c4a59",{y:1.2,z:-.75});
    for (const x of [-.88,.88]) part(L,box(.42,.6,1.7),"#9c4a59",{x,y:.9,z:.1});
    part(L,box(1.2,.2,1.2),"#f0dcc0",{y:.8,z:.15});
  },
  xmas_tree: (L) => {
    part(L,cyl(.22,.26,.7,8),"#7a5230",{y:.35});
    [[1.4,1.5,1.1],[1.1,1.4,1.95],[.75,1.2,2.8]].forEach(([r,h,y],n) => {
      part(L,new THREE.ConeGeometry(r,h,14),n%2 ? "#2f8050" : "#277046",{y:y+.2});
      for (let i=0; i<7-n; i++) {
        const a = i*Math.PI*2/(7-n)+n;
        part(L,sph(.11,8,6),["#ffd97a","#e8443f","#6fb7ff"][(i+n)%3],{x:Math.cos(a)*r*.8,y:y-h*.22+.15,z:Math.sin(a)*r*.8});
      }
    });
    part(L,new THREE.OctahedronGeometry(.45),"#ffd23f",{y:4.1,sz:.5});
    part(L,new THREE.OctahedronGeometry(.45),"#ffd23f",{y:4.1,sx:.5,ry:Math.PI/4});
  },
  chilli: (L) => {
    part(L,sph(.13,10,8),"#d63228",{x:-.055,y:.076,sx:1.4,sy:.53,sz:.57});
    part(L,cyl(.022,.031,.10,6),"#418045",{x:.13,y:.076,rz:Math.PI/2});
  },
  pickup_whisk: (L) => {
    part(L,cyl(.035,.045,.24,10),"#e2b04a",{rz:Math.PI/2,x:-.18,y:.1});
    part(L,cyl(.05,.05,.04,10),"#f6d583",{rz:Math.PI/2,x:-.05,y:.1});
    for (let i = 0; i < 3; i++) part(L,tor(.1,.014,Math.PI*2,6,16),"#dfe6ec",{rx:i*Math.PI/3,x:.12,y:.1,sx:1.75});
  },
  pickup_syrup: (L) => {
    part(L,cyl(.17,.19,.26,14),"#8d4fc4",{y:.13});
    part(L,sph(.17,14,8),"#8d4fc4",{y:.26,sy:.55});
    part(L,cyl(.06,.08,.12,10),"#b98be0",{y:.38});
    part(L,cyl(.08,.08,.06,10),"#f6e3b8",{y:.46});
    part(L,cyl(.195,.195,.1,14),"#f6e3b8",{y:.14});
  },
  grill: (L) => {
    part(L,box(2.85,1.15,2.2),"#4b3b32",{y:.97});
    part(L,cyl(.77,.77,2.8,12),"#6b5341",{y:1.33,rz:Math.PI/2,sz:.9});
    part(L,cyl(.18,.22,1,8),"#573d30",{x:.92,y:1.9});
    for (const x of [-1,1]) for (const z of [-.7,.7]) part(L,box(.16,.6,.16),"#624137",{x,y:.30,z});
  },
  crumb: (L) => part(L, new THREE.DodecahedronGeometry(0.06), "#c98a4b", { sy: 0.55, y: 0.025 }),
  sprinkle: (L) => part(L, cyl(0.025, 0.025, 0.16, 6), "#ffffff", { rz: Math.PI / 2, y: 0.025 }),
  chip: (L) => part(L, new THREE.ConeGeometry(0.07, 0.08, 8), "#4a2a17", { y: 0.04 }),
  blueberry: (L) => { part(L, sph(0.08, 10, 8), "#3b4fa8", { y: 0.075 }); part(L, cyl(0.025, 0.02, 0.02, 5), "#22305c", { y: 0.15 }); },
  sugar: (L) => part(L, box(0.15, 0.15, 0.15), "#fbfbf6", { y: 0.075 }),
  raspberry: (L) => part(L, new THREE.IcosahedronGeometry(0.1, 1), "#d8345f", { y: 0.1, sy: 1.1 }),
  strawberry: (L) => { part(L, new THREE.ConeGeometry(0.14, 0.24, 10), "#e8353f", { rx: Math.PI, y: 0.12 }); part(L, cyl(0.12, 0.13, 0.04, 6), "#4f9d3a", { y: 0.25 }); },
  egg: (L) => part(L, sph(0.19, 12, 10), "#f6e7cf", { sy: 1.3, y: 0.24 }),
  macaron: (L) => { part(L, cyl(0.21, 0.2, 0.07, 18), "#ffffff", { y: 0.035 }); part(L, cyl(0.19, 0.19, 0.04, 18), "#fff6e6", { y: 0.09 }); part(L, cyl(0.2, 0.21, 0.07, 18), "#ffffff", { y: 0.14 }); },
  cookie: (L) => { part(L, cyl(0.28, 0.28, 0.07, 18), "#d9a35f", { y: 0.035 }); for (let i = 0; i < 5; i++) part(L, sph(0.04, 6, 4), "#4a2a17", { x: Math.cos(i * 2.4) * 0.15, z: Math.sin(i * 2.4) * 0.15, y: 0.075 }); },
  cupcake: (L) => { part(L, cyl(0.24, 0.18, 0.2, 14), "#f29bb8", { y: 0.1 }); part(L, sph(0.25, 14, 8), "#ffffff", { y: 0.24, sy: 0.75 }); part(L, sph(0.06, 8, 6), "#d81b3a", { y: 0.44 }); },
  soda: (L) => { part(L, cyl(0.3, 0.3, 0.55, 18), "#e43b3b", { y: 0.275 }); part(L, cyl(0.31, 0.31, 0.16, 18), "#ffffff", { y: 0.3 }); part(L, cyl(0.26, 0.3, 0.04, 18), "#c9ced6", { y: 0.57 }); },
  scone: (L) => { part(L, cyl(0.28, 0.31, 0.16, 14), "#e2b06a", { y: 0.08 }); part(L, sph(0.28, 14, 6), "#d79b4d", { y: 0.14, sy: 0.35 }); },
  donut: (L) => { part(L, tor(0.23, 0.12, Math.PI * 2, 8, 18), "#d99a55", { rx: Math.PI / 2, y: 0.08 }); part(L, tor(0.23, 0.1, Math.PI * 2, 6, 18), "#f58fb6", { rx: Math.PI / 2, y: 0.12, sz: 0.6 }); },
  muffin: (L) => { part(L, cyl(0.3, 0.24, 0.24, 14), "#b9773e", { y: 0.12 }); part(L, sph(0.36, 14, 8), "#7a4a24", { y: 0.24, sy: 0.55 }); },
  croissant: (L) => croissant(L, "#e0a24f"),
  golden: (L) => croissant(L, "#ffd23f"),
  jam: (L) => { part(L, cyl(0.36, 0.38, 0.45, 16), "#b3203b", { y: 0.225 }); part(L, cyl(0.38, 0.38, 0.12, 16), "#ffffff", { y: 0.5 }); part(L, cyl(0.39, 0.39, 0.16, 16), "#f4e3c1", { y: 0.24 }); },
  cream: (L) => { part(L, cyl(0.34, 0.42, 0.6, 16), "#f7f4ee", { y: 0.3 }); part(L, tor(0.16, 0.04), "#f7f4ee", { x: 0.42, y: 0.32 }); part(L, new THREE.ConeGeometry(0.1, 0.2, 6), "#f7f4ee", { x: -0.36, y: 0.55, rz: Math.PI / 2 }); },
  mug: (L) => { part(L, cyl(0.42, 0.4, 0.52, 18), "#ffffff", { y: 0.26 }); part(L, cyl(0.37, 0.37, 0.02, 18), "#4a2a17", { y: 0.48 }); part(L, tor(0.14, 0.045), "#ffffff", { x: 0.45, y: 0.28 }); },
  butter: (L) => { part(L, box(1.0, 0.06, 0.6), "#f4f1ea", { y: 0.03 }); part(L, box(0.62, 0.24, 0.34), "#f9dc6b", { y: 0.18 }); },
  teapot: (L) => { part(L, sph(0.55, 16, 12), "#ffffff", { y: 0.42, sy: 0.75 }); part(L, cyl(0.06, 0.1, 0.4, 8), "#ffffff", { x: -0.58, y: 0.5, rz: 0.9 }); part(L, tor(0.18, 0.05), "#ffffff", { x: 0.56, y: 0.45 }); part(L, sph(0.08), "#ffffff", { y: 0.85 }); },
  loaf: (L) => { part(L, box(1.4, 0.36, 0.75), "#c9843f", { y: 0.18 }); part(L, cyl(0.37, 0.37, 1.36, 14), "#b5702f", { rz: Math.PI / 2, y: 0.36, sy: 0.65 }); },
  cake: (L) => { part(L, cyl(0.78, 0.78, 0.36, 24), "#fff3f6", { y: 0.18 }); part(L, cyl(0.6, 0.6, 0.26, 24), "#f7b9cf", { y: 0.49 }); for (let i = 0; i < 6; i++) part(L, sph(0.07, 8, 6), "#d81b3a", { x: Math.cos(i * 1.05) * 0.45, z: Math.sin(i * 1.05) * 0.45, y: 0.65 }); },
  bowl: (L) => { part(L, cyl(0.86, 0.5, 0.55, 22), "#ffffff", { y: 0.275 }); part(L, cyl(0.78, 0.78, 0.02, 22), "#f3e2c0", { y: 0.5 }); },
  pin: (L) => { part(L, cyl(0.13, 0.13, 1.4, 14), "#d8b07a", { rz: Math.PI / 2, y: 0.13 }); part(L, cyl(0.06, 0.06, 0.3, 8), "#a8743f", { rz: Math.PI / 2, x: 0.85, y: 0.13 }); part(L, cyl(0.06, 0.06, 0.3, 8), "#a8743f", { rz: Math.PI / 2, x: -0.85, y: 0.13 }); },
  toaster: (L) => { part(L, box(1.9, 1.05, 1.2), "#e04f4f", { y: 0.52 }); part(L, box(1.92, 0.14, 1.22), "#d4d8de", { y: 1.06 }); part(L, box(1.4, 0.04, 0.16), "#2b2b2b", { y: 1.14, z: 0.24 }); part(L, box(1.4, 0.04, 0.16), "#2b2b2b", { y: 1.14, z: -0.24 }); part(L, box(1.1, 0.4, 0.1), "#e7b26a", { y: 1.25, z: 0.24 }); part(L, box(0.18, 0.12, 0.1), "#2b2b2b", { x: 1.0, y: 0.7 }); },
  flowers: (L) => { part(L, cyl(0.4, 0.3, 0.45, 12), "#c8643b", { y: 0.22 }); for (let i = 0; i < 4; i++) part(L, sph(0.16, 8, 6), "#ffffff", { x: Math.cos(i * 1.6) * 0.18, z: Math.sin(i * 1.6) * 0.18, y: 0.58 }); part(L, sph(0.12, 8, 6), "#5aa547", { y: 0.5 }); },
  barrel: (L) => { part(L, cyl(0.42, 0.42, 0.8, 14), "#9a6234", { y: 0.4 }); part(L, cyl(0.46, 0.46, 0.08, 14), "#5b5b5b", { y: 0.2 }); part(L, cyl(0.46, 0.46, 0.08, 14), "#5b5b5b", { y: 0.62 }); },
  crate: (L) => { part(L, box(0.9, 0.9, 0.9), "#c9944f", { y: 0.45 }); part(L, box(0.92, 0.12, 0.92), "#8f6430", { y: 0.85 }); part(L, box(0.92, 0.12, 0.92), "#8f6430", { y: 0.06 }); },
  lamp: (L) => { part(L, cyl(0.08, 0.12, 2.3, 8), "#3c3c44", { y: 1.15 }); part(L, box(0.36, 0.42, 0.36), "#ffe9a8", { y: 2.4 }); part(L, new THREE.ConeGeometry(0.3, 0.2, 4), "#3c3c44", { y: 2.7, ry: Math.PI / 4 }); part(L, cyl(0.3, 0.3, 0.1, 10), "#3c3c44", { y: 0.05 }); },
  hay: (L) => { part(L, box(1.3, 0.85, 0.85), "#e8c55a", { y: 0.425 }); part(L, box(1.32, 0.86, 0.06), "#b78f2c", { y: 0.425, z: 0.2 }); part(L, box(1.32, 0.86, 0.06), "#b78f2c", { y: 0.425, z: -0.2 }); },
  bench: (L) => { part(L, box(1.8, 0.1, 0.5), "#a8743f", { y: 0.45 }); part(L, box(1.8, 0.4, 0.08), "#a8743f", { y: 0.75, z: -0.22 }); for (const x of [-0.75, 0.75]) part(L, box(0.1, 0.45, 0.45), "#3c3c44", { x, y: 0.22 }); },
  bush: (L) => { part(L, sph(0.62, 10, 8), "#4f9d3a", { y: 0.55 }); part(L, sph(0.45, 10, 8), "#5fb04a", { x: 0.45, y: 0.45 }); part(L, sph(0.45, 10, 8), "#45893a", { x: -0.4, y: 0.42, z: 0.3 }); },
  fence: (L) => { for (const x of [-1.1, -0.37, 0.37, 1.1]) part(L, box(0.14, 0.8, 0.14), "#f4efe4", { x, y: 0.4 }); part(L, box(2.4, 0.12, 0.08), "#f4efe4", { y: 0.6 }); part(L, box(2.4, 0.12, 0.08), "#f4efe4", { y: 0.3 }); },
  oak: (L) => { part(L, cyl(0.22, 0.3, 1.4, 8), "#7a5230", { y: 0.7 }); part(L, sph(1.0, 12, 8), "#5aa547", { y: 2.1 }); part(L, sph(0.7, 10, 8), "#4f9d3a", { x: 0.6, y: 1.8, z: 0.3 }); part(L, sph(0.7, 10, 8), "#68b752", { x: -0.6, y: 2.0, z: -0.2 }); },
  cottage: (L) => { part(L, box(3.0, 1.8, 2.3), "#ffffff", { y: 0.9 }); part(L, cyl(1.45, 1.45, 3.2, 3), "#c0503a", { rz: Math.PI / 2, rx: Math.PI / 2, y: 2.25, sx: 0.8 }); part(L, box(0.6, 1.0, 0.06), "#7a4a24", { y: 0.5, z: 1.16 }); part(L, box(0.5, 0.5, 0.06), "#9fd0f0", { x: 0.9, y: 1.1, z: 1.16 }); part(L, box(0.5, 0.5, 0.06), "#9fd0f0", { x: -0.9, y: 1.1, z: 1.16 }); },
  windmill: (L) => { part(L, cyl(0.9, 1.6, 4.2, 10), "#f2e6cf", { y: 2.1 }); part(L, new THREE.ConeGeometry(1.15, 1.2, 10), "#a8743f", { y: 4.8 }); for (let i = 0; i < 4; i++) part(L, box(0.5, 2.6, 0.06), "#fff9ef", { y: 4.3 + Math.cos(i * Math.PI / 2) * 1.3, x: Math.sin(i * Math.PI / 2) * 1.3, z: 1.0, rz: -i * Math.PI / 2 }); },
  tuktuk: (L) => { part(L, box(3.6, 1.0, 2.0), "#2f8f8a", { y: 0.75 }); part(L, box(1.6, 1.0, 1.9), "#ffe9b3", { x: 0.8, y: 1.75 }); part(L, box(2.0, 0.12, 2.2), "#e8553f", { x: 0.6, y: 2.3 }); for (const [x, z] of [[-1.2, 1.0], [-1.2, -1.0], [1.4, 0]]) part(L, cyl(0.42, 0.42, 0.3, 14), "#2b2b2b", { x, z, y: 0.42, rx: Math.PI / 2 }); }
};
function gift(L, w, h, d) {
  part(L,box(w*.96,h,d*.96),"#ffffff",{y:h/2});
  part(L,box(w*.2,h*1.03,d),"#fff0c2",{y:h/2});
  part(L,box(w,h*1.03,d*.2),"#fff0c2",{y:h/2});
  for (const x of [-1,1]) part(L,sph(.12*w+.03,8,6),"#fff0c2",{x:x*w*.14,y:h*1.12,sy:.7});
}
function croissant(L, color) {
  part(L, tor(0.24, 0.13, Math.PI * 1.15, 8, 14), color, { rx: Math.PI / 2, rz: Math.PI * 0.92, y: 0.12, z: 0.08, sy: 1.0 });
  part(L, sph(0.15, 10, 8), color, { y: 0.14, z: -0.12, sx: 1.2 });
}

function drawStudy(draw) {
  const parts = [];
  draw({
    raw:THREE,shape:(g,c)=>part(parts,g,c),
    orb:(r,color,x,y,z,sy) => part(parts,sph(r,10,7),color,{x,y,z,sy}),
    cone:(r,h,color,x,y,z) => part(parts,cyl(0,r,h,7),color,{x,y,z}),
    ring:(r,t,color,x,y,z,tilt) => part(parts,tor(r,t),color,{x,y,z,rx:Math.PI/2+tilt}),
    block:(w,h,d,color,x,y,z) => part(parts,box(w,h,d),color,{x,y,z}),
    disc:(r,h,color,x,y,z,n=12,rz=0,rx=0) => part(parts,cyl(r,r,h,n),color,{x,y,z,rz,rx})
  });
  const geometry = mergeGeometries(parts);
  for (const item of parts) item.dispose();
  return geometry;
}

function buildGeometry(type) {
  if (PROPS[type]?.draw) return drawStudy(PROPS[type].draw);
  const L = [];
  const builder = BUILD[type] || ((parts) => {
    part(parts,cyl(.28,.33,.12,12),"#9b6238",{y:.06});
    part(parts,sph(.30),"#d3a56f",{y:.53});
    part(parts,sph(.29),"#e4bd82",{y:.85});
  });
  builder(L);
  const g = mergeGeometries(L);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// Bake a GLB scene into one geometry with vertex colours, fitted to the prop's footprint.
function bakeGLB(scene, type, entry) {
  const t = PROPS[type] || PROPS.crumb, list = [];
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (!node.isMesh) return;
    let g = node.geometry.clone();
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(node.matrixWorld);
    const n = g.attributes.position.count, out = new Float32Array(n * 3);
    const tint = node.material && node.material.color ? node.material.color : new THREE.Color(1, 1, 1);
    const src = g.attributes.color;
    for (let i = 0; i < n; i++) {
      out[i * 3] = (src ? src.getX(i) : 1) * tint.r;
      out[i * 3 + 1] = (src ? src.getY(i) : 1) * tint.g;
      out[i * 3 + 2] = (src ? src.getZ(i) : 1) * tint.b;
    }
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.setAttribute("color", new THREE.BufferAttribute(out, 3));
    list.push(g);
  });
  if (!list.length) return null;
  const g = mergeGeometries(list);
  list.forEach(geometry => geometry.dispose());
  if (entry.rotY) g.rotateY(entry.rotY);
  g.computeBoundingBox();
  const bb = g.boundingBox, ex = bb.max.x - bb.min.x, ez = bb.max.z - bb.min.z;
  const s = t.shape === "circle" ? (t.r * 2) / (entry.fit === "z" ? ez : Math.max(ex, ez)) : Math.min(t.w / ex, t.h / ez);
  g.translate(-(bb.min.x + bb.max.x) / 2, -(entry.groundY ?? bb.min.y), -(bb.min.z + bb.max.z) / 2);
  g.scale(s, s, s);
  g.computeBoundingSphere();
  return g;
}

function projectGlobe(geometry,type) {
  const radius=PROPS[type].r, pos=geometry.attributes.position;
  // Project the illustrated map onto the hemisphere facing the table camera.
  const uv=new Float32Array(pos.count*2);
  for(let n=0;n<pos.count;n++){
    uv[n*2]=.5-pos.getZ(n)/(1.94*radius);
    uv[n*2+1]=.5+(.39*(pos.getY(n)-.97*radius)-.92*pos.getX(n))/(1.94*radius);
  }
  geometry.setAttribute("uv",new THREE.BufferAttribute(uv,2));
}

function applyGlobeMap(geometry,type,mat) {
  if (!geometry.hasAttribute("uv")) projectGlobe(geometry,type);
  let retired=false;
  const map=new THREE.TextureLoader().load(assetURL(PROPS[type].surface),texture=>{
    if (retired) return;
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.generateMipmaps=false;
    texture.minFilter=THREE.LinearFilter;
    mat.map=texture;
    mat.vertexColors=false;
    mat.needsUpdate=true;
  });
  mat.addEventListener("dispose",()=>{retired=true;map.dispose();});
}

// A shared falloff texture and one instanced pass for all stellar halos.
// The centre stays dark around the singularity, including when the camera turns.
function makeHalos() {
  const c=document.createElement("canvas");
  c.width=c.height=128;
  const ctx=c.getContext("2d"), glow=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [t,a] of [[0,.52],[.27,.4],[.46,.194],[.66,.07],[1,0]])
    glow.addColorStop(t,"rgba(255,255,255,"+a+")");
  ctx.fillStyle=glow;ctx.fillRect(0,0,128,128);
  const map=new THREE.CanvasTexture(c);
  const mat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc});
  mat.addEventListener("dispose",()=>map.dispose());
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry().rotateX(-Math.PI/2),mat,29);
  mesh.frustumCulled=false;
  mesh.count=0;
  mesh.setColorAt(0,new THREE.Color());
  return mesh;
}

// ---------- the view ----------
export const TIERS = {
  low: { ratio: 1, shadows: false },
  mid: { ratio: 1.5, shadows: false },
  high: { ratio: 2, shadows: true }
};
// Not frozen: the tuning panel edits it.
export const CAMERA = { base: 4.6, perRadius: 6.2 };

export function autoTier() {
  const mem = navigator.deviceMemory;
  if (mem && mem <= 3) return "low";
  if (mem && mem >= 8) return "high";
  return "mid";
}

const FALL_TIME = 0.6;

let blobTexture = null;
const BAKERY_SURFACE = {
  "bakery-first-order": "prep",
  "bakery-order": "prep",
  "counter-2": "wedding"
};
const BAKERY_FINISHES = new Set(["maple","prep","wedding","delivery"]);
const BITE_RIM = new THREE.Color("#f7ca91");
const GROWTH_RIM = new THREE.Color("#cbe99a");
const HIDDEN = new THREE.Matrix4().makeScale(0,0,0);
const FIT_MARK_LIMIT = 3;
// Yaw about the table normal, then tip by `tip` radians toward (ux, uz).
const qYaw = new THREE.Quaternion(), qTip = new THREE.Quaternion(), axisY = new THREE.Vector3(0, 1, 0), axisT = new THREE.Vector3();
function yawTip(out, yaw, ux, uz, tip) {
  qYaw.setFromAxisAngle(axisY, yaw);
  if (!tip) return out.copy(qYaw);
  qTip.setFromAxisAngle(axisT.set(uz, 0, -ux), tip);
  return out.copy(qTip).multiply(qYaw);
}

export class View {
  constructor(canvas, tier, loadPaidWorlds = false) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: tier !== "low", stencil: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#f6e3c8");
    this.scene.fog = new THREE.Fog("#f6e3c8", 30, 80);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 220);
    this.camH = 5;
    this.sky = new THREE.HemisphereLight("#fff6e8", "#b08a5a", 1.6);
    this.scene.add(this.sky);
    this.sun = new THREE.DirectionalLight("#fff2dc", 1.9);
    this.sun.position.set(-4, 10, 6);
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0015;
    this.scene.add(this.sun, this.sun.target);
    this.geoms = new Map();
    this.models = {};
    this.decor = {};
    this.skin = "classic";
    this.skinModels = new Map();
    this.mascotFace = new MascotFace();
    this.reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
    this.loader = new GLTFLoader();
    this.level = null;
    this.setTier(tier);
    this.resize();
    addEventListener("resize", () => this.resize());
    this.modelsReady = this.loadModels(loadPaidWorlds);
  }

  setTier(tier) {
    this.tier = tier;
    const T = TIERS[tier] || TIERS.mid;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, T.ratio));
    this.renderer.shadowMap.enabled = T.shadows;
    this.sun.castShadow = T.shadows;
    if (this.meshes) for (const m of this.meshes.values()) { m.castShadow = T.shadows; m.material.needsUpdate = true; }
    if (this.groundMats) for (const m of this.groundMats) m.needsUpdate = true;
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.wide = this.camera.aspect >= 1.25;
    this.camera.fov = this.camera.aspect < 0.75 ? 54 : 42;
    this.camera.updateProjectionMatrix();
    this.mascotFace.root.rotation.y = this.wide ? Math.PI / 2 : 0;
  }

  screenToTable(x, y) { return this.wide ? { x: y, y: -x } : { x, y }; }

  async loadModels(loadPaidWorlds) {
    try {
      this.manifest = await assets;
      const entries = { ...this.manifest.models };
      for (const id of ["crumb_b","crumb_c"]) {
        const file = this.manifest.proof?.[id];
        if (file) entries[id] = {file,groundY:0};
      }
      const decor = {
        counter:this.manifest.proof?.counter_bakery, board:this.manifest.world1?.town_bakery_hills,
        shop:this.manifest.world1?.bakery_shop, bistro:this.manifest.world1?.bistro_counter,
        maple:this.manifest.world1?.bakery_maple_finish, prep:this.manifest.world1?.bakery_prep_finish,
        wedding:this.manifest.world1?.bakery_wedding_finish, delivery:this.manifest.world1?.bakery_delivery_finish
      };
      for (const [id,file] of Object.entries(this.manifest.places || {})) {
        if (loadPaidWorlds || !["layer_tea_table","layer_popcorn_cart","place_pier","place_market"].includes(id)) decor[id] = file;
      }
      if (loadPaidWorlds) for (const [world, items] of Object.entries(this.manifest.worlds || {})) {
        for (const [key, path] of Object.entries(items)) decor[world + "_" + key] = path;
      }
      await Promise.all([
        ...Object.entries(entries).map(async ([type,entry]) => {
          if (entry.paidWorld && !loadPaidWorlds) return;
          if (!PROPS[type] && !type.startsWith("crumb_")) return;
          try {
            const gltf = await this.loader.loadAsync(assetURL(entry.file));
            const geometry = bakeGLB(gltf.scene,type,entry);
            if (!geometry) return;
            if (type === "windmill" && gltf.scene.getObjectByName("sails")) this.windmillSource = gltf.scene;
            if (PROPS[type]) this.models[type] = geometry;
            else (this.variants ||= {})[type] = geometry;
            const mesh = this.meshes?.get(type);
            if (mesh) mesh.geometry = geometry;
            if (type === "windmill") this.mountWindmill();
          } catch (error) { console.warn("model",type,error.message); }
        }),
        ...Object.entries(decor).map(async ([id,file]) => {
          if (!file) return;
          try {
            const scene = (await this.loader.loadAsync(assetURL(file))).scene;
            if (id === "bistro") {
              const board = await new THREE.TextureLoader().loadAsync(assetURL(this.manifest.world1.bistro_board));
              board.flipY = false;
              board.colorSpace = THREE.SRGBColorSpace;
              scene.traverse(node => {
                if (node.isMesh && node.material.name === "board") {
                  node.material.vertexColors = false;
                  node.material.map = board;
                }
              });
            }
            this.decor[id] = scene;
          }
          catch (error) { console.warn("model",id,error.message); }
        }),
        this.setSkin(this.skin),
      ]);
      this.decorReady = true;
      this.mountScenery();
      if (this.nest && this.game) this.fillLayerScenery(this.game);
    } catch (error) { console.warn("models.json",error.message); }
  }

  async loadJourneyArt() {
    // The ordinary campaign and public web entry never decode these meshes.
    const manifest=await assets;
    const queue=Object.entries(manifest.journey || {});
    // Show the porcelain at the first intro, then decode later models while playing.
    const plate=queue.findIndex(([id])=>id==="scene_breakfast");
    if (plate>0) queue.unshift(...queue.splice(plate,1));
    const worker=async()=>{
      while(queue.length){
        const [id,file]=queue.shift();
        try {
          const {scene}=await this.loader.loadAsync(assetURL(file));
          if (/^(scene|edge)_/.test(id)) {
            this.decor[id]=scene;
            if ((id==="scene_breakfast" || id==="edge_breakfast") && this.game?.level.journey && this.game.stage===0)
              this.fillLayerScenery(this.game);
          } else {
            const geometry=bakeGLB(scene,id,{});
            if (!geometry) throw Error("empty model");
            if (PROPS[id]?.surface) projectGlobe(geometry,id);
            this.models[id]=geometry;
            const mesh=this.meshes?.get(id);
            if (mesh) mesh.geometry=geometry;
          }
        } catch(error) {console.warn("journey model",id,error.message);}
      }
    };
    await Promise.all([worker(),worker(),worker()]);
    if (this.game?.level.journey && this.nest && this.game.stage>0) this.fillLayerScenery(this.game);
  }

  async setSkin(id) {
    this.skin = id;
    if (!this.manifest) return;
    if (!this.manifest.skins?.[id]) {
      const standIn = buildRim(id);
      if (!standIn) return;
      this.skinModels.set(id,Promise.resolve(standIn));
    }
    if (!this.skinModels.has(id)) {
      this.skinModels.set(id,this.loader.loadAsync(assetURL(this.manifest.skins[id].model))
        .then(asset => asset.scene).catch(error => {
          console.warn("model",id,error.message);
          return null;
        }));
    }
    const skin = await this.skinModels.get(id);
    if (!skin || this.skin !== id || !this.holeGroup) return;
    this.mascot?.removeFromParent();
    this.mascot = skin.clone(true);
    this.holeGroup.add(this.mascot);
    // The baked eyes include static pupils. Keep the rim and lip from the
    // original skin and use the shared face rig for every rim.
    for (const name of ["eye_l","eye_r","brow_l","brow_r"]) {
      this.mascot.getObjectByName(name)?.removeFromParent();
    }
    this.mascotLip = this.mascot.getObjectByName("lip");
    this.rim.visible = false;
  }

  propIcon(id) {
    this.propIcons ||= new Map();
    if (this.propIcons.has(id)) return this.propIcons.get(id);
    const geometry = this.geometry(id);
    if (!geometry) return null;
    const size = 72;
    const target = new THREE.WebGLRenderTarget(size,size,{depthBuffer:true});
    target.texture.colorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight("#fff2dc",1.9);
    sun.position.set(-4,10,6);
    scene.add(sun,new THREE.HemisphereLight("#fff6e8","#b08a5a",1.6));
    geometry.computeBoundingBox();
    const box = geometry.boundingBox, extent = box.getSize(new THREE.Vector3());
    const material = new THREE.MeshLambertMaterial({vertexColors:true});
    const prop = new THREE.Mesh(geometry,material);
    prop.scale.setScalar(1/Math.max(extent.x,extent.y,extent.z));
    prop.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-prop.scale.x);
    scene.add(prop);
    const camera = new THREE.OrthographicCamera(-.8,.8,.8,-.8,.1,20);
    camera.position.set(.5,2.1,1.6);
    camera.lookAt(0,0,0);
    const renderer = this.renderer, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    const pixels = new Uint8Array(size*size*4);
    try {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0,0);
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
    } finally {
      renderer.setRenderTarget(null);
      renderer.setClearColor(clear,alpha);
      target.dispose();
      material.dispose();
    }
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d"), image = context.createImageData(size,size);
    for (let y=0; y<size; y++) {
      const row = (size-y-1)*size*4;
      image.data.set(pixels.subarray(row,row+size*4),y*size*4);
    }
    context.putImageData(image,0,0);
    const url = canvas.toDataURL();
    this.propIcons.set(id,url);
    return url;
  }

  setFace(id, visible) { this.mascotFace.set(id,visible); }

  mountWindmill() {
    if (!this.windmillSource || !this.meshes?.has("windmill") || this.windmill) return;
    this.windmill = this.windmillSource.clone(true);
    this.sails = this.windmill.getObjectByName("sails");
    this.windmill.visible = false;
    this.root.add(this.windmill);
    this.meshes.get("windmill").visible = false;
  }

  mountScenery() {
    if (!this.root || this.scenery || this.nest) return;
    const { id,town,counter,world,night,pools } = this.game.level, table = this.nest || this.game.level.table;
    this.scenery = new THREE.Group();
    this.world.add(this.scenery);
    const mount = (id,parent = this.scenery, stencil = false) => {
      const model = this.decor[id]?.clone(true);
      if (!model) return null;
      model.traverse(node => {
        if (!node.isMesh) return;
        node.receiveShadow = true;
        if (stencil) {
          node.material = world || BAKERY_FINISHES.has(id)
            ? new THREE.MeshLambertMaterial({ vertexColors:true }) : node.material.clone();
          this.sceneryMaterials.add(node.material);
          Object.assign(node.material,{stencilWrite:true,stencilRef:1,
            stencilFunc:THREE.NotEqualStencilFunc,stencilFail:THREE.KeepStencilOp,
            stencilZFail:THREE.KeepStencilOp,stencilZPass:THREE.KeepStencilOp});
        }
      });
      parent.add(model);
      return model;
    };
    if (world) {
      this.counter = night && !pools && world === "ridge" ? mount("ridge_counter_night",this.scenery,true) : null;
      this.counter ||= mount(world + "_counter",this.scenery,true);
      // Lantern tables paint their own light, so darken the plain counter.
      if (pools) this.counter?.traverse(node => { if (node.isMesh) node.material.color.set("#8f7788"); });
      this.counter?.scale.set(table.w/8,1,table.h/12);
      if (this.counter) {
        this.counterSides.visible = false;
        this.tableSurface.visible = false;
        if (this.lip) this.lip.visible = false;
      }
      if (town) {
        this.board = mount(world + "_board",this.scenery,true);
        this.miniCounter = mount(world + "_counter",this.scenery,true);
        this.miniCounter?.position.set(TH.TOWN_BAKERY.x,.038,TH.TOWN_BAKERY.y);
        this.miniCounter?.scale.setScalar(TH.TOWN_BAKERY.scale);
        if (this.board) this.townFallback.visible = false;
      }
      return;
    }
    this.bistro = counter === "bistro" ? mount("bistro",this.scenery,true) : null;
    this.counter = this.bistro || mount("counter");
    this.counter?.scale.set(table.w/9,1,table.h/(this.bistro ? 15 : 14));
    if (this.counter) this.counterSides.visible = false;
    if (!this.bistro) {
      const surface = mount(BAKERY_SURFACE[id] || "maple",this.tableSurface,true);
      if (surface) {
        surface.scale.set(table.w/8,1,table.h/12);
        this.counterFloor.visible = false;
      }
    }
    if (!town) return;
    this.board = mount("board",this.scenery,true);
    this.delivery = mount("delivery",this.scenery,true);
    this.shop = mount("shop");
    const bakery = TH.TOWN_BAKERY;
    this.shop?.position.set(bakery.x,.002,bakery.y - .38);
    this.shop?.scale.setScalar(.34);
    if (this.board) this.townFallback.visible = false;
    this.miniCounter = mount("counter");
    this.miniCounter?.position.set(bakery.x,.27,bakery.y);
    this.miniCounter?.scale.setScalar(bakery.scale);
  }

  geometry(type) {
    if (this.variants?.[type]) return this.variants[type];
    if (type === "crumb_b" || type === "crumb_c") return this.geometry("crumb");
    if (this.models[type]) return this.models[type];
    if (!this.geoms.has(type)) {
      const geometry = type === "float_crate" ? this.geometry("crate").clone().scale(.733,.578,.667) : buildGeometry(type);
      this.geoms.set(type,geometry);
    }
    return this.geoms.get(type);
  }

  disposeTable() {
    if (!this.root) return;
    // Loaded GLBs and the eye rig are reused on the next table.
    this.scenery?.removeFromParent();
    this.windmill?.removeFromParent();
    this.mascot?.removeFromParent();
    this.mascotFace.root.removeFromParent();
    for (const material of this.sceneryMaterials) material.dispose();
    for (const mesh of this.meshes.values()) {
      mesh.dispose();
      mesh.material.dispose();
      mesh.removeFromParent();
    }
    const geometries = new Set(), materials = new Set();
    this.root.traverse(node => {
      if (!node.isMesh) return;
      if (node.isInstancedMesh) node.dispose();
      geometries.add(node.geometry);
      materials.add(node.material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const [id,geometry] of this.geoms) if (PROPS[id]?.study) {
      geometry.dispose();
      this.geoms.delete(id);
    }
    this.root.removeFromParent();
  }

  // Build the scene for a new game.
  build(game) {
    this.disposeTable();
    this.biteFlash = 0;
    this.pulse = this.gulp = 0;
    this.game = game;
    if (game.level.journey) this.journeyArtReady ??= this.loadJourneyArt();
    this.bistro = null;
    this.scenery = this.mascot = this.windmill = this.counter = this.board = this.delivery = this.shop = this.miniCounter = null;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    const L = game.level, shadows = TIERS[this.tier].shadows;
    this.groundMats = [];
    this.sceneryMaterials = new Set();

    // Stencil: the hole disc marks its pixels, and the table skips them.
    const ground = (color) => {
      const m = new THREE.MeshLambertMaterial({ color, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
        stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp });
      this.groundMats.push(m);
      return m;
    };
    const plane = (w, h, mat, y = 0, parent = this.root) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    const sides = (w, h, color, y0 = 0, depth = 1.2, parent = this.root) => {
      const mat = new THREE.MeshLambertMaterial({ color });
      for (const [sx, sz, rw, ry] of [[0, h / 2, w, 0], [0, -h / 2, w, Math.PI], [w / 2, 0, h, Math.PI / 2], [-w / 2, 0, h, -Math.PI / 2]]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(rw, depth), mat);
        m.position.set(sx, y0 - depth / 2, sz); m.rotation.y = ry;
        parent.add(m);
      }
    };
    // A layered table starts on a small board; the usual scenery is the place around it.
    const nest = L.layers?.[0] || null;
    this.nest = nest;
    const W = L.table.w, H = L.table.h;
    this.world = new THREE.Group();
    this.root.add(this.world);
    this.counterSides = new THREE.Group();
    this.tabletop = new THREE.Group();
    this.tableSurface = new THREE.Group();
    this.tabletop.add(this.tableSurface);
    this.townFallback = new THREE.Group();
    this.world.add(this.counterSides,this.tabletop,this.townFallback);
    const harbour = L.world === "harbour", ridge = L.world === "ridge";
    const wood = harbour ? "#c6a477" : ridge ? "#df9b69" : "#e2bf8f";
    for (const prop of game.drifters || []) {
      const { x,y,width } = prop.drift;
      const lane = new THREE.Shape();
      const half = width + .29;
      lane.moveTo(-half,-.27);
      lane.lineTo(half,-.27);
      lane.quadraticCurveTo(half+.32,0,half,.27);
      lane.lineTo(-half,.27);
      lane.quadraticCurveTo(-half-.32,0,-half,-.27);
      const water = new THREE.Mesh(new THREE.ShapeGeometry(lane,6).rotateX(-Math.PI/2),ground("#7eb4ac"));
      water.position.set(x,.012,y);
      this.tabletop.add(water);
      if (L.id === "harbour-tide" || prop.cargo) {
        for (const side of [-1,1]) {
          const arrow = new THREE.Shape();
          arrow.moveTo(0,-.16);
          arrow.lineTo(side*.25,0);
          arrow.lineTo(0,.16);
          arrow.closePath();
          const marker = new THREE.Mesh(new THREE.ShapeGeometry(arrow).rotateX(-Math.PI/2),ground("#e7f6ee"));
          marker.position.set(x + side*(width + .08),.016,y);
          this.tabletop.add(marker);
        }
      }
    }
    if (L.docks) for (const side of [-1,1]) {
      // A loading dock down each side, where the crates turn round.
      plane(.9,H,ground("#8d6a4b"),.004,this.tabletop).position.x = side*(W/2 - .45);
      for (let y = -H/2 + .5; y < H/2; y += 1) plane(.86,.9,ground("#b08a63"),.006,this.tabletop).position.set(side*(W/2 - .45),.006,y);
    }
    this.honeyMarks = (game.honey || []).map(patch => {
      const group = new THREE.Group();
      const shape = new THREE.Shape();
      for (let i = 0; i < 40; i++) {
        const angle = i * Math.PI / 20;
        const radius = patch.r * (1 + .027 * Math.sin(angle * 5) + .018 * Math.cos(angle * 8));
        shape[i === 0 ? "moveTo" : "lineTo"](radius * Math.cos(angle),radius * Math.sin(angle));
      }
      shape.closePath();
      const pool = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI/2),ground("#b27137"));
      group.add(pool);
      const gloss = new THREE.CircleGeometry(1,18).rotateX(-Math.PI/2);
      const highlight = ground("#ebbb70");
      for (const [x,z,w,d] of [[-.28,-.29,.36,.12],[.17,-.35,.16,.06]]) {
        const glint = new THREE.Mesh(gloss,highlight);
        glint.position.set(patch.r*x,.002,patch.r*z);
        glint.scale.set(patch.r*w,1,patch.r*d);
        group.add(glint);
      }
      group.position.set(patch.x,.014,patch.y);
      this.tabletop.add(group);
      return group;
    });
    if (L.town) {
      const TW = L.town.w, TH2 = L.town.h;
      plane(TW, TH2, ground(harbour ? "#70b6bd" : ridge ? "#d9a06c" : "#9ccf6e"), -0.02,this.townFallback);
      if (harbour) plane(TW * .62, TH2, ground("#c29d72"), -.018,this.townFallback).position.x = 3;
      if (ridge) plane(TW*.64, TH2*.68, ground("#c68b58"),-.018,this.townFallback).position.set(0,-.018,1);
      sides(TW, TH2, "#7a5a3a", -0.02, 2,this.townFallback);
      plane(2.2, TH2, ground("#e9d3a1"), -0.015,this.townFallback).position.x = 0;
      plane(TW, 2.2, ground("#e9d3a1"), -0.014,this.townFallback).position.z = -11;
      plane(TW, 2.2, ground("#e9d3a1"), -0.014,this.townFallback).position.z = 11;
      this.counterFloor = plane(W,H,ground(L.world ? wood : "#d9b48a"),0,this.tableSurface);
      if (L.world) sides(W,H,harbour ? "#59868b" : "#a55e38",0,1.2,this.counterSides);
      // The counter's lip, lifted away when the town opens.
      this.lip = new THREE.Group();
      const lipMat = new THREE.MeshLambertMaterial({ color: "#8a5a33" });
      for (const [x, z, w, d] of [[0, -H / 2 - 0.1, W + 0.4, 0.2], [0, H / 2 + 0.1, W + 0.4, 0.2], [-W / 2 - 0.1, 0, 0.2, H], [W / 2 + 0.1, 0, 0.2, H]]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), lipMat);
        m.position.set(x, 0.17, z); m.castShadow = shadows;
        this.lip.add(m);
      }
      this.root.add(this.lip);
      this.scene.background.set("#cfe8f5"); this.scene.fog.color.set("#cfe8f5");
    } else {
      this.counterFloor = plane(W,H,ground(wood),0,this.tableSurface);
      sides(W,H,"#8a5a33",0,1.2,this.counterSides);
      this.lip = null;
      this.scene.background.set("#f6e3c8"); this.scene.fog.color.set("#f6e3c8");
    }
    if (L.id === "bakery-two-trays") {
      // Thin painted liners leave the collision surface flat.
      for (const [x,color,edge] of [[-2.04,"#f2c1b5","#aa5259"],[2.04,"#e8cb99","#94643d"]]) {
        plane(2.82,6.3,ground(edge),.004,this.tableSurface).position.set(x,.004,-.45);
        plane(2.7,6.18,ground(color),.006,this.tableSurface).position.set(x,.006,-.45);
        plane(2.56,.035,ground(edge),.008,this.tableSurface).position.set(x,.008,2.52);
        plane(2.56,.035,ground(edge),.008,this.tableSurface).position.set(x,.008,-3.42);
      }
    }
    if (L.id === "ridge-stack") {
      for (const y of [-2.1,-3.45]) {
        const marker = new THREE.Mesh(new THREE.RingGeometry(.46,.55,24).rotateX(-Math.PI/2),ground("#fff0b9"));
        marker.position.set(y === -2.1 ? .15 : 0,.022,y);
        this.tabletop.add(marker);
      }
    }
    if (L.night) {
      this.scene.background.set("#6f566a"); this.scene.fog.color.set("#6f566a");
      // Warm pools with a lantern at each side, brightest in the middle.
      for (const [x,y,r] of L.pools || []) for (const [k,opacity] of [[1,.16],[.8,.18],[.55,.2]]) {
        const light = ground("#ffd27a");
        light.transparent = true; light.opacity = opacity; light.depthWrite = false;
        const pool = new THREE.Mesh(new THREE.CircleGeometry(r*k,36).rotateX(-Math.PI/2),light);
        pool.position.set(x,.012 + (1-k)*.006,y);
        this.tabletop.add(pool);
      }
      const lamps = L.pools ? L.pools.map(([x,y,r]) => [x + Math.sign(x)*r,y]) :
        [-3.5,3.5].flatMap(x => [-4.9,0,4.9].map(z => [x,z]));
      for (const [x,z] of lamps) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),
          new THREE.MeshBasicMaterial({color:"#ffd590"}));
        lamp.position.set(x,.4,z);
        this.root.add(lamp);
      }
    }
    if (L.world === "ridge") {
      this.boostWake = new THREE.Mesh(new THREE.PlaneGeometry(1,1),
        new THREE.MeshBasicMaterial({color:"#eb7a39",transparent:true,depthWrite:false,opacity:.24}));
      this.boostWake.rotation.x = -Math.PI/2;
      this.boostWake.visible = false;
      this.root.add(this.boostWake);
    } else this.boostWake = null;
    this.gangway = this.cakeTrolley = null;
    this.signals = [];
    this.cartWheels = [];
    this.rafts = [];
    if (L.ferry) {
      // Two pontoons cradle each loaded crate. A wake trails the travelling end only.
      const float = new THREE.CylinderGeometry(.083,.083,.78,8).rotateZ(Math.PI/2);
      const hull = new THREE.MeshLambertMaterial({color:"#ee632f"});
      const stripe = new THREE.MeshLambertMaterial({color:"#fff1b4"});
      const band = new THREE.CylinderGeometry(.088,.088,.095,8).rotateZ(Math.PI/2);
      const foam = ground("#fffbe2");
      for (const p of game.drifters) {
        const raft = new THREE.Group(), wake = new THREE.Group();
        for (const side of [-1,1]) {
          const tube = new THREE.Mesh(float,hull);
          tube.position.set(0,.085,side*.315);
          raft.add(tube);
          for (const x of [-.245,.245]) {
            const belt = new THREE.Mesh(band,stripe);
            belt.position.x = x;
            tube.add(belt);
          }
          const ripple = plane(.42,.055,foam,.021,wake);
          ripple.position.set(-.56,.021,.35*side);
          ripple.rotation.z = side*.4;
        }
        raft.add(wake);
        this.root.add(raft);
        this.rafts.push({p,raft,wake});
      }
    }
    if (L.bridge) {
      // Pivot at the near bank. The clear strip matches the width used by the physics.
      const bridge = this.gangway = new THREE.Group();
      bridge.position.set(0,.028,1.55);
      for (let i=0;i<12;i++) {
        const plank = plane(1.3,.248,ground(i%2 ? "#efcc8c" : "#d79b59"),0,bridge);
        plank.position.z = -(i+.5)*3.1/12;
      }
      for (const side of [-1,1]) plane(.055,3.1,ground("#186764"),.005,bridge).position.set(.61*side,.006,-1.55);
      this.tabletop.add(bridge);
    }
    if (L.cart) {
      const path = L.cart;
      const track = new THREE.Mesh(new THREE.RingGeometry(.96,1,64).rotateX(-Math.PI/2),ground("#915639"));
      track.scale.set(path.span,1,path.rise);
      track.position.set(path.x,.01,path.y);
      this.tabletop.add(track);
      for (const side of [-1,1]) {
        for (let i=-1;i<=1;i++) plane(.12,.66,ground("#fff0be"),.014,this.tabletop).position.set(path.x+path.span*side+i*.2,.014,path.y);
      }
      if (L.prop === "cake") {
        const base = this.cakeTrolley = new THREE.Group();
        const board = new THREE.Mesh(new THREE.BoxGeometry(1.54,.09,1.4),new THREE.MeshLambertMaterial({color:"#43817b"}));
        board.position.y = .23;
        base.add(board);
        const trim = new THREE.MeshLambertMaterial({color:"#ffca55"});
        const enamel = new THREE.MeshLambertMaterial({color:"#d85047"});
        const lip = new THREE.Mesh(new THREE.BoxGeometry(1.58,.045,1.44),trim);
        lip.position.y = .25;
        base.add(lip);
        // The raised handle marks the back when the cart waits at a stop.
        for (const side of [-1,1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(.043,.043,.62,8),trim);
          post.position.set(side*.54,.54,-.68);
          base.add(post);
        }
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(.068,.068,1.22,10).rotateZ(Math.PI/2),enamel);
        grip.position.set(0,.85,-.68);
        base.add(grip);
        const hub = new THREE.CylinderGeometry(.102,.102,.16,10).rotateZ(Math.PI/2);
        const spoke = new THREE.BoxGeometry(.17,.042,.18);
        for (const x of [-.6,.6]) for (const z of [-.48,.48]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.14,12).rotateZ(Math.PI/2),
            new THREE.MeshLambertMaterial({color:"#653938"}));
          wheel.position.set(x,.16,z);
          wheel.add(new THREE.Mesh(hub,trim),new THREE.Mesh(spoke,enamel));
          this.cartWheels.push(wheel);
          base.add(wheel);
        }
        this.root.add(base);
      }
    }
    if (L.parent) for (const p of game.props) {
      if (!(p === game.cart || L.linked && p.type === "soda" || L.bridge && p.type === "ships_bell")) continue;
      const radius = p.t.reachR + .05;
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius,radius+.08,36).rotateX(-Math.PI/2),ground("#fff4a7"));
      this.signals.push({p,ring});
      this.tabletop.add(ring);
    }
    this.tray = this.prizeRing = null;
    if (L.tray) {
      const ring = this.prizeRing = new THREE.Mesh(new THREE.RingGeometry(.5,.56,48),ground("#fff3a6"));
      ring.rotation.x = -Math.PI/2;
      this.root.add(ring);
      this.prize = game.props.find(p => p.type === L.prop);
      const hinge = this.tray = new THREE.Group();
      hinge.position.set(L.tray.x-.72,.04,L.tray.y);
      this.root.add(hinge);
      const rail = (w,h,d,x,y,z,color) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),ground(color));
        mesh.position.set(x,y,z);
        hinge.add(mesh);
      };
      rail(1.44,.07,2,.72,0,0,"#287979");
      rail(1.34,.02,1.86,.72,.04,0,"#ffda95");
      for (const side of [-1,1]) rail(1.44,.13,.065,.72,.06,side*.97,"#236366");
      rail(.08,.14,2,1.4,.06,0,"#236366");
      // Directional marks point from the open lip into the landing strip.
      for (const z of [-.55,0,.55]) {
        const mark = new THREE.Mesh(new THREE.CircleGeometry(.15,3),ground("#287979"));
        mark.rotation.set(-Math.PI/2,0,Math.PI);
        mark.position.set(hinge.position.x-.25,.012,L.tray.y+z);
        this.root.add(mark);
      }
    }
    // Christmas Eve: moonlight from above, firelight from the side.
    const eve = Boolean(L.christmas);
    this.sky.color.set(eve ? "#b9c8f2" : "#fff6e8");
    this.sky.groundColor.set(eve ? "#6b4433" : "#b08a5a");
    this.sky.intensity = eve ? 1.25 : 1.6;
    this.sun.color.set(eve ? "#ffc283" : "#fff2dc");
    if (eve) { this.scene.background.set("#1d2745"); this.scene.fog.color.set("#1d2745"); }
    this.scene.fog.near = 20; this.scene.fog.far = L.town ? 90 : 45;

    // The hole: stencil disc, pit and rim with the mascot's eyes.
    this.holeMask = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false,
      stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
    this.holeMask.rotation.x = -Math.PI / 2; this.holeMask.renderOrder = -10;
    const pitGeo = new THREE.CylinderGeometry(1, 0.85, 1, 48, 6, true);
    const pc = new Float32Array(pitGeo.attributes.position.count * 3);
    for (let i = 0; i < pitGeo.attributes.position.count; i++) {
      const y = pitGeo.attributes.position.getY(i) + 0.5, c = 0.02 + 0.2 * y * y;
      pc[i * 3] = c * 1.0; pc[i * 3 + 1] = c * 0.62; pc[i * 3 + 2] = c * 0.45;
    }
    pitGeo.setAttribute("color", new THREE.BufferAttribute(pc, 3));
    this.pit = new THREE.Mesh(pitGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
    this.pitFloor = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: "#050302" }));
    this.pitFloor.rotation.x = -Math.PI / 2;
    this.rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 8, 64), new THREE.MeshLambertMaterial({ color: "#3a2416" }));
    this.rim.rotation.x = Math.PI / 2;
    this.next = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 64), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5, depthWrite: false }));
    this.next.rotation.x = -Math.PI / 2;
    this.biteCue = new THREE.Mesh(new THREE.RingGeometry(.97,1.08,48).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({color:BITE_RIM,transparent:true,depthWrite:false}));
    this.biteCue.position.y = .025;
    this.biteCue.visible = false;
    this.mascotFace.reset();
    this.mascotLip = null;
    this.faceGrew = false;
    this.holeGroup = new THREE.Group();
    this.holeGroup.add(this.holeMask, this.pit, this.pitFloor, this.rim, this.next, this.biteCue, this.mascotFace.root);
    this.root.add(this.holeGroup);

    // Props: one instanced mesh per type.
    this.meshes = new Map();
    this.keys = game.props.map(p => p.type === "crumb" ? ["crumb","crumb_b","crumb_c"][p.i%3] : p.type);
    this.prepareProps(game);
    this.fitMarks = new THREE.InstancedMesh(
      new THREE.RingGeometry(.91,1,12,1,Math.PI * 1.22,Math.PI * .56).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({color:"#327c60",transparent:true,depthWrite:false}),FIT_MARK_LIMIT);
    this.fitMarks.frustumCulled = false;
    this.fitMarks.count = 0;
    // Shows how far a power-up reaches, and blinks as it runs out.
    this.powerRing = new THREE.Mesh(new THREE.RingGeometry(.955,1,48).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({transparent:true,depthWrite:false}));
    this.powerRing.position.y = .03;
    this.powerRing.visible = false;
    this.root.add(this.powerRing);
    this.root.add(this.fitMarks);
    this.buildNest(game);
    if (!this.nest) for (const toy of game.toys) this.drawToyPath(toy,this.root,this.groundMats);
    this.buildBlobs(game);
    this.waves = [];
    if (this.decorReady) this.mountScenery();
    this.mountWindmill();
    void this.setSkin(this.skin);
    this.camH = this.cameraHeight(game.hole.r);
    this.camX = game.hole.x; this.camZ = game.hole.y;
    if (L.parent && this.wide) { this.camH = L.tray ? 10.7 : 11.95; this.camX = .52; this.camZ = 0; }

    // The atlas and globe normally introduce new GPU programs mid-reveal.
    // Prime just those variants during the full journey intro. Some mobile
    // drivers defer pipeline creation until the first draw, even after compile().
    this.activity=game.level.journey ? activity(game) : null;
    if(this.activity)this.root.add(this.activity.mesh);
    this.journeyPrimer = null;
    this.halos=null;
    if (game.level.journey && game.layers.some(layer=>layer.sky)) {
      const group = new THREE.Group();
      this.halos=makeHalos();
      this.root.add(this.halos);
      const white = new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);
      white.colorSpace = THREE.SRGBColorSpace;
      white.needsUpdate = true;
      const plane = new THREE.PlaneGeometry(1,1);
      const floor = new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map:white,
        stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc}));
      const globe = new THREE.InstancedMesh(plane,new THREE.MeshLambertMaterial({map:white}),1);
      // Outside the clip volume. Retain material references until the table
      // is disposed so the program cache survives the approach to Earth.
      group.position.set(0,-10000,0);
      floor.frustumCulled = globe.frustumCulled = false;
      // Orbit also shows Earth as a single souvenir. Three compiles a
      // different vertex program for this mesh than for instanced globes.
      const souvenir=new THREE.Mesh(plane,globe.material.clone());
      souvenir.frustumCulled=false;
      group.add(floor,globe,souvenir);
      this.root.add(group);
      this.journeyPrimer = group;
      floor.material.addEventListener("dispose",()=>white.dispose());
    }

    // Compile every shader now, so the first swallow does not hitch.
    this.renderer.compile(this.scene, this.camera);
  }

  prepareProps(game) {
    const counts = {}, shadows = TIERS[this.tier].shadows;
    // Spread the next set of procedural meshes over separate frames. Prepare
    // two areas ahead because the next area's instances already exist.
    this.prewarm = game.level.journey ? [...new Set(game.props.filter(p =>
      p.stage===game.stage+2 && p.t.study && !this.models[p.type] && !this.geoms.has(p.type)).map(p=>p.type))] : [];

    this.keys.forEach((type,i) => {
      const p=game.props[i];
      if (game.level.journey && (p.stage>game.stage+1 ||
          (p.stage<game.stage-1 && !p.packed))) return;
      counts[type]=(counts[type] || 0)+1;
    });
    for (const [type,mesh] of this.meshes) {
      if (counts[type] && mesh.instanceMatrix.count>=counts[type]) {
        mesh.count=0;
        continue;
      }
      mesh.removeFromParent();
      mesh.dispose();
      mesh.material.dispose();
      if (!counts[type] && PROPS[type]?.study) {
        this.geoms.get(type)?.dispose();
        this.geoms.delete(type);
      }
      this.meshes.delete(type);
    }
    const color = new THREE.Color();
    for (const type of Object.keys(counts)) {
      if (this.meshes.has(type)) continue;
      const golden = PROPS[type]?.special === "golden";
      const mat = golden
        ? new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.25, emissive: "#b07a00", emissiveIntensity: 0.55 })
        : new THREE.MeshLambertMaterial({ vertexColors: true });
      const geometry=this.geometry(type);
      if (PROPS[type]?.surface) {
        applyGlobeMap(geometry,type,mat);
      }
      const mesh = new THREE.InstancedMesh(geometry, mat, counts[type]);
      mesh.frustumCulled = false;
      mesh.castShadow = shadows; mesh.receiveShadow = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      this.meshes.set(type, mesh);
      this.root.add(mesh);
    }
    this.slot = game.props.map((p,i) => {
      const mesh = this.meshes.get(this.keys[i]);
      if (!mesh || (game.level.journey && (p.stage>game.stage+1 ||
          (p.stage<game.stage-1 && !p.packed)))) return -1;
      const k = mesh.count++;
      const tints = TINTS[p.type];
      if (tints) mesh.setColorAt(k, color.set(tints[(p.i * 7 + 3) % tints.length]));
      return k;
    });
    for (const m of this.meshes.values()) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  cameraHeight(r) { return CAMERA.base + r * CAMERA.perRadius; }

  fx(events) {
    for (const e of events) {
      if (e.type === "soda") this.wave(e.x, e.y, e.r, "#ffffff");
      if (e.type === "tier") { this.pulse = 1; this.faceGrew = true; }
      if (e.type === "stage") this.pulse = 1;
      if (e.type === "swallow") {
        this.gulp = 1;
        this.biteFlash = Math.max(this.biteFlash, e.orderItem || e.mass > .7 ? .8 : .24);
      }
    }
  }

  buildNest(game) {
    this.layerScenes = [];
    this.preparedStage = -1;
    if (!this.nest) return;
    this.layerScenes = [game.level,...game.layers].map(() => {
      const group = new THREE.Group();
      this.root.add(group);
      return {group,mats:[]};
    });
    this.layerModels = new Map(game.props.filter(p => p.t.special === "model").map(p => [p.stage-1,p]));
    this.fillLayerScenery(game);
  }

  fillLayerScenery(game, incremental = false) {
    const sources = {
      "bakery-counter":[["counter",9,14],["wedding",8,12]],
      "bakery-town":[["board",26,38],["delivery",26,38]],
      "harbour-town":[["harbour_board",26,38]],
      "ridge-town":[["ridge_board",26,38]],
    };
    [game.level,...game.layers].forEach((layer,index) => {
      const {group,mats} = this.layerScenes[index];
      if (game.level.journey && index > game.stage + 1) return;
      const old = index < game.stage && this.layerModels.get(index);
      const eaten = old && !old.alive && !old.packed && (old.stage<game.stage || !old.fall || game.time - old.fall.t0 >= FALL_TIME);
      if (incremental && !eaten && group.children.length) return;
      group.traverse(node => {
        if (node.userData.layerFallback) node.geometry.dispose();
      });
      for (const mat of mats) { mat.dispose(); this.sceneryMaterials.delete(mat); }
      group.clear();
      this.layerScenes[index].souvenir=null;
      mats.length = 0;
      if (eaten) return;
      const { w,h } = layer.table || layer;
      let mounted = false;
      const add = (key,width=w,depth=h) => {
        if (!this.decor[key]) return;
        const art = this.decor[key].clone(true);
        art.scale.set(w/width,1,h/depth);
        art.traverse(node => {
          if (!node.isMesh) return;
          const source = node.material;
          node.material = new THREE.MeshLambertMaterial({vertexColors:source.vertexColors,
            color:source.color, stencilWrite:true, stencilRef:1, stencilFunc:THREE.NotEqualStencilFunc});
          this.sceneryMaterials.add(node.material);
          node.receiveShadow = true;
          mats.push(node.material);
        });
        group.add(art);
        mounted = true;
        return art;
      };
      for (const args of sources[layer.art] || [[layer.art]]) add(...args);
      const crafted=game.level.journey && add("scene_"+layer.art);
      if (game.level.journey) add("edge_"+layer.art);
      if (game.level.journey && index>=5 && index<game.layers.length) {
        const icon=index===5 ? "clock_tower" : "cosmos_"+(index-6)+"_3";
        // Rounded miniature plinths use the same art as the prize just eaten.
        // No extra physics bodies, and the original rectangular fit is retained.
        const stamp=new THREE.Group();
        const trim=drawStudy(({disc,ring})=>{
          disc(8.9,.46,"#713b35",0,.06,0,48);
          disc(8.69,.42,"#e69a35",0,.33,0,48);
          disc(8.3,.24,index<10?"#207c79":"#253764",0,.55,0,48);
          ring(8.04,.16,"#fff1ab",0,.71,0,0);
          for(let n=0;n<20;n++){
            const a=n*Math.PI/10;
            disc(n%5?.15:.35,.14,"#ffdc75",7.46*Math.sin(a),.73,7.46*Math.cos(a),8);
          }
        });
        const enamel=new THREE.MeshLambertMaterial({vertexColors:true});
        const base=new THREE.Mesh(trim,enamel);
        base.userData.layerFallback=true;
        stamp.add(base);
        const prize=new THREE.Mesh(this.geometry(icon).clone(),enamel);
        if(PROPS[icon]?.surface){
          prize.material=enamel.clone();
          applyGlobeMap(prize.geometry,icon,prize.material);
          mats.push(prize.material);
        }
        prize.userData.layerFallback=true;
        prize.scale.setScalar(index===5?3.32:4.8);
        prize.position.y=.77;
        stamp.add(prize);
        stamp.visible=false;
        this.layerScenes[index].souvenir=stamp;
        group.add(stamp);
        mats.push(enamel);
      }
      if (layer.sky) {
        // Decode the next sky asynchronously. A cold checkpoint starts on midnight blue.
        const mat = new THREE.MeshBasicMaterial({color:0x101630,stencilWrite:true,stencilRef:1,
          stencilFunc:THREE.NotEqualStencilFunc});
        let retired=false;
        const map=new THREE.TextureLoader().load(assetURL(layer.sky), texture=>{
          if (retired) return;
          texture.colorSpace=THREE.SRGBColorSpace;
          texture.generateMipmaps=false;
          texture.minFilter=THREE.LinearFilter;
          mat.map=texture;
          mat.color.set(0xffffff);
          mat.needsUpdate=true;
        });
        mat.addEventListener("dispose",()=>{retired=true;map.dispose();});
        const floor=new THREE.Mesh(new THREE.PlaneGeometry(w,h).rotateX(-Math.PI/2),mat);
        floor.userData.layerFallback=true;
        mats.push(mat);
        group.add(floor);
        return;
      }
      const standIn = crafted ? null : layer.draw ? drawStudy(layer.draw) : !mounted && buildPlace(layer.art);
      if (standIn) {
        const mat = new THREE.MeshLambertMaterial({vertexColors:true,stencilWrite:true,stencilRef:1,
          stencilFunc:THREE.NotEqualStencilFunc});
        const place = new THREE.Mesh(standIn,mat);
        place.receiveShadow = true;
        place.userData.layerFallback = true;
        group.add(place);
        mats.push(mat);
      } else if (!mounted) {
        const mat = new THREE.MeshLambertMaterial({color:"#e2bf8f",stencilWrite:true,stencilRef:1,
          stencilFunc:THREE.NotEqualStencilFunc});
        const floor = new THREE.Mesh(new THREE.BoxGeometry(w,.25,h),mat);
        floor.position.y = -.125;
        floor.userData.layerFallback = true;
        group.add(floor);
        mats.push(mat);
      }
      for (const toy of game.toys.filter(toy => toy.stage === index)) this.drawToyPath(toy,group,mats);
      if (layer.oven) {
        const oven = add("scenery_oven_mouth");
        if (oven) oven.position.z = -h/2 + .12;
      }
    });
  }

  drawToyPath(toy,group,mats) {
    const {x,y,span,rise} = toy.toy;
    const mat = new THREE.MeshLambertMaterial({color:"#c99a6d",stencilWrite:true,
      stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc});
    const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(.035,8).rotateX(-Math.PI/2),mat,16);
    for (let i=0; i<16; i++) {
      const phase = i*Math.PI/8;
      dots.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x+Math.sin(phase)*span,.021,y+Math.cos(phase)*rise));
    }
    dots.userData.layerFallback = true;
    group.add(dots);
    mats.push(mat);
  }

  updateLayerScenery(game,now,h,open) {
    const stage = game.stage;
    if (game.level.journey && (stage !== this.preparedStage || this.releaseAt <= now)) {
      if (this.preparedStage >= 0 && stage !== this.preparedStage) this.prepareProps(game);
      this.fillLayerScenery(game,true);
      const backdrop = stage >= 10 ? "#101630" : stage >= 7 ? "#318ca9" : stage===6 ? "#689549" : "#f6e3c8";
      this.scene.background.set(backdrop);
      this.scene.fog.color.set(backdrop);
      this.preparedStage = stage;
      this.releaseAt = Infinity;
    }
    const at = game.layers[stage-1]?.at;
    const k = at ? Math.pow(1/at.scale,1-open) : 1;
    const sx = at ? -at.x*k*(1-open) : 0, sz = at ? -at.y*k*(1-open) : 0;
    if (game.slide && open < 1) {
      h = {...h,x:THREE.MathUtils.lerp(game.slide.x,h.x,open),y:THREE.MathUtils.lerp(game.slide.y,h.y,open),
        r:THREE.MathUtils.lerp(game.slide.r ?? h.r,h.r,open)};
    }
    for (let index=this.layerScenes.length-1; index>=0; index--) {
      const {group,mats} = this.layerScenes[index];
      const model = this.layerModels.get(index);
      // A bite belongs to the board it fell through. The next board has a
      // different origin, so replaying that fall there leaves an edge on the hole.
      const falling=model?.fall && now-model.fall.t0<FALL_TIME &&
        (!game.level.journey || model.stage===stage);
      if (game.level.journey && falling && group.children.length) {
        this.releaseAt = Math.min(this.releaseAt,model.fall.t0 + FALL_TIME);
      }
      const souvenir=this.layerScenes[index].souvenir;
      if(souvenir){
        const reveal=index<stage ? (index===stage-1 ? THREE.MathUtils.smoothstep(open,.58,.94) : 1) : 0;
        souvenir.visible=reveal>0;
        const height=index===5?1.38:1;
        souvenir.scale.set(height,Math.max(.001,reveal)*height,height);
        for (const child of group.children) {
          if(child===souvenir) continue;
          child.visible=reveal<1;
          child.scale.setScalar(Math.max(.001,1-reveal));
        }
      }
      const parent = this.layerScenes[index+1]?.group;
      const scale = game.layers[index]?.at.scale;
      group.rotation.set(0,0,0);
      group.visible = index===stage ||
        (index<stage && (model?.alive || model?.packed && parent?.visible || falling));
      if (index===stage) {
        group.position.set(sx,-.35*(1-open),sz);
        group.scale.setScalar(k);
      } else if (index===stage-1 && open<1) {
        group.position.set(at.x*open*k,.105*open,at.y*open*k);
        group.scale.setScalar(at.scale*k);
      } else if (group.visible) {
        const previous = model.packed || model;
        group.position.set(previous.x,.35*scale,previous.y);
        group.rotation.y = -previous.a;
        group.scale.setScalar(scale);
        if (model.packed) {
          group.position.applyMatrix4(parent.matrix);
          group.rotation.y += parent.rotation.y;
          group.scale.multiplyScalar(parent.scale.x);
        }
      }
      for (const mat of mats) {
        mat.stencilFunc = index===stage || index===stage-1 && open<1
          ? THREE.NotEqualStencilFunc : THREE.AlwaysStencilFunc;
      }
      group.updateMatrix();
    }
    return {h,k,x:sx,z:sz,y:-.35*(1-open),open};
  }

  // Soft contact shadows for the tiers without a shadow map.
  buildBlobs(game) {
    if (!blobTexture) {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const ctx = c.getContext("2d"), fade = ctx.createRadialGradient(32,32,8,32,32,32);
      fade.addColorStop(0,"rgba(0,0,0,1)"); fade.addColorStop(.55,"rgba(0,0,0,.62)"); fade.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle = fade; ctx.fillRect(0,0,64,64);
      blobTexture = new THREE.CanvasTexture(c);
    }
    const geo = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ map:blobTexture, color:"#3b2112", transparent:true, opacity:.42, depthWrite:false,
      stencilWrite:true, stencilRef:1, stencilFunc:THREE.NotEqualStencilFunc });
    this.blobs = new THREE.InstancedMesh(geo,mat,game.props.length);
    this.blobs.frustumCulled = false;
    this.blobs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.root.add(this.blobs);
  }

  wave(x, z, r, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z);
    this.root.add(m);
    this.waves.push({ m, r, t: 0 });
  }

  // Draw one frame. `time` is game time, so falls replay identically.
  frame(game, dt, fitHintOpacity = 0, moving = true, showOrderIngredients = false, blend = 1, open = 1, exitTime = 0) {
    if (this.prewarm?.length && this.preparedStage===game.stage && open===1)
      this.geometry(this.prewarm.pop());
    const now = Math.max(0,game.time + exitTime - (1 - blend) * TH.STEP);
    if (this.tray) {
      const elapsed = game.tray.tipAt == null ? 0 : Math.max(0,now-game.tray.tipAt);
      const lift = Math.min(1,elapsed/game.level.tray.delay,Math.max(0,(1.05-elapsed)/.45));
      this.tray.rotation.z = .58 * lift;
      this.tray.updateMatrix();
    }
    let h = game.drawnHole(blend), nv = null;
    game.sync(blend);
    if (this.gangway) {
      const swing = game.bridgeAt == null ? 0 : Math.min(1,Math.max(0,(now-game.bridgeAt)/.45));
      this.gangway.rotation.y = (1-swing*swing*(3-2*swing))*Math.PI/2;
    }
    for (const {p,ring} of this.signals) {
      ring.visible = p.alive && !p.spent;
      ring.position.set(p.x,.022,p.y);
      ring.material.color.set(game.fits(p) ? "#65ffe0" : "#fff4a7");
    }
    for (const {p,raft,wake} of this.rafts) {
      raft.visible = p.alive && !p.hidden;
      if (!raft.visible) continue;
      raft.position.set(p.x,0,p.y);
      const speed = p.body.getLinearVelocity().x;
      wake.visible = !this.reduceMotion.matches && Math.abs(speed) > .15;
      wake.rotation.y = speed < 0 ? Math.PI : 0;
    }
    if (this.cakeTrolley) {
      const base = this.cakeTrolley, {x,y} = game.cart;
      const dx = x-base.position.x, dz = y-base.position.z;
      const travel = Math.hypot(dx,dz);
      if (base.userData.placed && travel > .00001) {
        base.rotation.y = Math.atan2(dx,dz);
        if (!this.reduceMotion.matches) for (const wheel of this.cartWheels) wheel.rotation.x += travel/.16;
      }
      base.userData.placed = true;
      this.cakeTrolley.visible = game.cart.alive;
      this.cakeTrolley.position.set(game.cart.x,0,game.cart.y);
    }
    if (this.prizeRing) {
      this.prizeRing.visible = this.prize.alive;
      this.prizeRing.position.set(this.prize.x,.014,this.prize.y);
      this.prizeRing.material.color.set(game.fits(this.prize) ? "#66fbd3" : "#fff3a6");
    }
    if (this.nest) {
      nv = this.updateLayerScenery(game,now,h,open);
      h = nv.h;
      this.activity?.update(game.stage,now,h,open,this.reduceMotion.matches);
    }
    const r = h.r;
    // Hole.
    this.holeGroup.position.set(h.x, 0, h.y);
    this.holeMask.scale.setScalar(r);
    this.holeMask.position.y = 0.003;
    const depth = Math.max(1.2, r * 3);
    this.pit.scale.set(r, depth, r); this.pit.position.y = -depth / 2 + 0.001;
    this.pitFloor.scale.setScalar(r * 0.85); this.pitFloor.position.y = -depth + 0.01;
    this.pulse = Math.max(0, (this.pulse || 0) - dt * 2.5);
    this.biteFlash = Math.max(0, this.biteFlash - dt * 4);
    const ring = this.reduceMotion.matches ? r : r * (1 + 0.06 * Math.sin(this.pulse * Math.PI));
    this.rim.scale.set(ring, ring, r * 1.4);
    this.rim.position.y = 0.01;
    this.rim.material.color.set(game.frenzy > 0 ? "#ff8a1f" : "#3a2416");
    if (this.pulse) this.rim.material.color.lerp(GROWTH_RIM, this.pulse * .85);
    else if (!this.reduceMotion.matches && this.biteFlash) this.rim.material.color.lerp(BITE_RIM, this.biteFlash);
    const cue = this.pulse || (!this.reduceMotion.matches ? this.biteFlash : 0);
    this.biteCue.visible = cue > 0;
    if (cue) {
      this.biteCue.scale.setScalar(r * 1.08);
      this.biteCue.material.opacity = cue;
      this.biteCue.material.color.copy(this.pulse ? GROWTH_RIM : BITE_RIM);
    }
    const power = game.power;
    this.powerRing.visible = Boolean(power) && (power.left > 1.5 || this.reduceMotion.matches || Math.floor(power.left * 8) % 2 === 0);
    if (power) {
      this.powerRing.position.x = h.x; this.powerRing.position.z = h.y;
      this.powerRing.scale.setScalar(power.type === "whisk" ? r + game.reach() : r * TH.BALANCE.syrupFit);
      this.powerRing.material.color.set(power.type === "whisk" ? "#f4c24d" : "#8d4fc4");
    }
    const nextR = game.nextMass() != null ? TH.tierRadius(h.tier + 1) : null;
    this.next.visible = nextR != null;
    if (nextR) { this.next.scale.setScalar(nextR); this.next.position.y = 0.012; this.next.material.opacity = game.frenzy > 0 ? 0.8 : 0.4; }
    this.mascotFace.root.scale.setScalar(r);
    const gazeX = this.wide ? -h.vy : h.vx;
    const gazeY = this.wide ? h.vx : h.vy;
    this.mascotFace.update(moving ? gazeX : 0,moving ? gazeY : 0,dt,this.reduceMotion.matches,this.faceGrew);
    this.faceGrew = false;
    if (this.mascot) {
      this.mascot.scale.setScalar(r);
      this.gulp = Math.max(0,(this.gulp || 0) - dt*5);
      if (this.mascotLip) this.mascotLip.scale.y = .78 + this.gulp*.42;
    }

    const sceneOpen = game.stage > 0;
    for (let i = 0; i < this.honeyMarks.length; i++) this.honeyMarks[i].visible = !sceneOpen && !game.honey[i].cleared;
    if (game.level.world && game.level.town) {
      this.townFallback.visible = sceneOpen && !this.board;
      this.counterSides.visible = !sceneOpen && !this.counter;
    }
    const shrink = sceneOpen ? open : 0;
    const bakery = TH.TOWN_BAKERY;
    this.world.visible = !this.nest;
    this.tabletop.visible = !this.bistro && (!game.level.town || shrink < 1);
    if (game.level.town) {
      this.tabletop.position.set(bakery.x*shrink,.004*shrink,bakery.y*shrink);
      this.tabletop.scale.setScalar(1+(bakery.scale-1)*shrink);
      if (this.counter) {
        this.counter.visible = shrink < 1;
        this.counter.position.copy(this.tabletop.position);
        this.counter.scale.set(game.level.table.w/(game.level.world ? 8 : 9),1,
          game.level.table.h/(game.level.world ? 12 : 14)).multiplyScalar(this.tabletop.scale.x);
      }
      if (this.board) this.board.visible = sceneOpen;
      if (this.delivery) this.delivery.visible = sceneOpen;
      if (this.shop) this.shop.visible = shrink >= 1;
      if (this.miniCounter) this.miniCounter.visible = shrink >= 1;
    }

    if (this.boostWake) {
      const speed = Math.hypot(h.vx,h.vy);
      this.boostWake.visible = game.boostLeft > 0 && speed > .15;
      if (this.boostWake.visible) {
        const tail = Math.min(.6,speed*.12);
        this.boostWake.position.set(h.x - h.vx/speed*tail,.018,h.y - h.vy/speed*tail);
        this.boostWake.rotation.z = Math.atan2(h.vx,h.vy);
        this.boostWake.scale.set(r*.64,tail*2,1);
      }
    }

    // Only the nearest fitting props get marks. An attempted swallow can
    // report one oversized prop to the UI.
    const nearby = fitHintOpacity > 0 ? [] : null;
    let blocked = null, blockedDistance = Infinity;
    const m4 = tmpM, q = tmpQ, pos = tmpV, scl = tmpS;
    this.blobs.visible = !TIERS[this.tier].shadows;
    let blobCount = 0;
    const halos=this.halos;
    if(halos) halos.count=0;
    for (let i = 0; i < game.props.length; i++) {
      if (this.slot[i] < 0) continue;
      const p = game.props[i], mesh = this.meshes.get(this.keys[i]), k = this.slot[i];
      if (p.alive && !p.boxedIn && !p.hidden) {
        let y = this.cakeTrolley && p === game.cart ? .275 : 0, tip = 0, ux = 0, uz = 0;
        const dx = p.x - h.x, dz = p.y - h.y, d = Math.hypot(dx, dz) || 1;
        if (!p.stacked && d < r + p.t.reachR * 0.6) {
          ux = -dx / d; uz = -dz / d;
          if (p.t.minRadius <= r || game.fits(p)) {
            // Over the rim: tip toward the hole and start to sink.
            const over = Math.max(0, Math.min(1, (r - d) / r + 0.2));
            tip = over * 0.9;
            y = -over * p.t.height * 0.5;
          } else if (d < r) {
            // Too big: wobbles on the rim.
            tip = Math.sin(now * 18 + i) * 0.06 * (1 - d / r);
          }
        }
        yawTip(q, -p.a+(p.t.spin && !this.reduceMotion.matches ? now*p.t.spin : 0), ux, uz, tip);
        if (p.stackIndex > 0) {
          const height = p.stackIndex * p.t.height * 1.04;
          y += p.stacked ? height : height * Math.max(0,1 - (now - p.toppledAt) / .18);
        }
        // Cargo rides on top of its crate until the crate goes.
        if (p.rides != null) y += game.props[p.rides].t.height;
        if (p.t.special === "golden") { y += 0.08 + 0.05 * Math.sin(now * 3); yawTip(q, -p.a + now * 1.5, ux, uz, tip); }
        const from = p.revealFrom;
        let x = from && shrink < 1 ? from.x+(p.x-from.x)*shrink : p.x;
        let z = from && shrink < 1 ? from.y+(p.y-from.y)*shrink : p.y;
        let scale = from && shrink < 1 ? 1+(p.scale-1)*shrink : p.scale || 1;
        if (power?.type === "syrup" && p.t.minRadius > r && game.fits(p)) {
          const shrinkIn = Math.min(1,(TH.BALANCE.powerTime - power.left) / .3,power.left / .3);
          scale *= 1 + (r / p.t.minRadius - 1) * shrinkIn;
        }
        if (p.type.startsWith("pickup_")) { y += .06 + .05 * Math.sin(now * 3 + i); yawTip(q,-p.a + now,ux,uz,tip); }
        const outer = nv && nv.open < 1 && p.stage === game.stage;
        if (outer) {
          x = x * nv.k + nv.x; z = z * nv.k + nv.z; y += nv.y; scale *= nv.k;
        }
        if (!p.stacked && p.rides == null && p.stage <= game.stage) {
          if (game.fits(p)) {
            const needed = showOrderIngredients && game.level.order[p.type] > (game.goal.collected[p.type] || 0);
            if (nearby && d > r * .9 && d < r + (needed ? 2.5 : .82) + Math.min(p.t.reachR,.65)) {
              nearby.push({x,z,d,needed,radius:Math.max(.13,p.t.reachR * 1.09)});
            }
          } else if (p.t.minRadius > r && d < blockedDistance && d < r + p.t.minRadius * .55 &&
                     dx * h.vx + dz * h.vy > .35) {
            blocked = p.i;
            blockedDistance = d;
          }
        }
        if (this.blobs.visible && p.stage <= game.stage && p.t.special !== "model" && p.rides == null && !(p.stacked && p.stackIndex > 0)) {
          const grow = (shrink < 1 && from || outer ? scale : 1) * 1.22, lean = Math.min(.16,p.t.height * .12);
          const w = (p.t.shape === "circle" ? p.t.r * 2 : p.t.w) * grow, l = (p.t.shape === "circle" ? p.t.r * 2 : p.t.h) * grow;
          m4.compose(pos.set(x + lean,.022,z - lean),q.setFromEuler(tmpE.set(0,-p.a,0)),scl.set(w + .03,1,l + .03));
          this.blobs.setMatrixAt(blobCount++,m4);
          yawTip(q, p.t.special === "golden" ? -p.a + now * 1.5 : p.type.startsWith("pickup_") ? -p.a + now : -p.a, ux, uz, tip);
        }
        if (halos && p.stage===game.stage && p.t.halo && halos.count<halos.instanceMatrix.count) {
          const d=p.t.r*scale*4.42;
          m4.makeScale(d,1,d).setPosition(x,y+d*.114,z);
          halos.setMatrixAt(halos.count,m4);
          halos.setColorAt(halos.count++,haloColor.set(p.t.halo));
        }
        m4.compose(pos.set(x,y,z),q,scl.setScalar(scale));
        if (p.onTray && now - game.tray.tipAt < 1.05) {
          const t = Math.max(0,now-game.tray.tipAt-game.level.tray.delay);
          m4.elements[13] += Math.max(0,.095 + (x-this.tray.position.x)*Math.sin(this.tray.rotation.z) - 6*t*t);
        }
      } else if (p.onTray && p.hidden) {
        m4.makeTranslation(p.x-this.tray.position.x,.055,p.y-this.tray.position.z).premultiply(this.tray.matrix);
      } else if (p.fall && now - p.fall.t0 < FALL_TIME && (!game.level.journey || p.stage===game.stage)) {
        const t = Math.max(0,now - p.fall.t0) / FALL_TIME;
        // Bezier-ish drop: slide toward the hole centre while falling into the pit.
        const pull = 1 - Math.pow(1 - Math.min(1, t * 1.4), 2);
        const x = p.fall.x + (h.x - p.fall.x) * pull * 0.85, z = p.fall.y + (h.y - p.fall.y) * pull * 0.85;
        const y = -t * t * (depth * 0.95) - p.t.height * 0.3 * t;
        const dx = h.x - p.fall.x, dz = h.y - p.fall.y, dd = Math.hypot(dx, dz) || 1;
        yawTip(q, -p.fall.a - t * 2, dx / dd, dz / dd, 0.9 + t * 1.2);
        const s = (1 - t * 0.25) * (p.fall.scale || 1);
        m4.compose(pos.set(x, y, z), q, scl.set(s, s, s));
      } else m4.copy(HIDDEN);
      if (p.packed) {
        const packedIn = this.layerScenes[p.stage]?.group;
        if (packedIn?.visible) {
          pos.set(p.packed.x,0,p.packed.y).applyMatrix4(packedIn.matrix);
          q.setFromAxisAngle(axisY,packedIn.rotation.y-p.packed.a);
          m4.compose(pos,q,scl.setScalar(packedIn.scale.x));
        }
      }
      if (p.t.special === "model" && this.nest) {
        mesh.setMatrixAt(k,HIDDEN);
        const miniature = this.layerScenes[p.stage - 1]?.group;
        if (miniature?.visible && nv.open >= 1 && p.fall) {
          const scale = miniature.scale.x;
          m4.decompose(miniature.position,miniature.quaternion,miniature.scale);
          miniature.position.y += .35*scale;
          miniature.scale.multiplyScalar(scale);
        }
      } else if (p.type === "windmill" && this.windmill) {
        this.windmill.visible = p.alive || Boolean(p.fall && now-p.fall.t0 < FALL_TIME);
        if (this.windmill.visible) {
          m4.decompose(this.windmill.position,this.windmill.quaternion,this.windmill.scale);
          this.sails.rotation.z = now*.72;
        }
      } else mesh.setMatrixAt(k,m4);
    }
    for (const mesh of this.meshes.values()) mesh.instanceMatrix.needsUpdate = true;
    if (halos?.count) {
      halos.instanceMatrix.needsUpdate=true;
      halos.instanceColor.needsUpdate=true;
    }
    this.blobs.count = blobCount;
    this.blobs.instanceMatrix.needsUpdate = true;
    const marks = this.fitMarks;
    marks.count = 0;
    if (nearby?.length) {
      nearby.sort((a,b) => Number(b.needed) - Number(a.needed) || a.d - b.d);
      marks.count = Math.min(nearby.length,FIT_MARK_LIMIT);
      marks.material.opacity = fitHintOpacity * .8;
      for (let i = 0; i < marks.count; i++) {
        const {x,z,radius} = nearby[i];
        m4.makeScale(radius,1,radius).setPosition(x,.007,z);
        marks.setMatrixAt(i,m4);
      }
      marks.instanceMatrix.needsUpdate = true;
    }

    // Soda waves.
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.t += dt / 0.45;
      w.m.scale.setScalar(Math.max(0.01, w.r * w.t));
      w.m.material.opacity = 0.8 * (1 - w.t);
      if (w.t >= 1) { this.root.remove(w.m); w.m.geometry.dispose(); w.m.material.dispose(); this.waves.splice(i, 1); }
    }

    // Counter lip sinks away when the town opens.
    if (this.lip && game.stage > 0 && this.lip.visible) {
      this.lip.position.y -= dt * 0.8;
      if (this.lip.position.y < -0.5) this.lip.visible = false;
    }

    // Camera: height follows the radius; the town reveal adds a pull-back.
    // A single eased pull-back keeps the old surface and hole in view together.
    const boost = 1 + .85 * Math.sin(Math.PI * open);
    const scaleView = game.layers[game.stage-1]?.entryWidth ? 1 + .34 * open : 1;
    const want = game.level.parent && this.wide ? (game.level.tray ? 10.7 : 11.95) : this.cameraHeight(r) * boost * scaleView;
    const k = 1 - Math.exp(-dt * 3);
    this.camH += (want - this.camH) * k;
    const H = this.camH * (1-.94*THREE.MathUtils.smoothstep(exitTime,.35,1.05));
    let targetX = h.x, targetZ = h.y;
    if (this.wide) {
      // Present the long edge of the board across the screen. Keep the camera
      // on the table near the two ends instead of following into empty space.
      const bounds = sceneOpen && game.level.town ? game.level.town : this.nest ? { w:game.bounds.w * 2, h:game.bounds.h * 2 } : game.level.table;
      const halfView = H * Math.hypot(1,.48) * Math.tan(this.camera.fov * Math.PI / 360);
      const travel = Math.max(0,bounds.h / 2 - halfView * this.camera.aspect * .80);
      const crossTravel = Math.max(0,bounds.w / 2 - halfView * .65);
      targetX = game.level.parent ? .52 : THREE.MathUtils.clamp(h.x,-crossTravel,crossTravel);
      targetZ = THREE.MathUtils.clamp(h.y,-travel,travel);
    }
    const follow = 1 - Math.exp(-dt * 8);
    this.camX += (targetX - this.camX) * follow;
    this.camZ += (targetZ - this.camZ) * follow;
    const cameraX = this.wide ? 1 : 0, cameraZ = this.wide ? 0 : 1;
    this.camera.position.set(this.camX + cameraX * H * .42,H,this.camZ + cameraZ * H * .42);
    this.camera.lookAt(this.camX - cameraX * H * .06,0,this.camZ - cameraZ * H * .06);
    if (this.sun.castShadow) {
      const s = H * 1.2;
      const sc = this.sun.shadow.camera;
      if (sc.right !== s) { sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.near = 0.5; sc.far = H * 4 + 20; sc.updateProjectionMatrix(); }
      this.sun.target.position.set(this.camX, 0, this.camZ);
      this.sun.position.set(this.camX - H * 0.5, H * 2 + 6, this.camZ + H * 0.7);
    }
    this.renderer.render(this.scene, this.camera);
    if (this.journeyPrimer) {
      this.journeyPrimer.visible=false;
      this.journeyPrimer=null;
    }
    return blocked;
  }
}
