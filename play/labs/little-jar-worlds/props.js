import { install } from "./miniatures.js";
import { sculpt, meshes } from "./sculpt.js";
// Procedural and sculpted props share a pivot at the bottom
// centre, metric-ish size (1 unit = about 10 cm), named sockets.
//
// Each definition:
//   name, tags      tags drive postcard checks (plant, light, seat, resident)
//   small           can sit in another prop's "top" socket
//   hang            only hangs from the jar rim
//   align           tilts to the ground slope (rocks, stones)
//   radius          keeps it inside the glass
//   sockets         [[x, y, z]] where small props can sit
//   sound           placement foley: wood, leaf, stone, ceramic, soft, glass
//   light           has a lamp that taps on and off: { color, y, power }
import * as THREE from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";

const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tv = new THREE.Vector3(), ts = new THREE.Vector3();
function part(list, geo, color, o = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute("uv");
  te.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || "XYZ");
  tm.compose(tv.set(o.x || 0, o.y || 0, o.z || 0), tq.setFromEuler(te), ts.set(o.sx || 1, o.sy || 1, o.sz || 1));
  g.applyMatrix4(tm);
  const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  list.push(g);
}
const cyl = (rt, rb, h, s = 14) => new THREE.CylinderGeometry(rt, rb, h, Math.max(s, Math.round(s * 1.5)));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sph = (r, w = 12, h = 9) => new THREE.SphereGeometry(r, Math.round(w * 1.5), Math.round(h * 1.4));
const cap = (r, w = 14) => new THREE.SphereGeometry(r, Math.round(w * 1.5), 10, 0, Math.PI * 2, 0, Math.PI / 2);
const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, Math.round(s * 1.5));
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
function rnd(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function lumpy(geo, amt, seed) { // deterministic vertex jitter for rocks
  const r = rnd(seed), p = geo.attributes.position, map = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!map.has(k)) map.set(k, 1 + (r() - 0.5) * amt);
    const f = map.get(k);
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
  }
  return geo;
}
function leaf(list, color, len, wid, o) { part(list, sph(1, 8, 6), color, { ...o, sx: wid, sy: 0.18 * wid, sz: len, order: "YXZ" }); }

