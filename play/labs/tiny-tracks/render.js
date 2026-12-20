// Tiny Tracks renderer: the island diorama, wooden track, toy train and
// effects, drawn with Three.js r170. Baked islands and track have a procedural fallback. The scene renders to
// a multisampled HDR target, then one pass adds tilt-shift blur, ACES tone
// mapping and a vignette (r170 skips tone mapping when rendering to a target).
import { harbourToys } from './harbour.js';
import * as THREE from './vendor/three.module.min.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const options = new URLSearchParams(location.search);
const useBakes = options.get('baked') !== '0';
const useKit = options.has('kit') ? options.get('kit') !== '0' : useBakes;
const TT = window.TT;
const H = TT.HSTEP;
const SEA_Y = -0.16;
const BASE_Y = -0.75;
const TRACK_LIFT = 0.012;

const PAL = {
  sky: new THREE.Color('#d6ecef'),
  grass: [new THREE.Color('#7cc05a'), new THREE.Color('#8fcb5f'), new THREE.Color('#a9d36a'), new THREE.Color('#c2d978')],
  grassAlt: [new THREE.Color('#74b955'), new THREE.Color('#87c55a'), new THREE.Color('#a1cd66'), new THREE.Color('#bad374')],
  sand: new THREE.Color('#ead7a4'),
  soil: new THREE.Color('#b98a5a'),
  soilDark: new THREE.Color('#7a5638'),
  wood: new THREE.Color('#e7c89a'),
  woodEdge: new THREE.Color('#c99f6c'),
  groove: new THREE.Color('#9c7548'),
  post: new THREE.Color('#9b6f45'),
  rock: new THREE.Color('#9aa3a6'),
  leaf: [new THREE.Color('#4f9a48'), new THREE.Color('#62ad4c'), new THREE.Color('#3f8a4a')],
  trunk: new THREE.Color('#7b5534'),
  roof: [new THREE.Color('#e3a63a'), new THREE.Color('#d9653f'), new THREE.Color('#5d8fb0')],
  wall: new THREE.Color('#f4ead6')
};

function std(colour, opts) {
  return new THREE.MeshStandardMaterial(Object.assign({ color: colour, roughness: 0.82, metalness: 0 }, opts || {}));
}
const vertexMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });

// ---------------------------------------------------------------- geometry
function roundedBlock(size, top, bottom, radius, bevel) {
  const s = size / 2 - bevel, r = Math.min(radius, s - 0.001);
  const shape = new THREE.Shape();
  shape.moveTo(-s + r, -s); shape.lineTo(s - r, -s); shape.quadraticCurveTo(s, -s, s, -s + r);
  shape.lineTo(s, s - r); shape.quadraticCurveTo(s, s, s - r, s); shape.lineTo(-s + r, s);
  shape.quadraticCurveTo(-s, s, -s, s - r); shape.lineTo(-s, -s + r); shape.quadraticCurveTo(-s, -s, -s + r, -s);
  const depth = Math.max(0.01, top - bottom - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 3 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bottom + bevel, 0);
  return g.index ? g.toNonIndexed() : g;
}
function paint(geo, fn) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    fn(c, pos.getX(i), pos.getY(i), pos.getZ(i), nor.getY(i));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
// Merge parts keeping only position, normal and colour (parts differ in uv/index).
function merge(parts) {
  const clean = parts.map(g => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') n.deleteAttribute(k);
    if (!n.attributes.normal) n.computeVertexNormals();
    return n;
  });
  return mergeGeometries(clean);
}
function solid(geo, colour) { return paint(geo, c => c.copy(colour)); }
function shade(geo, colour, lo, hi, amount) {
  // Darker towards the base: a cheap stand-in for baked AO.
  return paint(geo, (c, x, y) => { c.copy(colour).multiplyScalar(1 - amount * (1 - THREE.MathUtils.smoothstep(y, lo, hi))); });
}
function at(geo, x, y, z, ry) { if (ry) geo.rotateY(ry); geo.translate(x, y, z); return geo; }

// Ribbon along a centreline: a plank with width and thickness, for track.
function ribbon(pts, width, thick, colour, edge) {
  const pos = [], col = [], idx = [];
  const n = pts.length;
  const cTop = colour, cSide = edge || colour;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    let tx = q.x - o.x, tz = q.z - o.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    // Quarter-round the birch shoulders while keeping the joint centre exact.
    let half = width / 2;
    if (useBakes && colour === PAL.wood) {
      if (i === 0 || i === n-1) half -= .041;
      else if (i === 1 || i === n-2) half -= .007;
    }
    const nx = -tz * half, nz = tx * half;
    const yt = p.y, yb = p.y - thick;
    pos.push(p.x + nx, yt, p.z + nz, p.x - nx, yt, p.z - nz, p.x + nx, yb, p.z + nz, p.x - nx, yb, p.z - nz);
    for (let k = 0; k < 2; k++) col.push(cTop.r, cTop.g, cTop.b);
    for (let k = 0; k < 2; k++) col.push(cSide.r * 0.8, cSide.g * 0.8, cSide.b * 0.8);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 4, b = (i + 1) * 4;
    idx.push(a, a + 1, b, a + 1, b + 1, b);                 // top
    idx.push(a + 2, a, b + 2, a, b, b + 2);                 // left side
    idx.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);     // right side
  }
  const s = 0, e = (n - 1) * 4;
  idx.push(s, s + 2, s + 1, s + 1, s + 2, s + 3);           // caps
  idx.push(e, e + 1, e + 2, e + 1, e + 3, e + 2);
  // Nested growth rings on the exposed end faces. Keep them in this draw.
  if (useBakes && colour === PAL.wood) {
    for (const [end, near] of [[0, 1], [n-1, n-2]]) {
      const p = pts[end], q = pts[near];
      const len = Math.hypot(p.x-q.x, p.z-q.z);
      const tx = (p.x-q.x)/len, tz = (p.z-q.z)/len;
      for (const radius of [.055, .10, .145]) {
        const start = pos.length / 3;
        for (let j = 0; j <= 12; j++) {
          const angle = j * Math.PI / 12;
          for (const dr of [0, .005]) {
            const u = (radius+dr)*Math.cos(angle);
            pos.push(p.x-tz*u+tx*.001, p.y-thick+(.34*radius+dr)*Math.sin(angle), p.z+tx*u+tz*.001);
            col.push(PAL.groove.r, PAL.groove.g, PAL.groove.b);
          }
          const v = start+j*2;
          if (j) idx.push(v-2,v-1,v, v,v-1,v+1);
        }
      }
    }
  }
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

