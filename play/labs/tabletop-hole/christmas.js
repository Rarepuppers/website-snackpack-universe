// Christmas: when it shows, what it awards, and plain stand-ins for the art
// that is still being made. A model in models.json replaces its stand-in.
import { JOURNEY_RIMS } from "./journey-rewards.js";
import * as THREE from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";

// 1 December to 10 January by the phone's own date. Anyone who has cleared the
// table keeps it all year.
export const inSeason = date => date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 10);

export const CHRISTMAS_RIMS = {
  candy_cane: { name:"Candy Cane", hint:"Start the Christmas table", earned:c => Boolean(c.started),
    colors:["#e23b40","#ffffff","#e23b40","#ffffff","#e23b40","#ffffff"] },
  santa: { name:"Santa Suit", hint:"Swallow the Christmas tree", earned:c => Boolean(c.cleared),
    colors:["#c62f35"], trim:"#ffffff" },
  elf: { name:"Elf", hint:"Swallow the tree within par", earned:c => Boolean(c.fast),
    colors:["#2f8a4f","#3aa561"], trim:"#f2c14e" },
};
// Keep a finished run's result. Returns the rims it won.
export function bankChristmas(c, time, par) {
  const before = Object.keys(CHRISTMAS_RIMS).filter(id => CHRISTMAS_RIMS[id].earned(c));
  if (time != null) {
    c.cleared = true;
    c.best = Math.min(c.best ?? Infinity,time);
    if (time <= par) c.fast = true;
  }
  return Object.keys(CHRISTMAS_RIMS).filter(id => CHRISTMAS_RIMS[id].earned(c) && !before.includes(id));
}

export function rimIcon(id) {
  const { colors, trim } = CHRISTMAS_RIMS[id] || JOURNEY_RIMS[id], n = colors.length > 1 ? 16 : 1, around = 2*Math.PI*23;
  const arcs = Array.from({length:n},(_,i) => `<circle cx="32" cy="32" r="23" fill="none" stroke="${colors[i % colors.length]}" stroke-width="10" stroke-dasharray="${around/n} ${around}" stroke-dashoffset="${-around/n*i}"/>`).join("");
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="19" fill="#1c120c"/>${arcs}${trim ? `<circle cx="32" cy="32" r="29" fill="none" stroke="${trim}" stroke-width="4"/>` : ""}</svg>`);
}

function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count;
  g.deleteAttribute("uv");
  const out = new Float32Array(n*3);
  for (let i=0; i<n; i++) { out[i*3] = c.r; out[i*3+1] = c.g; out[i*3+2] = c.b; }
  g.setAttribute("color",new THREE.BufferAttribute(out,3));
  return g;
}

// One unit across the opening, like the rim models.
export function buildRim(id) {
  const rim = CHRISTMAS_RIMS[id] || JOURNEY_RIMS[id];
  if (!rim) return null;
  const list = [], n = rim.colors.length > 1 ? 16 : 1;
  for (let i=0; i<n; i++) {
    const arc = Math.PI*2/n;
    list.push(paint(new THREE.TorusGeometry(1.06,.09,8,Math.ceil(64/n),arc).rotateZ(i*arc).rotateX(Math.PI/2).translate(0,.06,0),rim.colors[i % rim.colors.length]));
  }
  if (rim.trim) for (let i=0; i<(id === "santa" ? 28 : 8); i++) {
    const a = i*Math.PI*2/(id === "santa" ? 28 : 8);
    list.push(paint(new THREE.SphereGeometry(id === "santa" ? .1 : .085,8,6).translate(Math.cos(a)*1.17,.08,Math.sin(a)*1.17),rim.trim));
  }
  const group = new THREE.Group();
  group.add(new THREE.Mesh(mergeGeometries(list),new THREE.MeshLambertMaterial({vertexColors:true})));
  return group;
}

const block = (color,w,h,d,x,y,z) => paint(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color);
const disc = (color,r,x,y,z,sx = 1) => paint(new THREE.CircleGeometry(r,40).rotateX(-Math.PI/2).scale(sx,1,1).translate(x,y,z),color);
export function buildPlace(art) {
  if (art === "layer_supper_tray") {
    const list = [block("#a8383f",6,.35,8,0,-.175,0), disc("#f4ecdd",2.75,0,.004,0), disc("#e6d9c2",2.2,0,.006,0)];
    for (const x of [-2.95,2.95]) list.push(block("#e8c25a",.1,.1,8,x,.05,0));
    for (const z of [-3.95,3.95]) list.push(block("#e8c25a",6,.1,.1,0,.05,z));
    return mergeGeometries(list);
  }
  if (art !== "place_christmas") return null;
  const list = [block("#5b3a28",16,.3,22,0,-.16,0)];
  for (let i=0; i<10; i++) list.push(block(i%2 ? "#a9764a" : "#b5824f",1.58,.02,22,-7.2+i*1.6,-.005,0));
  // Rug under the tree, with the train's track, and firelight in front of the hearth.
  list.push(disc("#d9b070",5.2,0,.006,-7.4,1.15), disc("#e8c384",3.6,0,.008,-8.4,1.15));
  list.push(disc("#7d2f3c",3.9,0,.01,-5.2), disc("#f0dcb6",3.6,0,.011,-5.2), disc("#8f3a45",3.4,0,.012,-5.2));
  list.push(paint(new THREE.RingGeometry(3.02,3.18,48).rotateX(-Math.PI/2).translate(0,.014,-5.2),"#5a4632"));
  list.push(disc("#c9a0a0",2.6,-3.4,.006,4.8), disc("#d8b6b0",2.1,-3.4,.008,4.8));
  // Fireplace and stockings along the far wall, a snowy window down the left.
  list.push(block("#6d4a3a",16,3,.4,0,1.5,-11.4), block("#8b5a48",5,2.3,.9,0,1.15,-11.1), block("#e9d8bd",5.6,.25,1.2,0,2.4,-11));
  list.push(block("#231612",2.4,1.4,.2,0,.7,-10.7), block("#ff9a3c",1.5,.6,.2,0,.35,-10.6), block("#ffd25e",.8,.4,.2,0,.3,-10.5));
  ["#c9353f","#2f8a63","#c9353f"].forEach((color,i) => list.push(block(color,.4,.8,.2,-1.4+i*1.4,1.8,-10.4), block("#ffffff",.46,.2,.24,-1.4+i*1.4,2.2,-10.4)));
  list.push(block("#6d4a3a",.4,1.2,22,-8.3,.6,0));
  for (const z of [-4,4]) list.push(block("#e9d8bd",.5,1.4,3.4,-8.3,1.6,z), block("#9cc4f2",.54,1,3,-8.3,1.7,z), block("#ffffff",.6,.2,3.2,-8.2,1.1,z));
  return mergeGeometries(list);
}