const B = {
  fern(L) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.2, len = 0.17 + (i % 3) * 0.03;
      leaf(L, i % 2 ? "#4f8a3a" : "#5f9c45", len, 0.045, { x: Math.sin(a) * len * 0.75, y: 0.09 + (i % 3) * 0.02, z: Math.cos(a) * len * 0.75, ry: a, rx: -0.55 });
    }
    part(L, cyl(0.03, 0.04, 0.06), "#3f5f2c", { y: 0.03 });
  },
  succulent(L) {
    for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + k * 0.5, r = 0.06 - k * 0.018;
      part(L, sph(0.035 - k * 0.006, 8, 6), k === 2 ? "#a7d1b0" : "#7fb59a", { x: Math.sin(a) * r, y: 0.03 + k * 0.025, z: Math.cos(a) * r, ry: a, rx: -0.6 + k * 0.3, sx: 0.6, sz: 1.5, order: "YXZ" });
    }
    part(L, cyl(0.07, 0.055, 0.06, 16), "#c8714a", { y: 0.03 });
  },
  toadstool(L) {
    part(L, cyl(0.035, 0.045, 0.16, 12), "#f3ead8", { y: 0.08 });
    part(L, cap(0.11, 16), "#d8452f", { y: 0.15, sy: 0.75 });
    part(L, cyl(0.1, 0.06, 0.02, 16), "#efe2c6", { y: 0.15 });
    const r = rnd(7);
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2, d = 0.03 + r() * 0.05;
      part(L, sph(0.013, 6, 5), "#fff8ec", { x: Math.sin(a) * d, y: 0.15 + Math.sqrt(Math.max(0, 0.0121 - d * d)) * 0.75, z: Math.cos(a) * d });
    }
  },
  glowshrooms(L, G) {
    const spots = [[0, 0, 0.13], [0.06, 0.03, 0.09], [-0.05, 0.04, 0.07]];
    for (const [x, z, h] of spots) {
      part(L, cyl(0.012, 0.016, h, 8), "#e8f2ea", { x, y: h / 2, z });
      part(G, cap(0.035 + h * 0.12, 12), "#7ff0e0", { x, y: h, z, sy: 0.7 });
    }
  },
  pine(L) {
    part(L, cyl(0.03, 0.04, 0.16, 10), "#6b4a31", { y: 0.08 });
    for (let i = 0; i < 4; i++) part(L, cone(0.2 - i * 0.04, 0.22, 12), i % 2 ? "#3d7a4a" : "#478a55", { y: 0.2 + i * 0.13 });
  },
  tree(L) {
    part(L, cyl(0.035, 0.05, 0.32, 10), "#7a5638", { y: 0.16 });
    part(L, cyl(0.015, 0.02, 0.14, 8), "#7a5638", { x: 0.06, y: 0.3, rz: -0.7 });
    part(L, ico(0.17, 1), "#6aa84f", { y: 0.46 });
    part(L, ico(0.12, 1), "#7cb85c", { x: 0.12, y: 0.4, z: 0.05 });
    part(L, ico(0.11, 1), "#5c9844", { x: -0.1, y: 0.42, z: -0.05 });
  },
  flowers(L) {
    const cols = ["#f6a6c1", "#fff1a8", "#c7a6f6", "#ffffff", "#f6c1a6"], r = rnd(11);
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2, d = r() * 0.07, h = 0.07 + r() * 0.06;
      part(L, cyl(0.005, 0.006, h, 5), "#5f9c45", { x: Math.sin(a) * d, y: h / 2, z: Math.cos(a) * d });
      part(L, sph(0.022, 8, 6), cols[i % cols.length], { x: Math.sin(a) * d, y: h, z: Math.cos(a) * d, sy: 0.6 });
    }
    for (let i = 0; i < 5; i++) leaf(L, "#5f9c45", 0.05, 0.02, { y: 0.01, ry: i * 1.25, rx: -0.2, x: Math.sin(i * 1.25) * 0.03, z: Math.cos(i * 1.25) * 0.03 });
  },
  rock(L) {
    part(L, lumpy(ico(0.11, 1), 0.35, 3), "#8f8c86", { y: 0.05, sy: 0.62 });
    part(L, lumpy(ico(0.06, 1), 0.4, 5), "#a29f98", { x: 0.1, y: 0.03, z: 0.04, sy: 0.6 });
  },
  stone(L) { part(L, lumpy(cyl(0.1, 0.11, 0.025, 12), 0.25, 9), "#b3aea4", { y: 0.012 }); },
  log(L) {
    part(L, cyl(0.07, 0.07, 0.4, 14), "#7b5536", { y: 0.07, rz: Math.PI / 2 });
    part(L, cyl(0.06, 0.06, 0.402, 14), "#d9b88a", { y: 0.07, rz: Math.PI / 2, sy: 1.002 });
    part(L, cyl(0.072, 0.072, 0.36, 14), "#6a4630", { y: 0.07, rz: Math.PI / 2 });
    part(L, cap(0.05, 10), "#6f9e3e", { x: 0.08, y: 0.13, sy: 0.3 });
  },
  stump(L) {
    part(L, cyl(0.1, 0.12, 0.14, 16), "#6f4a30", { y: 0.07 });
    part(L, cyl(0.092, 0.092, 0.005, 16), "#d9b88a", { y: 0.142 });
    part(L, cyl(0.05, 0.05, 0.006, 16), "#c9a674", { y: 0.143 });
    for (let i = 0; i < 4; i++) part(L, box(0.03, 0.05, 0.08), "#6f4a30", { x: Math.sin(i * 1.6) * 0.11, y: 0.02, z: Math.cos(i * 1.6) * 0.11, ry: i * 1.6 });
  },
  lantern(L, G) {
    part(L, cyl(0.012, 0.015, 0.36, 8), "#3c3a36", { y: 0.18 });
    part(L, box(0.1, 0.012, 0.012), "#3c3a36", { x: 0.05, y: 0.35 });
    part(L, box(0.075, 0.012, 0.075), "#2f2d2a", { x: 0.1, y: 0.33 });
    part(L, box(0.075, 0.012, 0.075), "#2f2d2a", { x: 0.1, y: 0.24 });
    part(L, cone(0.055, 0.035, 4), "#2f2d2a", { x: 0.1, y: 0.35, ry: Math.PI / 4 });
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) part(L, box(0.008, 0.09, 0.008), "#2f2d2a", { x: 0.1 + dx * 0.033, y: 0.285, z: dz * 0.033 });
    part(G, box(0.06, 0.08, 0.06), "#ffd58a", { x: 0.1, y: 0.285 });
  },
  hanglantern(L, G) {
    part(L, cyl(0.004, 0.004, 0.25, 5), "#3c3a36", { y: -0.125 });
    part(L, cone(0.05, 0.035, 6), "#2f2d2a", { y: -0.27 });
    part(L, cyl(0.045, 0.045, 0.01, 6), "#2f2d2a", { y: -0.37 });
    part(G, cyl(0.035, 0.035, 0.08, 6), "#ffd58a", { y: -0.33 });
  },
  vine(L) {
    for (let i = 0; i < 14; i++) {
      const y = -0.03 - i * 0.035, x = Math.sin(i * 0.7) * 0.03;
      part(L, cyl(0.004, 0.004, 0.04, 4), "#4d7a32", { x, y });
      leaf(L, i % 2 ? "#5f9c45" : "#6fb050", 0.03, 0.03, { x: x + (i % 2 ? 0.022 : -0.022), y: y - 0.01, z: 0.012, ry: i % 2 ? 0.9 : -0.9, rx: 1.1 });
    }
  },
  bench(L) {
    for (let i = 0; i < 3; i++) part(L, box(0.3, 0.015, 0.035), "#a8744a", { y: 0.11, z: -0.04 + i * 0.04 });
    part(L, box(0.3, 0.05, 0.012), "#a8744a", { y: 0.17, z: -0.07, rx: -0.15 });
    for (const x of [-0.12, 0.12]) { part(L, box(0.02, 0.11, 0.1), "#6b4a31", { x, y: 0.055 }); part(L, box(0.02, 0.09, 0.015), "#6b4a31", { x, y: 0.15, z: -0.072 }); }
  },
  books(L) {
    const cols = ["#b5523b", "#3f6f8f", "#d9a441"];
    for (let i = 0; i < 3; i++) {
      part(L, box(0.13 - i * 0.01, 0.025, 0.09), cols[i], { y: 0.0125 + i * 0.026, ry: (i - 1) * 0.15 });
      part(L, box(0.122 - i * 0.01, 0.019, 0.086), "#f4ecd8", { x: 0.006, y: 0.0125 + i * 0.026, ry: (i - 1) * 0.15 });
    }
  },
  mug(L) {
    part(L, cyl(0.035, 0.03, 0.07, 14), "#e9e2d3", { y: 0.035 });
    part(L, cyl(0.03, 0.03, 0.002, 14), "#7a4a2a", { y: 0.064 });
    part(L, new THREE.TorusGeometry(0.02, 0.006, 6, 10), "#e9e2d3", { x: 0.04, y: 0.035 });
  },
  crystal(L, G) {
    part(L, lumpy(ico(0.05, 0), 0.3, 21), "#7d7770", { y: 0.02, sy: 0.5 });
    for (const [x, z, h, r] of [[0, 0, 0.16, 0], [0.04, 0.02, 0.1, -0.35], [-0.035, 0.015, 0.11, 0.4]]) {
      part(G, cyl(0.0, 0.025, h * 0.3, 6), "#c9a6ff", { x: x + Math.sin(r) * h * 0.8, y: h * 0.95, z, rz: -r });
      part(G, cyl(0.025, 0.025, h * 0.7, 6), "#b48cf6", { x: x + Math.sin(r) * h * 0.35, y: h * 0.45, z, rz: -r });
    }
  },
  fence(L) {
    for (let i = 0; i < 4; i++) part(L, box(0.025, 0.12 + (i % 2) * 0.01, 0.015), "#c79a68", { x: -0.09 + i * 0.06, y: 0.06 });
    for (const y of [0.04, 0.09]) part(L, box(0.24, 0.015, 0.01), "#a8744a", { y, z: -0.012 });
  },
  berry_bowl(L) {
    part(L, cyl(.068,.041,.05), "#469e9c", {y:.025});
    part(L, cyl(.071,.071,.009), "#ffe2a6", {y:.051});
    for (let i=0;i<7;i++) part(L,sph(.022,6,4),i%2 ? "#db3450" : "#76365a",
      {x:.042*Math.cos(i),z:.042*Math.sin(i),y:.064});
    part(L,sph(.026,7,5),"#fb6247",{y:.08});
    leaf(L,"#75ad4f",.032,.016,{x:.023,y:.101,ry:1});
  },
  lily_pad(L) {
    part(L,new THREE.CylinderGeometry(.14,.133,.015,48,1,false,.32,5.8),"#58984d",{y:.01});
    for(let i=0;i<7;i++) {
      const a=i*.89;
      part(L,sph(.032,11,8),"#ffb9ba",{x:.075+.023*Math.sin(a),z:.023*Math.cos(a),y:.035,ry:a,rx:-.54,sx:.51,sy:.38});
    }
    part(L,sph(.016,11,8),"#ffc145",{x:.075,y:.048});
  },
  reed(L) {
    for(let i=0;i<5;i++) {
      const x=(i-2)*.03, h=.19+.08*Math.sin(i*2);
      part(L,cyl(.005,.009,h,5),"#9ab348",{x,y:h/2,z:Math.sin(i)*.03});
      part(L,sph(.017,6,5),"#874826",{x,y:h,sy:2.8,z:Math.sin(i)*.03});
      leaf(L,"#719f43",.11,.017,{x,y:.09,rx:1.14,ry:i*1.7});
    }
  },
  boat(L) {
    part(L,cyl(.09,.061,.061,8),"#b86336",{y:.022,sx:1.52,sz:.7});
    part(L,cyl(.008,.008,.19,6),"#603623",{y:.138});
    for (const side of [-1,1]) part(L,cone(.05,.13,4),side<0?"#fff2cc":"#e45734",
      {x:side*.043,rz:side*.39,y:.143,sz:.18});
  },
  signpost(L) {
    part(L,box(.034,.28,.032),"#925533",{y:.14});
    part(L,box(.25,.112,.03),"#dfaa62",{y:.218,z:.02});
    for (const x of [-.04, .04]) part(L,sph(.034,7,5),"#608246",{x,y:.22,z:.036,sz:.2});
  },
  frog(L) {
    part(L, sph(0.06, 14, 10), "#6fb04a", { y: 0.05, sx: 1.15, sy: 0.85 });
    part(L, sph(0.045, 12, 8), "#e9e6a8", { y: 0.035, z: 0.02, sx: 1.05, sy: 0.7 });
    for (const s of [-1, 1]) {
      part(L, sph(0.025, 10, 8), "#6fb04a", { x: s * 0.035, y: 0.1, z: 0.02 });
      part(L, sph(0.015, 8, 6), "#ffffff", { x: s * 0.038, y: 0.11, z: 0.035 });
      part(L, sph(0.008, 6, 5), "#1c1c1c", { x: s * 0.04, y: 0.112, z: 0.046 });
      part(L, sph(0.025, 8, 6), "#5e9a3e", { x: s * 0.06, y: 0.015, z: -0.02, sy: 0.5, sz: 1.5 });
      part(L, sph(0.012, 6, 5), "#f29bb8", { x: s * 0.045, y: 0.065, z: 0.06 });
    }
  },
  snail(L) {
    // Honey shell with a raised cinnamon whorl on each cheek of the shell.
    const oval=(x,y,z,sx,sy,sz,c,n=12)=>part(L,sph(1,n,8),c,{x,y,z,sx,sy,sz});
    oval(0,.017,0,.032,.017,.086,"#f6bd65");
    oval(0,.032,.05,.031,.034,.035,"#ffd584");
    oval(0,.054,.063,.036,.031,.033,"#ffdf91",16);
    oval(0,.068,-.019,.045,.055,.057,"#d46931",22);
    for(const side of [-1,1]){
      oval(side*.029,.068,-.019,.019,.048,.049,"#ffb84f",20);
      const points=[];
      for(let i=0;i<=56;i++){
        const t=i/56, a=t*10.8,r=.002+.042*t;
        points.push(new THREE.Vector3(side*(.029+.019*Math.sqrt(1-(r/.049)**2)),.068+r*Math.sin(a),-.019+r*Math.cos(a)));
      }
      part(L,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),50,.0045,6,false),"#a34627");
      oval(side*.016,.057,.091,.005,.007,.004,"#381c28");
      oval(side*.015,.060,.095,.0018,.0018,.001,"#fffbdf",6);
      oval(side*.023,.048,.086,.006,.0035,.004,"#ff896a");
      part(L,cyl(.0026,.004,.036,7),"#ffce73",{x:side*.019,y:.091,z:.065,rz:-side*.36});
      oval(side*.025,.108,.065,.006,.006,.006,"#a85632",8);
      for(let i=0;i<4;i++)oval(side*.025,.098+.004*i,-.056+i*.012,.004,.003,.004,"#ffdd88",6);
    }
    for(let i=-2;i<=2;i++)oval(.002*i,.05+.0005*i*i,.096,.0016,.0012,.001,"#783627",6);
  },
  birdhouse(L) {
    part(L, cyl(0.01, 0.012, 0.3, 8), "#7a5638", { y: 0.15 });
    part(L, box(0.09, 0.09, 0.08), "#d9a441", { y: 0.34 });
    part(L, box(0.06, 0.012, 0.11), "#b5523b", { x: -0.03, y: 0.4, rz: 0.75 });
    part(L, box(0.06, 0.012, 0.11), "#b5523b", { x: 0.03, y: 0.4, rz: -0.75 });
    part(L, cyl(0.016, 0.016, 0.01, 10), "#3a2a1e", { y: 0.345, z: 0.041, rx: Math.PI / 2 });
  },
};