// Centreline of a piece in world space.
function pieceLine(L, x, y, p, r) {
  const rot = TT.PIECES[p].rots[r], c = TT.cell(L, x, y);
  const a = TT.MID[rot[0]], b = TT.MID[rot[2]];
  const y0 = (TT.rail(c) + rot[1]) * H + TRACK_LIFT, y1 = (TT.rail(c) + rot[3]) * H + TRACK_LIFT;
  const pts = [], n = 24;
  const straight = ((rot[0] + 2) & 3) === rot[2];
  if (straight) {
    for (let i = 0; i <= n; i++) { const u = i / n, e = u * u * (3 - 2 * u); pts.push({ x: x + a[0] + (b[0] - a[0]) * u, z: y + a[1] + (b[1] - a[1]) * u, y: y0 + (y1 - y0) * e }); }
  } else {
    const ox = x + a[0] + b[0], oz = y + a[1] + b[1];
    const t0 = Math.atan2(y + a[1] - oz, x + a[0] - ox), t1 = Math.atan2(y + b[1] - oz, x + b[0] - ox);
    let d = t1 - t0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    for (let i = 0; i <= n; i++) { const t = t0 + d * i / n; pts.push({ x: ox + Math.cos(t) * 0.5, z: oz + Math.sin(t) * 0.5, y: y0 }); }
  }
  return { pts, ground: c.h * H, water: c.t === 'water' };
}
function offsetLine(pts, off, dy) {
  return pts.map((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    let tx = q.x - o.x, tz = q.z - o.z; const tl = Math.hypot(tx, tz) || 1;
    return { x: p.x - tz / tl * off, z: p.z + tx / tl * off, y: p.y + dy };
  });
}
// Wooden toy track: a birch plank with two grooves, posts under ramps, rails on bridges.
function trackGeometry(L, x, y, p, r) {
  const { pts, ground, water } = pieceLine(L, x, y, p, r);
  const parts = [ribbon(pts, 0.44, 0.07, PAL.wood, PAL.woodEdge)];
  for (const off of [-0.105, 0.105]) parts.push(ribbon(offsetLine(pts, off, 0.003), 0.045, 0.004, PAL.groove));
  if (p === 'R' || water) {
    const posts = water ? [0.15, 0.5, 0.85] : [0.5, 0.85];
    for (const u of posts) {
      const i = Math.round(u * (pts.length - 1)), pt = pts[i];
      const base = water ? SEA_Y - 0.25 : ground;
      const hgt = pt.y - 0.07 - base;
      if (hgt < 0.06) continue;
      for (const side of [-0.16, 0.16]) {
        const q = offsetLine([pts[Math.max(0, i - 1)], pt, pts[Math.min(pts.length - 1, i + 1)]], side, 0)[1];
        parts.push(solid(at(new THREE.BoxGeometry(0.06, hgt, 0.06), q.x, base + hgt / 2, q.z), PAL.post));
      }
    }
  }
  if (water) for (const off of [-0.25, 0.25]) parts.push(ribbon(offsetLine(pts, off, 0.12), 0.035, 0.035, PAL.post));
  return merge(parts);
}

// --------------------------------------------------------------- props
function tree(x, y, base, seed, tall) {
  const parts = [], k = seed % 3;
  const trunkH = tall ? 0.28 : 0.2;
  parts.push(shade(at(new THREE.CylinderGeometry(0.035, 0.05, trunkH, 6), x, base + trunkH / 2, y), PAL.trunk, base, base + trunkH, 0.3));
  if (k === 0) {
    for (let i = 0; i < 3; i++) {
      const r = 0.26 - i * 0.06, h = 0.26;
      parts.push(shade(at(new THREE.ConeGeometry(r, h, 7), x, base + trunkH + 0.06 + i * 0.13, y, seed), PAL.leaf[2], base, base + 0.8, 0.35));
    }
  } else {
    const r = 0.2 + (seed % 5) * 0.012;
    parts.push(shade(at(new THREE.IcosahedronGeometry(r, 1), x, base + trunkH + r * 0.75, y), PAL.leaf[k], base + 0.1, base + 0.7, 0.4));
    parts.push(shade(at(new THREE.IcosahedronGeometry(r * 0.62, 1), x + 0.09, base + trunkH + r * 1.35, y - 0.05), PAL.leaf[k], base + 0.1, base + 0.8, 0.3));
  }
  return parts;
}
function house(x, y, base, seed) {
  const parts = [], roof = PAL.roof[seed % 3], ry = (seed % 2) * Math.PI / 2;
  const g = new THREE.BoxGeometry(0.5, 0.34, 0.42); g.rotateY(ry); g.translate(x, base + 0.17, y);
  parts.push(shade(g, PAL.wall, base, base + 0.34, 0.25));
  const rf = new THREE.CylinderGeometry(0.0, 0.42, 0.24, 4, 1); rf.rotateY(Math.PI / 4 + ry); rf.scale(1, 1, 0.82); rf.translate(x, base + 0.46, y);
  parts.push(solid(rf, roof));
  const door = new THREE.BoxGeometry(0.1, 0.16, 0.02); door.translate(0, 0.08, 0.215); door.rotateY(ry); door.translate(x, base, y);
  parts.push(solid(door, PAL.trunk));
  for (const wx of [-0.15, 0.15]) {
    const w = new THREE.BoxGeometry(0.08, 0.08, 0.02); w.translate(wx, 0.2, 0.215); w.rotateY(ry); w.translate(x, base, y);
    parts.push(solid(w, new THREE.Color('#8fc7e0')));
  }
  return parts;
}
function rock(x, y, base, seed) {
  const g = new THREE.DodecahedronGeometry(0.3, 0);
  g.scale(1, 0.75 + (seed % 3) * 0.1, 0.9); g.rotateY(seed); g.translate(x, base + 0.16, y);
  const g2 = new THREE.DodecahedronGeometry(0.16, 0); g2.rotateY(seed * 2); g2.translate(x + 0.2, base + 0.08, y + 0.16);
  return [shade(g, PAL.rock, base, base + 0.4, 0.35), shade(g2, PAL.rock, base, base + 0.2, 0.3)];
}