export const PROPS = {
  berry_bowl: { name: "Berry bowl", tags: ["food"], radius: .073, sound: "ceramic", small: true },
  lily_pad: { name: "Lily pad", tags: ["float","plant"], radius: .14, sound: "leaf" },
  boat: { name: "Sailboat", tags: ["float"], radius: .14, sound: "wood" },
  reed: { name: "Reeds", tags: ["plant"], radius: .09, sound: "leaf" },
  signpost: { name: "Signpost", tags: [], radius: .13, sound: "wood" },
  fern:        { name: "Fern",            tags: ["plant"], radius: 0.18, sound: "leaf" },
  succulent:   { name: "Succulent pot",   tags: ["plant"], radius: 0.08, sound: "ceramic", small: true },
  flowers:     { name: "Wildflowers",     tags: ["plant"], radius: 0.09, sound: "leaf", small: true },
  toadstool:   { name: "Toadstool",       tags: ["plant"], radius: 0.11, sound: "soft" },
  glowshrooms: { name: "Glow mushrooms",  tags: ["plant", "light"], radius: 0.08, sound: "soft", small: true, light: { color: "#7ff0e0", y: 0.12, power: 0.7 } },
  pine:        { name: "Little pine",     tags: ["plant"], radius: 0.2, sound: "leaf" },
  tree:        { name: "Round tree",      tags: ["plant"], radius: 0.2, sound: "leaf" },
  vine:        { name: "Hanging vine",    tags: ["plant"], radius: 0.05, sound: "leaf", hang: true },
  rock:        { name: "Mossy rock",      tags: [], radius: 0.14, sound: "stone", align: true },
  stone:       { name: "Stepping stone",  tags: [], radius: 0.11, sound: "stone", align: true },
  crystal:     { name: "Crystal",         tags: ["light"], radius: 0.07, sound: "glass", small: true, light: { color: "#c9a6ff", y: 0.1, power: 0.5 } },
  log:         { name: "Log",             tags: ["seat"], radius: 0.21, sound: "wood", sockets: [[-0.1, 0.145, 0], [0.1, 0.145, 0]] },
  stump:       { name: "Stump",           tags: ["seat"], radius: 0.12, sound: "wood", sockets: [[0, 0.145, 0]] },
  bench:       { name: "Bench",           tags: ["seat"], radius: 0.16, sound: "wood", sockets: [[-0.07, 0.12, 0], [0.07, 0.12, 0]] },
  books:       { name: "Book stack",      tags: [], radius: 0.08, sound: "wood", small: true, sockets: [[0, 0.078, 0]] },
  mug:         { name: "Tiny mug",        tags: [], radius: 0.05, sound: "ceramic", small: true },
  fence:       { name: "Fence",           tags: [], radius: 0.13, sound: "wood" },
  birdhouse:   { name: "Birdhouse",       tags: [], radius: 0.07, sound: "wood" },
  lantern:     { name: "Lantern",         tags: ["light"], radius: 0.14, sound: "glass", light: { color: "#ffc56b", y: 0.285, x: 0.1, power: 1 } },
  hanglantern: { name: "Hanging lantern", tags: ["light"], radius: 0.05, sound: "glass", hang: true, light: { color: "#ffc56b", y: -0.33, power: 1 } },
  frog:        { name: "Fern the frog",   tags: ["resident"], radius: 0.07, sound: "frog", small: true, resident: true },
  snail:       { name: "Snail",           tags: ["resident"], radius: 0.07, sound: "soft", small: true, resident: true },
};
install(B, PROPS, {part,box,cyl,sph,cone,ico,leaf,ring:(...args)=>new THREE.TorusGeometry(...args)});
import {furniture} from "./pond-art.js";
furniture(B,PROPS,{part,cyl,sph,ring:(...a)=>new THREE.TorusGeometry(...a)});
import {seedModels} from "./seed-models.js";
import {seeds} from "./seed-post.js";
seedModels(B,PROPS,{part,box,cyl,sph,ring:(...args)=>new THREE.TorusGeometry(...args)});
import {leafModels} from "./leaf-art.js";
leafModels(B,PROPS,part);
export const PROP_IDS = Object.keys(PROPS);