// ---------------------------------------------------------------- water
function waterMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uShoal: { value: new THREE.Vector4(99,99,1,1) },
      uMooring: { value: new THREE.Vector4(99,99,99,99) }, uTint: { value: new THREE.Vector3(1,1,1) }, uBaked: { value: false }, uTime: { value: 0 }, uDist: { value: null }, uRect: { value: new THREE.Vector4() },
      uSky: { value: PAL.sky.clone() }, uCentre: { value: new THREE.Vector2() }, uRadius: { value: 10 }
    },
    vertexShader: `
      varying vec3 vW;
      uniform float uTime;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += sin(w.x * 1.7 + uTime * 1.1) * 0.008 + cos(w.z * 2.1 + uTime * 0.9) * 0.008;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      varying vec3 vW;
      uniform vec4 uShoal; uniform vec4 uMooring; uniform vec3 uTint; uniform bool uBaked; uniform float uTime; uniform sampler2D uDist; uniform vec4 uRect;
      uniform vec3 uSky; uniform vec2 uCentre; uniform float uRadius;
      void main() {
        vec2 uv = (vW.xz - uRect.xy) / uRect.zw;
        float d = texture2D(uDist, uv).r * 4.0;              // cells from the nearest land
        vec3 shallow = vec3(0.36, 0.80, 0.76), mid = vec3(0.13, 0.58, 0.66), deep = vec3(0.07, 0.36, 0.52);
        vec3 col = mix(shallow, mid, smoothstep(0.0, 1.1, d));
        col = mix(col, deep, smoothstep(1.0, 3.6, d));
        vec2 shelf = vW.xz * vec2(3.1,4.7);
        float wave = sin(shelf.x + sin(shelf.y + uTime*.54)) * cos(shelf.y - uTime*.66);
        float depth = d * (1. + .17*wave);
        col = mix(col, vec3(.25,.87,.78), .42*(1.-smoothstep(.1,1.4,depth)));
        col *= 1. + .033*wave;
        float ripple = sin(d * 26.0 - uTime * 2.2) * 0.5 + 0.5;
        float foam = 1.0 - smoothstep(0.0, 0.16, depth - 0.05 * ripple);
        foam += (1.0 - smoothstep(0.0, 0.04, abs(depth - 0.3 - 0.06 * sin(uTime * 0.8)))) * 0.18;
        col = mix(col, vec3(0.97, 0.99, 1.0), clamp(foam, 0.0, 1.0) * 0.85);
        if (uBaked) {
          vec2 p = vW.xz * 5.0;
          float nets = sin(p.x + sin(p.y + uTime)) + cos(p.y + sin(p.x - .6*uTime));
          col += vec3(.07,.09,.07) * (1.0-smoothstep(.0,.34,abs(nets))) * (1.0-smoothstep(.2,1.65,d));
          // Offset the same distance field for a soft contact shadow at the waterline.
          float shadow = texture2D(uDist, uv - vec2(.09,-.09)/uRect.zw).r * 4.;
          col *= .76 + .24*smoothstep(.0,.17,shadow);
          col = mix(col, vec3(.025,.28,.44), .38*smoothstep(.5,3.6,d));
        }
        if (uMooring.z < 90.) {
          // Reuse the sea pass for hull contact, a broken reflection and buoy rings.
          vec2 q = vW.xz - uMooring.xy;
          vec2 local = mat2(.857,.514,-.514,.857)*q;
          float hull = length(local*vec2(1.6,3.3));
          float buoy = length(vW.xz-uMooring.zw);
          col *= .58+.42*smoothstep(.44,1.12,min(hull,buoy*4.));
          float rim = min(abs(hull-1.02-wave*.09),abs(buoy-.24-.04*ripple)*3.);
          col += vec3(.24,.24,.19)*(1.-smoothstep(.008,.068,rim));
          float mirror = length((q-vec2(wave*.085,.27))*vec2(3.1,2.2));
          col = mix(col,vec3(.095,.37,.44),.34*(1.-smoothstep(.16,1.,mirror)));
        }
        if (uShoal.x < 90.) {
          vec2 delta = (vW.xz-uShoal.xy)/uShoal.zw;
          float surf = length(delta) + .09*wave;
          col *= .65+.35*smoothstep(.75,1.24,surf);
          float wash = 1.-smoothstep(.02,.125,abs(surf-1.-.055*ripple));
          col += vec3(.35,.39,.34)*wash*(.63+.37*sin(7.*delta.x+uTime));
        }
        float sp = sin(vW.x * 9.0 + uTime * 1.3) * sin(vW.z * 8.0 - uTime * 1.1);
        col += smoothstep(0.985, 1.0, sp) * 0.08 * smoothstep(0.6, 2.0, d);
        float fade = smoothstep(uRadius * 0.55, uRadius, length(vW.xz - uCentre));
        gl_FragColor = vec4(mix(col, uSky, fade)*uTint, 1.0);
      }`
  });
}
function distanceTexture(L, margin, res) {
  const W = (L.w + margin * 2) * res, Hh = (L.h + margin * 2) * res, data = new Uint8Array(W * Hh * 4);
  const land = [];
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const c = TT.cell(L, x, y); if (c.t !== 'water' && c.t !== 'void') land.push([x, y]); }
  for (let py = 0; py < Hh; py++) for (let px = 0; px < W; px++) {
    const wx = px / res - margin - 0.5, wz = py / res - margin - 0.5;
    let best = 9;
    for (const [lx, ly] of land) {
      const dx = Math.max(0, Math.abs(wx - lx) - 0.47), dz = Math.max(0, Math.abs(wz - ly) - 0.47);
      const d = Math.hypot(dx, dz); if (d < best) best = d;
    }
    const v = Math.min(255, Math.round(best / 4 * 255));
    const i = (py * W + px) * 4; data[i] = v; data[i + 1] = v; data[i + 2] = v; data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, W, Hh, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { tex, rect: new THREE.Vector4(-margin - 0.5, -margin - 0.5, L.w + margin * 2, L.h + margin * 2) };
}