// Shared per-frame values for every prop material: time (wind), the sun
// direction in view space and its colour (light through leaves).
export const PROP_UNIFORMS = { uSeason:{value:0}, uTime: { value: 0 }, uSunView: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() } };

// Wind sway (plants only, more at the top) and wrap lighting so thin leaves
// glow when the sun is behind them.
function propMaterial(plant,finish="") {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: finish==="glaze"?.24:plant ? 0.7 : 0.78, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, PROP_UNIFORMS);
    sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      ${plant ? `{ vec3 wp = vec3(modelMatrix[3]);
        float k = max(position.y, 0.0); k *= k * 6.0;
        float ph = wp.x * 3.1 + wp.z * 2.3;
        transformed.x += (sin(uTime * 1.6 + ph) * 0.6 + sin(uTime * 3.7 + ph * 1.7) * 0.25) * 0.05 * k;
        transformed.z += (cos(uTime * 1.3 + ph * 1.3) * 0.5) * 0.05 * k; }` : ""}`);
    if(plant||finish){
      sh.vertexShader="varying vec3 vPiece;\n"+sh.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvPiece=position;");
      const details={
        log:`vec2 p=vPiece.yz-vec2(.071,0.);
          float grain=length(p)*510.+sin(vPiece.x*45.+p.y*60.)*.95;
          diffuseColor.rgb*=.94+.085*sin(grain)+.035*sin(grain*2.3);`,
        stump:`float g=length(vPiece.xz)*530.+sin(vPiece.z*67.)*.78;
          diffuseColor.rgb*=.96+.09*cos(g);`,
        glaze:`diffuseColor.rgb*=.96+.04*sin(121.*vPiece.y+sin(24.*vPiece.x));`,
        gills:`if(vPiece.y>.137 && vPiece.y<.151 && length(vPiece.xz)>.032)
          diffuseColor.rgb*=.81+.19*cos(32.*atan(vPiece.x,vPiece.z));`
      };
      sh.fragmentShader="varying vec3 vPiece; uniform float uSeason;\n"+sh.fragmentShader.replace("#include <color_fragment>",
        `#include <color_fragment>
        ${details[finish]||""}
        ${plant?`if(diffuseColor.g>max(diffuseColor.r,diffuseColor.b)){
          float stripe=sin(vPiece.x*175.+vPiece.z*98.+vPiece.y*67.);
          diffuseColor.rgb*=1.+.065*stripe;
          if(uSeason==1.)diffuseColor.rgb*=vec3(1.25,1.11,1.);
          if(uSeason==2.)diffuseColor.rgb*=vec3(1.12,.98,.82);
          if(uSeason==3.)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.g*vec3(1.85,.52+.21*stripe,.09),.82);
          if(uSeason==4.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.86,.95),.55*smoothstep(.03,.17,vPiece.y));
        }`:""}`);
    }
    if (plant) sh.fragmentShader = "uniform vec3 uSunView; uniform vec3 uSunCol;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      { vec3 nrm = normalize(vNormal); float back = max(dot(-nrm, normalize(uSunView)), 0.0);
        totalEmissiveRadiance += diffuseColor.rgb * uSunCol * (back * 0.55 + 0.06); }`);
  };
  m.customProgramCacheKey = () => (plant ? "prop-plant" : "prop")+finish;
  return m;
}
const finishes={log:propMaterial(false,"log"),stump:propMaterial(false,"stump"),toadstool:propMaterial(true,"gills"),mug:propMaterial(false,"glaze"),teapot:propMaterial(false,"glaze")};
const baseMat = propMaterial(false), plantMat = propMaterial(true);