// ------------------------------------------------------------ post pass
function postMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { tScene: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uFocus: { value: 0.5 }, uBlur: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D tScene; uniform vec2 uRes; uniform float uFocus, uBlur;
      vec3 aces(vec3 x) { x *= 0.85; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main() {
        float band = abs(vUv.y - uFocus);
        float r = smoothstep(0.17, 0.5, band) * 7.0 * uBlur;
        vec3 sum = texture2D(tScene, vUv).rgb; float wsum = 1.0;
        if (r > 0.05) {
          for (int i = 1; i < 16; i++) {
            float fi = float(i);
            float a = fi * 2.39996, rad = sqrt(fi / 15.0) * r;
            vec2 o = vec2(cos(a), sin(a)) * rad / uRes;
            sum += texture2D(tScene, vUv + o).rgb; wsum += 1.0;
          }
        }
        vec3 c = aces(sum / wsum);
        c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.08);
        vec2 v = vUv - 0.5; c *= 1.0 - dot(v, v) * 0.42;
        gl_FragColor = vec4(toSRGB(clamp(c, 0.0, 1.0)), 1.0);
      }`,
    depthTest: false, depthWrite: false
  });
}

// =============================================================== Diorama
// Keep the front face of a tall block clear of the next row's targets.
export function boardFrame(L) {
  if (L.def.region) {
    // Project the footprint and the siding onto the camera's horizontal
    // axis. Keep the build view centred even when a siding points right.
    const {x,y,dir}=L.start;
    const centre=new THREE.Vector3((L.w-1)/2,.24,(L.h-1)/2);
    const frameAt=yaw=>{
      const a=Math.cos(yaw), b=-Math.sin(yaw);
      const half=((L.w-2)*Math.abs(a)+(L.h-2)*Math.abs(b))/2;
      const tail=(x-centre.x-1.5*TT.DX[dir])*a+(y-centre.z-1.5*TT.DY[dir])*b;
      const lo=Math.min(-half,tail-.25), hi=Math.max(half,tail+.25);
      const delta=(hi+lo)/2;
      return {fitSpan:Math.max(hi-lo+.65,L.h*.85),
        target:new THREE.Vector3(centre.x+a*delta,centre.y,centre.z+b*delta)};
    };
    const homeYaw=L.w>=9 ? .17 : .32;
    return {pitch:1.19,homeYaw,frameAt,...frameAt(homeYaw)};
  }
  const pitch = Math.max(L.w,L.h) >= 9 ? 1.14 : L.w >= 8 ? 1.08 : .86;
  // Allow for the buffer overhanging the near left edge.
  const extra = L.start.dir === 1 && L.start.x === 1 && L.start.y >= L.h/2 ? .42 : 0;
  return {
    pitch, fitSpan:Math.max(L.w+extra, L.h*.85)+.3,
    target:new THREE.Vector3((L.w-1-extra)/2, .1, (L.h-1)/2)
  };
}

export class Diorama {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    this.scene.background = PAL.sky.clone();
    this.camera = new THREE.PerspectiveCamera(28, 1, useKit ? 1 : 0.1, 200);
    this.yaw = 0.32; this.zoom = 1; this.pitch = 0.86;
    this.target = new THREE.Vector3();

    const hemi = new THREE.HemisphereLight('#fff4dc', '#6f8f62', 1.35);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff0d2', 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 3;
    this.sun = sun;
    this.scene.add(sun, sun.target);

    this.world = new THREE.Group(); this.scene.add(this.world);
    this.trackGroup = new THREE.Group(); this.scene.add(this.trackGroup);
    this.fx = new THREE.Group(); this.scene.add(this.fx);
    this.pieceMeshes = new Map();

    this.water = new THREE.Mesh(new THREE.PlaneGeometry(80, 80, 60, 60), waterMaterial());
    this.water.rotation.x = -Math.PI / 2; this.water.position.y = SEA_Y;
    this.water.receiveShadow = false;
    this.scene.add(this.water);
    this.toys = harbourToys();
    this.scene.add(this.toys.group);

    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial());
    this.postScene = new THREE.Scene(); this.postScene.add(this.post);
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.tiltShift = true;

    this.ray = new THREE.Raycaster();
    this.pickers = [];
    this.puffs = []; this.flying = []; this.markers = [];
    this.time = 0;
    this.followTarget = new THREE.Vector3();
    this.runFocus = 0;
    this.buildTrain();
    if (useKit) {
      import('./kit.js').then(m => m.loadKit()).then(kit => {
        this.kit = kit;
        if (!this.L) return;
        this.setLayout(this.layout || {});
      }).catch(error => console.warn('Using procedural track', error));
    }
    this.resize();
  }

  // ------------------------------------------------------------ level
  build(L) {
    this.runFocus = 0;
    this.signals?.dispose();
    this.signals = null;
    this.L = L;
    this.derailed = null;
    this.toys.group.visible = false;
    this.toys.enter(L);
    this.water.material.uniforms.uShoal.value.set(99,99,1,1);
    this.water.material.uniforms.uMooring.value.set(99,99,99,99);
    if (this.baked) {
      this.baked.map.dispose();
      this.baked.dispose();
      this.baked = null;
    }
    this.sun.color.set('#fff0d2');
    this.water.material.uniforms.uBaked.value = false;
    this.water.material.uniforms.uTint.value.set(1,1,1);
    this.terrain = new THREE.Group();
    const disposeAll = g => g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    disposeAll(this.world); this.world.clear();
    this.world.add(this.terrain);
    disposeAll(this.trackGroup); this.trackGroup.clear(); this.pieceMeshes.clear();
    this.clearFx();
    const land = [], decor = [];
    let seed = 7;
    const blocks = {};
    const blockGeo = h => blocks[h] || (blocks[h] = roundedBlock(1, h * H, BASE_Y, 0.08, 0.035));
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      const c = TT.cell(L, x, y); seed = (seed * 31 + x * 7 + y * 13) % 997;
      if (c.t === 'water' || c.t === 'void') continue;
      const h = c.h, top = h * H;
      const coast = [0, 1, 2, 3].some(e => { const n = TT.cell(L, x + TT.DX[e], y + TT.DY[e]); return !n || n.t === 'water'; });
      const g = blockGeo(h).clone();
      const grass = ((x + y) % 2 ? PAL.grassAlt : PAL.grass)[Math.min(3, h)];
      const topCol = coast && h === 0 ? grass.clone().lerp(PAL.sand, 0.35) : grass;
      paint(g, (col, px, py, pz, ny) => {
        if (ny > 0.6 && py > top - 0.03) col.copy(topCol);
        else {
          const k = THREE.MathUtils.smoothstep(py, BASE_Y, top);
          col.copy(PAL.soilDark).lerp(PAL.soil, k);
          if (py > top - 0.07) col.lerp(topCol, 0.65);
          if (h === 0 && py < SEA_Y + 0.05 && py > SEA_Y - 0.1) col.lerp(PAL.sand, 0.5);
        }
      });
      g.translate(x, 0, y);
      land.push(g);
      if (c.t === 'tree') decor.push(...tree(x, y, top, seed, seed % 2));
      if (c.t === 'house') decor.push(...house(x, y, top, seed));
      if (c.t === 'rock') decor.push(...rock(x, y, top, seed));
    }
    // Small scatter: tufts and pebbles on empty coastal cells, away from the track's middle.
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      const c = TT.cell(L, x, y);
      if (c.t !== 'land' || TT.isStart(L, x, y) || TT.isDock(L, x, y)) continue;
      const r1 = ((x * 73 + y * 151) % 100) / 100;
      for (const [ox, oz] of [[-0.4, -0.38], [0.38, 0.41]]) {
        const g = new THREE.ConeGeometry(0.035, 0.09, 4); g.translate(x + ox * (0.8 + r1 * 0.2), c.h * H + 0.04, y + oz);
        decor.push(solid(g, PAL.leaf[1]));
      }
    }
    const landMesh = new THREE.Mesh(merge(land), vertexMat);
    landMesh.receiveShadow = true; landMesh.castShadow = true;
    this.terrain.add(landMesh);
    if (decor.length) {
      const d = new THREE.Mesh(merge(decor), vertexMat);
      d.castShadow = true; d.receiveShadow = true;
      this.terrain.add(d);
    }
    this.buildStation(L); this.buildDock(L); this.buildPickups(L);
    this.buildWaterBed(L);
    if (L.def.region && window.TT_REGION) this.signals = window.TT_REGION.signals(this,L);
    if (useBakes) {
      const terrain = this.terrain;
      import('./baked.js').then(m => m.loadIsland(this, L, terrain))
        .catch(error => console.warn('Using procedural island', error));
    }
    // Pickers: one invisible box per cell top.
    this.pickers = [];
    const pickMat = new THREE.MeshBasicMaterial({ visible: false });
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      const c = TT.cell(L, x, y); if (c.t === 'void' || c.feature?.kind==='bore') continue;
      const top = c.t === 'water' ? (c.deck == null ? SEA_Y : c.deck*H) : c.h * H;
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), pickMat);
      m.position.set(x, top - 0.05, y); m.userData = { x, y };
      this.world.add(m); this.pickers.push(m);
    }
    // Water distance field and camera framing.
    const df = distanceTexture(L, 6, 10);
    const wm = this.water.material.uniforms;
    if (wm.uDist.value) wm.uDist.value.dispose();
    wm.uDist.value = df.tex; wm.uRect.value.copy(df.rect);
    wm.uCentre.value.set((L.w - 1) / 2, (L.h - 1) / 2);
    wm.uRadius.value = Math.max(L.w, L.h) * 1.25 + 4;
    const frame = boardFrame(L);
    this.target.copy(frame.target);
    this.frameAt = frame.frameAt;
    this.homeYaw = frame.homeYaw ?? .32;
    if (this.frameAt) this.yaw=this.homeYaw;
    this.pitch = frame.pitch;
    this.fitSpan = frame.fitSpan;
    const sh = this.sun.shadow.camera, ext = Math.max(L.w, L.h) * 0.75 + 1;
    sh.left = -ext; sh.right = ext; sh.top = ext; sh.bottom = -ext; sh.near = 0.5; sh.far = 40; sh.updateProjectionMatrix();
    this.sun.position.copy(this.target).add(new THREE.Vector3(-5, 9, 4));
    this.sun.target.position.copy(this.target);
    this.resize();
    this.placeTrainAtStart();
  }
  buildWaterBed(L) {
    // Sandy shelf under the sea around the island so shallows read as shallow.
    const parts = [];
    for (let y = -1; y <= L.h; y++) for (let x = -1; x <= L.w; x++) {
      const c = TT.cell(L, x, y);
      if (c && c.t !== 'water') continue;
      const g = new THREE.BoxGeometry(1.0, 0.1, 1.0); g.translate(x, SEA_Y - 0.35, y);
      parts.push(solid(g, PAL.sand.clone().multiplyScalar(0.85)));
    }
    const m = new THREE.Mesh(merge(parts), vertexMat); m.receiveShadow = true;
    this.world.add(m);
  }
  buildStation(L) {
    const s = L.start, c = TT.cell(L, s.x, s.y), top = c.h * H, ang = -Math.atan2(TT.DY[s.dir], TT.DX[s.dir]);
    const g = new THREE.Group(); g.position.set(s.x, top, s.y); g.rotation.y = ang;
    const parts = [];
    // Siding behind the station (into the water), plank and posts.
    const back = [];
    for (let i = 0; i <= 12; i++) back.push({ x: -1.45 + i * (1.45 / 12), z: 0, y: TRACK_LIFT });
    parts.push(ribbon(back.concat([{ x: 0.5, z: 0, y: TRACK_LIFT }]), 0.44, 0.07, PAL.wood, PAL.woodEdge));
    for (const off of [-0.105, 0.105]) parts.push(ribbon(offsetLine(back.concat([{ x: 0.5, z: 0, y: TRACK_LIFT }]), off, 0.003), 0.045, 0.004, PAL.groove));
    for (const px of [-0.7, -1.3]) for (const pz of [-0.16, 0.16]) parts.push(solid(at(new THREE.BoxGeometry(0.06, 0.5, 0.06), px, -0.25, pz), PAL.post));
    parts.push(solid(at(new THREE.BoxGeometry(0.7, 0.06, 0.26), -0.1, 0.03, 0.36), PAL.woodEdge));
    for (const px of [-0.38, 0.18]) parts.push(solid(at(new THREE.BoxGeometry(0.04, 0.42, 0.04), px, 0.24, 0.45), PAL.post));
    const roof = new THREE.BoxGeometry(0.76, 0.04, 0.38); roof.rotateX(-0.25); roof.translate(-0.1, 0.47, 0.36);
    parts.push(solid(roof, PAL.roof[1]));
    parts.push(solid(at(new THREE.BoxGeometry(0.3, 0.1, 0.02), -0.1, 0.36, 0.5), new THREE.Color('#2f5d7a')));
    const m = new THREE.Mesh(merge(parts), vertexMat);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    this.station = g;
    this.world.add(g);
  }
  buildDock(L) {
    const d = L.dock, c = TT.cell(L, d.x, d.y), top = c.h * H;
    const inward = d.from; // the train arrives through this edge
    const ang = -Math.atan2(-TT.DY[inward], -TT.DX[inward]);
    const g = new THREE.Group(); g.position.set(d.x, top, d.y); g.rotation.y = ang;
    const parts = [];
    const line = [{ x: -0.5, z: 0, y: TRACK_LIFT }, { x: 0.12, z: 0, y: TRACK_LIFT }];
    parts.push(ribbon(line, 0.44, 0.07, PAL.wood, PAL.woodEdge));
    for (const off of [-0.105, 0.105]) parts.push(ribbon(offsetLine(line, off, 0.003), 0.045, 0.004, PAL.groove));
    parts.push(solid(at(new THREE.BoxGeometry(0.08, 0.16, 0.36), 0.2, 0.08, 0), new THREE.Color('#c0392b')));
    parts.push(solid(at(new THREE.BoxGeometry(0.06, 0.06, 0.44), 0.2, 0.18, 0), PAL.post));
    // Flag pole and crates.
    parts.push(solid(at(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 6), 0.3, 0.36, -0.34), PAL.post));
    const flag = new THREE.BoxGeometry(0.22, 0.13, 0.01); flag.translate(0.42, 0.64, -0.34);
    parts.push(solid(flag, new THREE.Color('#f0c419')));
    for (const [cx, cz, cy] of [[0.0, 0.36, 0], [0.2, 0.36, 0], [0.1, 0.36, 0.14]]) parts.push(shade(at(new THREE.BoxGeometry(0.15, 0.13, 0.15), cx, cy + 0.065, cz), PAL.woodEdge, 0, 0.3, 0.2));
    const m = new THREE.Mesh(merge(parts), vertexMat);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    this.dockRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.44, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
    this.dockRing.rotation.x = -Math.PI / 2; this.dockRing.position.set(d.x, top + 0.09, d.y);
    this.dock = g;
    this.world.add(g, this.dockRing);
  }
  buildPickups(L) {
    for (const p of L.pickups) {
      const c = TT.cell(L, p.x, p.y), top = c.h * H, parts = [];
      for (const [ox, oz] of [[-0.38, -0.36], [-0.38, 0.36]]) {
        parts.push(shade(at(new THREE.BoxGeometry(0.16, 0.14, 0.16), p.x + ox, top + 0.07, p.y + oz), PAL.woodEdge, top, top + 0.15, 0.25));
        parts.push(solid(at(new THREE.SphereGeometry(0.05, 8, 6), p.x + ox, top + 0.16, p.y + oz), new THREE.Color(TT.CARGO[L.cargo].colour)));
      }
      const sign = new THREE.BoxGeometry(0.02, 0.14, 0.2); sign.translate(p.x + 0.42, top + 0.3, p.y);
      parts.push(solid(sign, new THREE.Color('#f7f1e1')));
      parts.push(solid(at(new THREE.BoxGeometry(0.03, 0.3, 0.03), p.x + 0.42, top + 0.15, p.y), PAL.post));
      const m = new THREE.Mesh(merge(parts), vertexMat);
      m.castShadow = true; this.world.add(m);
    }
  }

  // ------------------------------------------------------------ pieces
  fitTermini(joins) {
    // Preserve the existing station and dock group transforms (+X forward).
    for (const [group, name, cell, edge] of [
      [this.station,'Station',this.L.start,1], [this.dock,'Dock',this.L.dock,3]
    ]) {
      const mask = joins[TT.key(cell.x,cell.y)] ? 1 << edge : 0;
      if (group.userData.mask === mask) continue;
      group.userData.mask = mask;
      const mesh = group.children[0];
      mesh.geometry.dispose();
      mesh.geometry = this.kit.geometry(name,1,0,0,0,false,mask);
      mesh.material = this.kit.material;
    }
  }
  pieceShape(x, y, p, r, locked = false, mask = 0) {
    const c = TT.cell(this.L,x,y);
    const [shape,rotation] = this.signals?.shape(c,p,r,locked) || [p,r];
    return this.kit
      ? this.kit.geometry(shape,rotation,x,TT.rail(c)*H,y,locked,mask)
      : trackGeometry(this.L,x,y,p,r);
  }
  setLayout(layout) {
    this.layout = layout;
    const L = this.L, seen = new Set();
    const all = Object.assign({}, layout);
    for (const k in L.locked) all[k] = L.locked[k];
    const joins = this.kit?.connections(L,all);
    if (joins) this.fitTermini(joins);
    this.signals?.layout(all);
    for (const k in all) {
      const pc = all[k]; if (!pc) continue;
      const placement = k + ':' + pc.p + pc.r;
      if (this.signals?.hidden(k)) continue;
      const id = placement + (joins ? ':kit'+(joins[k] || 0) : '');
      seen.add(k);
      const cur = this.pieceMeshes.get(k);
      if (cur && cur.userData.id === id) continue;
      if (cur) { this.trackGroup.remove(cur); cur.geometry.dispose(); }
      const [x, y] = k.split(',').map(Number);
      const m = new THREE.Mesh(this.pieceShape(x,y,pc.p,pc.r,pc.locked,joins?.[k]), this.kit?.material || vertexMat);
      m.castShadow = !this.baked; m.receiveShadow = true;
      const born = cur?.userData.placement === placement ? cur.userData.born : this.time;
      m.userData = { id, placement, born, x, y };
      this.trackGroup.add(m); this.pieceMeshes.set(k, m);
    }
    for (const [k, m] of this.pieceMeshes) if (!seen.has(k)) { this.trackGroup.remove(m); m.geometry.dispose(); this.pieceMeshes.delete(k); }
  }
  // Translucent piece that follows a drag.
  setGhostPiece(x, y, p, r, ok) {
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost.geometry.dispose(); this.ghost = null; }
    if (p == null) return;
    const g = this.pieceShape(x,y,p,r);
    this.ghost = new THREE.Mesh(g, this.kit?.ghost(ok) || new THREE.MeshBasicMaterial({ color: ok ? '#ffffff' : '#ff6b5a', transparent: true, opacity: 0.55, depthWrite: false }));
    this.ghost.position.y = 0.06;
    this.scene.add(this.ghost);
  }
  // These overlays own both buffers and materials. Kit ghosts share materials.
  releaseOverlay(mesh) {
    if (!mesh) return;
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  // Hint glow on a cell.
  setHint(cell) {
    this.releaseOverlay(this.hint); this.hint = null;
    if (!cell) return;
    const g = this.pieceShape(cell.x,cell.y,cell.p,cell.r);
    this.hint = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.6, depthWrite: false }));
    this.hint.position.y = 0.03;
    this.scene.add(this.hint);
  }
  // Dotted preview of the route so far, with a marker where it breaks.
  setPreview(trace) {
    this.releaseOverlay(this.preview); this.preview = null;
    this.releaseOverlay(this.breakMark); this.breakMark = null;
    if (!trace) return;
    const path = TT.buildPath(this.L, Object.assign({}, trace, { end: 'dock' }));
    const dots = [];
    for (let i = path.startIndex; i < path.pts.length; i += 6) {
      const p = path.pts[i];
      dots.push(at(new THREE.SphereGeometry(0.028, 6, 4), p.x, p.y + 0.12, p.z));
    }
    if (dots.length) {
      this.preview = new THREE.Mesh(merge(dots.map(d => solid(d, new THREE.Color('#ffffff')))), new THREE.MeshBasicMaterial({ color: trace.end === 'dock' ? '#fff7c2' : '#ffffff', transparent: true, opacity: 0.85 }));
      this.scene.add(this.preview);
    }
    this.dockRing.material.opacity = trace.end === 'dock' ? 0.9 : 0;
    if (trace.brk && trace.end !== 'dock') {
      const b = trace.brk, mx = b.x - TT.DX[TT.opp(b.entry)] * 0, mz = b.y;
      const px = b.x + TT.MID[b.entry][0], pz = b.y + TT.MID[b.entry][1];
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.11, 20), new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(px, b.height * H + 0.14, pz);
      void mx; void mz;
      this.breakMark = ring; this.scene.add(ring);
    }
  }

  // ------------------------------------------------------------ train
  // Batch rigid painted parts only. Cargo and flag keep their independent pivots.
  batchPaint(group, coat = false) {
    if (!useBakes && !useKit) return;
    const parts = group.children.map(m => {
      m.updateMatrix();
      return solid(m.geometry.applyMatrix4(m.matrix), m.material.color);
    });
    group.clear();
    const material = coat ? new THREE.MeshPhysicalMaterial({
      vertexColors: true, clearcoat: .36, clearcoatRoughness: .25, roughness: .55
    }) : vertexMat;
    group.add(new THREE.Mesh(merge(parts), material));
  }
  buildTrain() {
    const red = std('#d9473a'), blue = std('#2f6fa8'), black = std('#2b2b2e', { roughness: 0.6 }), gold = std('#e8b84a', { metalness: 0.4, roughness: 0.35 });
    const woodM = std('#e2c08f');
    const wheel = (x, z) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14), black); w.rotation.x = Math.PI / 2; w.position.set(x, 0.055, z); return w; };
    const engine = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.24), red); base.position.y = 0.1;
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.24, 16), blue); boiler.rotation.z = Math.PI / 2; boiler.position.set(0.06, 0.21, 0);
    const front = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), gold); front.rotation.z = Math.PI / 2; front.position.set(0.185, 0.21, 0);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.12, 10), black); chimney.position.set(0.13, 0.33, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 14), gold); rim.rotation.x = Math.PI / 2; rim.position.set(0.13, 0.39, 0);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.17, 0.22), red); cab.position.set(-0.12, 0.215, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.26), blue); roof.position.set(-0.12, 0.315, 0);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.225), std('#9fd2e8', { roughness: 0.2 })); win.position.set(-0.12, 0.24, 0);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), gold); bell.position.set(0.0, 0.31, 0);
    engine.add(base, boiler, front, chimney, rim, cab, roof, win, bell);
    for (const x of [-0.12, 0.0, 0.13]) for (const z of [-0.12, 0.12]) engine.add(wheel(x, z));
    this.batchPaint(engine, true);
    // White flag for comic failures.
    const flag = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), std('#7b5534')); pole.position.y = 0.13;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.006), std('#ffffff')); cloth.position.set(0.06, 0.22, 0);
    flag.add(pole, cloth); flag.position.set(-0.12, 0.33, 0); flag.scale.setScalar(0.001);
    engine.add(flag); engine.userData.flag = flag;
    engine.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.engine = engine;
    this.scene.add(engine);
    this.wagons = [];
    this.woodM = woodM;
  }
  makeWagon(cargo) {
    if (this.stock) return this.stock.wagon(cargo);
    const g = new THREE.Group();
    const black = std('#2b2b2e', { roughness: 0.6 });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.24), std('#3d7a4f')); bed.position.y = 0.105;
    g.add(bed);
    for (const [w, d, x, z] of [[0.34, 0.02, 0, 0.115], [0.34, 0.02, 0, -0.115], [0.02, 0.24, 0.165, 0], [0.02, 0.24, -0.165, 0]]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), this.woodM); s.position.set(x, 0.155, z); g.add(s);
    }
    for (const x of [-0.1, 0.1]) for (const z of [-0.12, 0.12]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), black); w.rotation.x = Math.PI / 2; w.position.set(x, 0.05, z); g.add(w); }
    this.batchPaint(g);
    const items = [];
    for (let i = 0; i < 2; i++) { const it = this.makeItem(cargo); it.position.set(i ? -0.075 : 0.075, 0.13, 0); g.add(it); items.push(it); }
    g.userData.items = items;
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }
  makeItem(cargo) {
    if (this.stock) return this.stock.toy(cargo);
    const g = new THREE.Group();
    if (cargo === 'apple') {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.06, 10), std('#b07a3e')); basket.position.y = 0.03;
      g.add(basket);
      for (const [x, z, y] of [[-0.025, -0.02, 0.07], [0.025, 0.015, 0.07], [0, 0.0, 0.1], [0.02, -0.03, 0.08]]) {
        const a = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), std('#d8452f', { roughness: 0.45 })); a.position.set(x, y, z); g.add(a);
      }
    } else if (cargo === 'fish') {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.13), std('#d6b07a')); crate.position.y = 0.05;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.025, 0.132), std('#5d8fb0')); band.position.y = 0.06;
      const fish = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.06, 4, 8), std('#c7d6de', { roughness: 0.3, metalness: 0.2 })); fish.rotation.z = Math.PI / 2; fish.position.set(0, 0.11, 0);
      g.add(crate, band, fish);
    } else {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 14), std('#e8a32c', { roughness: 0.25, transparent: true, opacity: 0.92 })); jar.position.y = 0.06;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.025, 14), std('#d65a3a')); lid.position.y = 0.13;
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.04, 14), std('#fff3d6')); label.position.y = 0.06;
      g.add(jar, label, lid);
    }
    this.batchPaint(g);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  setTrain(L) {
    // Switch at a build or restart boundary. Never reset a run on async load.
    const next = this.pendingStock || this.stock;
    if (next && (this.stock !== next || this.livery !== this.reward)) {
      const old = this.engine, flag = old.userData.flag;
      this.engine = next.engine(this.reward);
      this.engine.userData.flag = flag;
      flag.position.set(-.12,.36,.075);
      this.engine.add(flag);
      this.scene.remove(old);
      this.scene.add(this.engine);
      this.releaseCar(old);
      this.livery = this.reward;
    }
    for (const w of this.wagons) {
      this.scene.remove(w);
      this.releaseCar(w);
    }
    this.stock = next;
    this.pendingStock = null;
    this.wagons = [];
    for (let i = 0; i < L.wagons; i++) { const w = this.makeWagon(L.cargo); this.scene.add(w); this.wagons.push(w); }
    this.engine.rotation.set(0, 0, 0);
    this.engine.userData.flag.scale.setScalar(0.001);
  }
  releaseCar(group) {
    group.traverse(m => {
      if (m.isInstancedMesh) m.dispose();
      // Packed meshes share buffers, procedural ones own their geometry.
      if (!this.stock && m.isMesh) m.geometry.dispose();
    });
  }
  followRun(seconds, dt) {
    if (this.signals?.inTunnel) {
      // Both mouths must fit even when the train approached from a corner.
      this.runFocus=0;
      this.updateCamera();
      return;
    }
    // Ease towards the middle of the convoy. Leave the player's build pose intact.
    if (!this.runFocus) this.followTarget.copy(this.target);
    const centre = this.engine.position.clone().lerp(this.wagons.at(-1).position,.4);
    centre.y += .12;
    this.followTarget.lerp(centre,1-Math.exp(-7*dt));
    const follow=THREE.MathUtils.smoothstep(seconds,0,1.05);
    this.runFocus = this.signals ? follow*this.signals.focus : follow;
    this.updateCamera();
  }
  placeTrainAtStart() {
    if (this.runFocus) { this.runFocus = 0; this.updateCamera(); }
    const L = this.L; if (!L) return;
    this.setTrain(L);
    const trace = TT.tracePath(L, {});
    this.runPath = TT.buildPath(L, trace);
    this.poseTrain(this.runPath, 0, 0, L.pickups.length ? L.wagons * 0 : null);
    this.showLoads(L.pickups.length ? new Array(L.wagons).fill(0) : new Array(L.wagons).fill(L.per));
  }
  showLoads(loads) {
    this.wagons.forEach((w, i) => w.userData.items.forEach((it, j) => { it.visible = j < loads[i]; }));
  }
  poseObject(o, path, s, wobble) {
    const p = TT.sampleAt(path, s);
    o.visible = !p.inside;
    o.position.set(p.x, p.y + (this.stock ? TRACK_LIFT : 0), p.z);
    o.userData.roll?.(s);
    o.rotation.set(0, -p.heading, Math.atan(p.slope) * 0.9, 'YZX');
    if (wobble) o.rotation.x = wobble;
  }
  poseTrain(path, s, v, _unused, forces) {
    this.signals?.pose(path,s);
    this.poseObject(this.engine, path, s, 0);
    this.wagons.forEach((w, i) => {
      const ws = s - (i + 1) * TT.PHYS.gap;
      this.poseObject(w, path, ws, 0);
      const f = forces ? forces[i] || 0 : 0;
      w.userData.items.forEach((it, j) => {
        const k = Math.max(0, f - 0.55) / 0.45;
        it.rotation.x = Math.sin(this.time * 38 + j * 2 + i) * 0.22 * k;
        it.position.y = 0.13 + Math.abs(Math.sin(this.time * 29 + j + i)) * 0.03 * k;
      });
    });
  }

  // ------------------------------------------------------------ effects
  clearFx() {
    if (this.signal) { this.scene.remove(this.burst); this.signal = null; }
    for (const f of this.flying) this.scene.remove(f.obj);
    for (const p of this.puffs) this.scene.remove(p.obj);
    for (const m of this.markers) this.scene.remove(m);
    this.flying = []; this.puffs = []; this.markers = [];
  }
  puff(strength) {
    this.engine.updateMatrixWorld(true);
    const p = new THREE.Vector3(0.13, 0.42, 0).applyMatrix4(this.engine.matrixWorld);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, roughness: 1 }));
    m.position.copy(p); this.scene.add(m);
    this.puffs.push({ obj: m, age: 0, life: 1.1 + strength * 0.4, vy: 0.25 + strength * 0.15 });
  }
  // One camera-facing burst follows the broken load for half a second.
  signalSpill(obj) {
    if (!this.burst) {
      const positions = [], colors = [];
      for (let i=0; i<7; i++) {
        const theta = i*Math.PI*2/7;
        for (const [r,a] of [[.215,0],[.37,-.08],[.37,.08]]) {
          positions.push(r*Math.cos(theta+a),r*Math.sin(theta+a),0);
          colors.push(1,a ? .97 : .41,a ? .77 : .015);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      this.burst = new THREE.Mesh(g,new THREE.MeshBasicMaterial({
        vertexColors:true,transparent:true,depthWrite:false,depthTest:false
      }));
      this.burst.renderOrder = 8;
    }
    this.burst.position.copy(obj.position);
    this.scene.add(this.burst);
    this.signal = {obj,age:0};
  }
  // A cargo item flies off the wagon.
  spill(ev, cargo, L) {
    const obj = this.stock ? this.stock.toy(cargo+'Broken') : this.makeItem(cargo);
    obj.scale.setScalar(this.stock ? 1.65 : 1.1);
    obj.position.set(ev.x, ev.y + 0.2, ev.z);
    const out = ev.why === 'side' ? -ev.dir : (ev.wagon % 2 ? 1 : -1);
    const nx = -Math.sin(ev.heading) * out, nz = Math.cos(ev.heading) * out;
    const fwd = ev.why === 'jolt' ? 0.2 : 0.55;
    this.scene.add(obj);
    if (this.stock && !this.derailed) this.signalSpill(obj);
    this.flying.push({ obj, vx: nx * 1.3 + Math.cos(ev.heading) * fwd, vz: nz * 1.3 + Math.sin(ev.heading) * fwd, vy: ev.why === 'jolt' ? 1.9 : 1.3, spin: 7, L, done: false });
  }
  derail(ev) {
    this.derailed = { t: 0, side: 1 };
    for (const w of this.wagons) w.userData.items.forEach(it => {
      if (!it.visible) return;
      it.visible = false;
      const p = new THREE.Vector3(); it.getWorldPosition(p);
      this.spill({ x: p.x, y: p.y - 0.15, z: p.z, heading: ev.heading + (Math.random() - 0.5), why: 'side', dir: Math.random() < 0.5 ? 1 : -1, wagon: 0 }, this.L.cargo, this.L);
    });
  }
  splash(x, z) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.09, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, SEA_Y + 0.02, z);
    this.scene.add(ring);
    this.puffs.push({ obj: ring, age: 0, life: 0.9, ring: true });
    for (let i = 0; i < 6; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ color: '#e9fbff' }));
      d.position.set(x, SEA_Y + 0.02, z); this.scene.add(d);
      const a = i / 6 * Math.PI * 2;
      this.flying.push({ obj: d, vx: Math.cos(a) * 0.5, vz: Math.sin(a) * 0.5, vy: 1.2 + (i % 2) * 0.4, spin: 0, drop: true });
    }
  }
  // Ghost marker where something went wrong on the last run (stays until the next run).
  mark(x, y, z, colour) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 10), new THREE.MeshBasicMaterial({ color: colour || '#ff5a4a', transparent: true, opacity: 0.85 }));
    m.rotation.x = Math.PI; m.position.set(x, y + 0.42, z);
    m.userData.baseY = y + 0.42;
    this.scene.add(m); this.markers.push(m);
  }
  groundAt(x, z) {
    const c = this.L && TT.cell(this.L, Math.round(x), Math.round(z));
    if (!c || c.t === 'water' || c.t === 'void') return null;
    return c.h * H;
  }

  update(dt, idle=true) {
    this.time += dt;
    const active = idle && !this.hint && !reducedMotion.matches;
    this.signals?.update(dt,active);
    const seaTime = reducedMotion.matches ? 0 : this.time;
    this.water.material.uniforms.uTime.value = seaTime;
    if (this.toys.group.visible) this.toys.update(seaTime, this, this.water.material.uniforms.uMooring.value,dt,active);
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]; p.age += dt;
      const k = p.age / p.life;
      if (p.ring) { p.obj.scale.setScalar(1 + k * 5); p.obj.material.opacity = 0.9 * (1 - k); }
      else { p.obj.position.y += p.vy * dt; p.obj.scale.setScalar(1 + k * 2.2); p.obj.material.opacity = 0.85 * (1 - k); }
      if (k >= 1) { this.scene.remove(p.obj); this.puffs.splice(i, 1); }
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i]; if (f.done) continue;
      f.vy -= 6 * dt;
      f.obj.position.x += f.vx * dt; f.obj.position.y += f.vy * dt; f.obj.position.z += f.vz * dt;
      f.obj.rotation.x += f.spin * dt; f.obj.rotation.z += f.spin * 0.7 * dt;
      const g = this.groundAt(f.obj.position.x, f.obj.position.z);
      if (f.drop) { if (f.obj.position.y < SEA_Y) { this.scene.remove(f.obj); this.flying.splice(i, 1); } continue; }
      if (g == null && f.obj.position.y < SEA_Y) {
        if (!f.splashed) { f.splashed = true; this.splash(f.obj.position.x, f.obj.position.z); if (this.onSplash) this.onSplash(); }
        f.vx *= 0.3; f.vz *= 0.3; f.vy = Math.max(f.vy, -0.4); f.spin *= 0.5;
        if (f.obj.position.y < SEA_Y - 0.35) { this.scene.remove(f.obj); this.flying.splice(i, 1); }
      } else if (g != null && f.obj.position.y < g) {
        f.obj.position.y = g;
        if (Math.abs(f.vy) > 0.6) { f.vy = -f.vy * 0.35; f.vx *= 0.6; f.vz *= 0.6; if (this.onBump) this.onBump(); }
        else { f.done = true; f.obj.rotation.set(0, f.obj.rotation.y, (Math.random() - 0.5) * 0.6); }
      }
    }
    if (this.signal) {
      const k = (this.signal.age += dt)/.55;
      this.burst.position.copy(this.signal.obj.position);
      this.burst.quaternion.copy(this.camera.quaternion);
      this.burst.scale.setScalar(.86+.38*k);
      this.burst.material.opacity = 1-THREE.MathUtils.smoothstep(k,.55,1);
      if (k >= 1) { this.scene.remove(this.burst); this.signal = null; }
    }
    for (const m of this.markers) { m.position.y = m.userData.baseY + Math.sin(this.time * 3) * 0.04; m.rotation.y += dt * 2; }
    if (this.derailed) {
      const d = this.derailed; d.t += dt;
      const k = Math.min(1, d.t / 0.5);
      this.engine.rotation.x = k * 1.35;
      this.wagons.forEach((w, i) => { w.rotation.x = Math.min(1, Math.max(0, (d.t - 0.08 * (i + 1)) / 0.5)) * -1.3; });
      const fl = this.engine.userData.flag; fl.scale.setScalar(Math.min(1, Math.max(0.001, (d.t - 0.5) / 0.25)));
      fl.children[1].rotation.y = Math.sin(this.time * 9) * 0.3;
    }
    for (const [, m] of this.pieceMeshes) {
      const age = this.time - m.userData.born;
      if (age < 0.25) { const k = age / 0.25; const s = 1 + Math.sin(k * Math.PI) * 0.12; m.scale.set(1, s, 1); m.position.y = (1 - k) * 0.08; }
      else if (m.scale.y !== 1) { m.scale.set(1, 1, 1); m.position.y = 0; }
    }
    if (this.dockRing && this.dockRing.material.opacity > 0) this.dockRing.scale.setScalar(1 + Math.sin(this.time * 3) * 0.06);
  }

  // ------------------------------------------------------------ camera & frame
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    const pr = this.renderer.getPixelRatio();
    this.rt.setSize(Math.floor(w * pr), Math.floor(h * pr));
    this.post.material.uniforms.uRes.value.set(w * pr, h * pr);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.viewW = w; this.viewH = h;
    this.updateCamera();
  }
  setViewInsets(top, bottom) { this.insetTop = top; this.insetBottom = bottom; this.updateCamera(); }
  updateCamera() {
    if (!this.fitSpan) return;
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = this.camera.aspect;
    if (this.frameAt) {
      const frame=this.frameAt(this.yaw);
      this.target.copy(frame.target);
      this.fitSpan=frame.fitSpan;
    }
    const span = this.fitSpan;
    const usable = 1 - ((this.insetTop || 0) + (this.insetBottom || 0)) / (this.viewH || 1);
    const distW = span / 2 / Math.tan(fov / 2) / aspect;
    const distH = span * 0.56 / 2 / Math.tan(fov / 2) / Math.max(0.45, usable);
    const focus = this.runFocus || 0;
    const target = focus ? this.target.clone().lerp(this.followTarget,focus) : this.target;
    const dist = Math.max(distW, distH) * 1.02 / (this.zoom * (1 + .76*focus));
    const yaw = this.yaw, pitch = this.pitch - .16*focus;
    this.camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      target.y + Math.sin(pitch) * dist,
      target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    this.camera.lookAt(target);
    // Shift the island into the space between the top bar and the tray.
    const shift = ((this.insetBottom || 0) - (this.insetTop || 0)) / 2;
    this.camera.updateMatrixWorld();
    if (this.viewW) this.camera.setViewOffset(this.viewW, this.viewH, 0, shift, this.viewW, this.viewH);
    this.post.material.uniforms.uFocus.value = 0.5 + shift / (this.viewH || 1) * 0.0 + 0.02;
  }
  pickCell(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(v, this.camera);
    const hit = this.ray.intersectObjects(this.pickers, false)[0];
    return hit ? hit.object.userData : null;
  }
  render() {
    if (this.tiltShift) {
      this.renderer.setRenderTarget(this.rt);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.post.material.uniforms.tScene.value = this.rt.texture;
      this.renderer.render(this.postScene, this.postCam);
    } else {
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.render(this.scene, this.camera);
      this.renderer.toneMapping = THREE.NoToneMapping;
    }
  }
}