// Bake a little ambient occlusion into the vertex colours: darker low down
// and on faces pointing at the ground, so props sit in their own shade.
function bakeAO(geo) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, h = Math.max(0.02, bb.max.y - Math.max(0, bb.min.y));
  const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const y = Math.max(0, p.getY(i)) / h;
    const low = 0.62 + 0.38 * Math.min(1, Math.sqrt(y * 2.2));
    const under = 0.8 + 0.2 * (n.getY(i) * 0.5 + 0.5);
    const k = low * under;
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return geo;
}

const geoCache = {};
for (const [type,model] of Object.entries(meshes)) PROPS[type].radius = Math.max(PROPS[type].radius,model.radius);

function geos(type) {
  if (meshes[type]) return sculpt(type);
  if (!geoCache[type]) {
    const L = [], G = [];
    B[type](L, G);
    geoCache[type] = { body: bakeAO(mergeGeometries(L)), glow: G.length ? mergeGeometries(G) : null };
  }
  return geoCache[type];
}

// a soft round shadow under each standing prop, where shadow maps are too coarse
function blobTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,0.6)"); g.addColorStop(0.5, "rgba(0,0,0,0.28)"); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
let blobMat;
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const noRay = () => {};

// A placed prop: group (pivot at the bottom centre) with body, glow and an
// optional point light. setOn() switches the glow.
export function buildProp(type) {
  const def = PROPS[type], g = geos(type);
  const group = new THREE.Group();
  const plant = def.tags.includes("plant") || type === "vine";
  const body = new THREE.Mesh(g.body, finishes[type] || (plant ? plantMat : baseMat));
  body.castShadow = true; body.receiveShadow = true;
  group.add(body);
  if (!def.hang) {
    blobMat ||= new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const blob = new THREE.Mesh(blobGeo, blobMat);
    blob.scale.setScalar(def.radius * 2.6); blob.position.y = 0.003; blob.renderOrder = 2;
    blob.raycast = noRay; blob.userData.blob = true;
    group.add(blob);
  }
  let glowMat = null;
  if (g.glow) {
    glowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: new THREE.Color(def.light ? def.light.color : "#ffffff"), emissiveIntensity: 0 });
    const glow = new THREE.Mesh(g.glow, glowMat);
    glow.castShadow = false;
    group.add(glow);
  }
  group.userData.type = type;
  group.userData.glowMat = glowMat;
  if(type==="thimble"){
    group.userData.water=group.children.at(-1);
    group.userData.water.visible=false;
  }
  group.userData.sockets = (def.sockets || []).map((p) => new THREE.Vector3(...p));
  return group;
}

// glow on or off; living lights (mushrooms, crystals) pulse gently
export function setPropLight(group, on, night, t = 0) {
  const m = group.userData.glowMat;
  if (!m || group.userData.water) return;
  const type = group.userData.type, living = type === "glowshrooms" || type === "crystal";
  const pulse = living ? 0.85 + 0.15 * Math.sin(t * 1.4 + group.id) : 1;
  m.emissiveIntensity = on ? (night ? 3.2 : 1.6) * pulse : 0.08;
}

// Merge mature details into each species' cached body, keeping the same
// material and draw count. Buds and fronds share the original bottom pivot.
export function setGrowth(obj, type, stage, scale) {
  if(seeds.has(type)){
    const form=obj.userData.form;
    obj.children[0].geometry=geos(stage===2&&form!=null?type+form:type).body;
    obj.scale.setScalar(scale*[.46,.79,1][stage]);
    return;
  }
  if (meshes[type]) {
    const {body,glow} = sculpt(type,stage);
    obj.children[0].geometry = body;
    if (glow) obj.children.find(c => c.material === obj.userData.glowMat).geometry = glow;
    obj.scale.setScalar(scale);
    return;
  }
  const shapes = geos(type);
  if (stage === 2 && !shapes.mature) {
    const extra = [];
    const bud = (x,y,z,r,color) => part(extra,ico(r,1),color,{x,y,z});
    const bloom = (x,y,z,r,color) => {
      for (let i=0;i<5;i++) {
        const a = i*2*Math.PI/5;
        bud(x+r*Math.sin(a),y,z+r*Math.cos(a),r*.75,color);
      }
      bud(x,y+r*.42,z,r*.72,"#ffd665");
    };
    switch (type) {
      case "fern":
        for (let i=0;i<4;i++) {
          const a = i*1.57;
          leaf(extra,"#9fc753",.16,.032,{x:.05*Math.sin(a),z:.05*Math.cos(a),y:.15,ry:a,rx:-1.2});
        }
        break;
      case "tree":
        for (let i=0;i<8;i++) {
          const a=i*2.4;
          bud(.159*Math.sin(a),.45+.052*Math.sin(i),.159*Math.cos(a),.025,"#ef7962");
        }
        break;
      case "pine":
        for (const x of [-.09,.09]) part(extra,sph(.025,6,5),"#aa7040",{x,y:.26,z:.079,sy:1.6});
        break;
      case "toadstool":
      case "glowshrooms":
        for (const x of [-.07,.07]) {
          part(extra,cyl(.012,.015,.06,6),"#f6e6bd",{x,y:.03,z:.066});
          part(extra,cap(.038,8),type==="toadstool"?"#ee532d":"#74dbda",{x,y:.06,z:.066});
        }
        break;
      case "succulent":
        part(extra,cyl(.004,.006,.094,5),"#79ad6b",{y:.118});
        bloom(0,.17,0,.017,"#ff966e"); break;
      case "vine":
        for (let i=0;i<4;i++) bloom(i%2?.028:-.028,-.1-i*.107,.034,.014,"#fff2c8");
        break;
      case "flowers":
        for (const x of [-.048,0,.048]) {
          part(extra,cyl(.004,.005,.147,5),"#69aa58",{x,y:.073});
          bloom(x,.15,0,.017,x?"#ffc0d8":"#fffae1");
        }
        break;
      case "buttons":
        for(let i=0;i<7;i++){
          const x=.072*Math.sin(i*2.4),z=.072*Math.cos(i*2.4);
          part(extra,cyl(.002,.003,.073,5),"#98b04e",{x,y:.095,z});
          bud(x,.132,z,.009,"#eed06d");
        }
        break;
      case "rockrose":
      case "marigold":
        for(const s of [-1,1]){
          part(extra,cyl(.004,.005,.13,5),"#65883f",{x:.088*s,y:.065,z:.048});
          bloom(.088*s,.13,.048,.017,type==="marigold"?"#ffbb12":"#ed658d");
        }
        break;
      case "lily_pad":
        // The left half is reserved for landings. Grow over the original bud.
        for(let i=0;i<7;i++){
          const a=i*2*Math.PI/7;
          part(extra,sph(.024,11,8),"#ffc7dd",{x:.075+.031*Math.sin(a),y:.058,z:.031*Math.cos(a),ry:a,rx:-.42,sx:.67,sy:.46});
        }
        part(extra,sph(.018,11,8),"#ffd665",{x:.075,y:.068});
        break;
      case "lotus":
        bloom(.032,.068,.016,.038,"#ffc7dd");
        break;
      case "cactus":
      case "prickly":
      case "aloe":
      case "barrel":
        for(const x of [-.055,.055])bud(x,.026,.052,.029,"#7da05a");
        bloom(.055,.058,.052,.014,"#f58474");
        break;
      case "sedge":
      case "watermint":
      case "mint":
      case "thyme":
      case "basil":
      case "curlfern":
        for(const sign of [-1,1]){
          part(extra,cyl(.004,.006,.19,5),"#638337",{x:.056*sign,y:.09,rz:-.18*sign});
          if(type==="curlfern")leaf(extra,"#9ac950",.12,.032,{x:.077*sign,y:.17,ry:sign,rx:-.48});
          else bloom(.074*sign,.183,0,.014,"#e3c6ff");
        }
        break;
      case "ivy":
        for(let i=0;i<9;i++)bud(.085+.022*i,.143+.026*Math.sin(i*.8),.04,.032,i%2?"#7eb447":"#629842");
        break;
      case "reed":
        for(const x of [-.046,.04]){
          part(extra,cyl(.004,.005,.36,6),"#938f38",{x,y:.18});
          part(extra,sph(.018,8,6),"#a86136",{x,y:.36,sy:3});
        }
        for (const x of [-.05,.05]) leaf(extra,"#afc968",.13,.02,{x,y:.1,rx:1.08});
        break;
    }
    shapes.mature = extra.length ? mergeGeometries([shapes.body,...extra]) : shapes.body;
  }
  obj.children[0].geometry = stage === 2 ? shapes.mature : shapes.body;
  obj.scale.setScalar(scale * [.56,1,1.06][stage]);
  if(type==="lily_pad"){
    obj.scale.x*=[.23,.81,1][stage];
    obj.children[0].rotation.z=[1.17,.14,0][stage];
  }
  if(type==="curlfern")obj.scale.y*=[.48,.76,1.24][stage];
}

// Keep inherited leaf markings on a cached copy, independent of tint and
// the source plant. Geometry is shared between cuttings at the same stage.
const markings=new WeakMap();
export function patternLeaves(obj,pattern){
  const mesh=obj.children[0],base=mesh.geometry;
  if(!pattern||!base.attributes.color)return;
  if(!markings.has(base))markings.set(base,new Map());
  const variants=markings.get(base);
  if(!variants.has(pattern)){
    const copy=base.clone(),{position:p,color:c}=copy.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(c.getY(i)<=c.getX(i)*.92||c.getY(i)<c.getZ(i))continue;
      const show=pattern==="Stripe"?Math.cos(118*x+52*y+31*z)>.34:
        Math.cos(183*z)*Math.sin(172*x+67*y)>.58;
      if(pattern==="Amber"&&show)c.setXYZ(i,.89,.45,.048);
      else if(show)c.setXYZ(i,.26+c.getX(i)*.65,.31+c.getY(i)*.69,.07+c.getZ(i)*.74);
    }
    variants.set(pattern,copy);
  }
  mesh.geometry=variants.get(pattern);
}
