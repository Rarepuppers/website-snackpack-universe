import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';

const pieces = ['S', 'C', 'R', 'B', 'Station', 'Dock'];

// Restore metre coordinates before composing cell transforms. gltfpack stores
// unsigned positions with a node scale and offset, even under a named parent.
export async function decodeKit(url, names) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.loadAsync(url);
  scene.updateMatrixWorld(true);
  const shapes = new Map();
  for (const name of names) {
    const root = scene.getObjectByName(name);
    const meshes = [];
    root?.traverse(o => { if (o.isMesh) meshes.push(o); });
    if (meshes.length !== 1) throw Error('Missing or split kit piece '+name);
    const [mesh] = meshes;
    const g = mesh.geometry;
    if (!g.attributes.uv || !g.attributes.normal) throw Error('Invalid kit UVs or normals');
    for (const key of ['position','normal']) {
      const src = g.attributes[key];
      const attr = new THREE.BufferAttribute(new Float32Array(src.count*3), 3);
      for (let i=0; i<src.count; i++) attr.setXYZ(i,src.getX(i),src.getY(i),src.getZ(i));
      g.setAttribute(key,attr);
    }
    g.applyMatrix4(mesh.matrixWorld);
    // End profiles are authored in whole millimetres. Snap only those vertices
    // so independently compressed pieces share exactly the same edge positions.
    const pos = g.attributes.position;
    const mm = n => Math.round(n*1000)/1000;
    for (let i=0; i<pos.count; i++) {
      const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
      if (Math.abs(Math.abs(x)-.5)<.0001 || Math.abs(Math.abs(z)-.5)<.0001) {
        pos.setXYZ(i,mm(x),mm(y),mm(z));
      }
    }
    // Tint the existing bevels, bridge feet and portal reveals once per kit.
    // Preserve the painted swatches, UVs and exact socket vertices.
    const shade = new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
    for (let i=0; i<pos.count; i++) {
      const y=pos.getY(i), up=g.attributes.normal.getY(i);
      const band=Math.floor(g.attributes.uv.getX(i)*16);
      let tone=.66+.34*THREE.MathUtils.smoothstep(y,-.14,.03);
      if (band===0) tone*=1.04+.08*up;
      if (band===2 || band===1) tone*=.81;
      if (name.startsWith('Tunnel') && (band===11 || band===12)) {
        tone*=.65+.49*THREE.MathUtils.smoothstep(Math.abs(pos.getZ(i)),.04,.16);
      }
      shade.setXYZ(i,tone,tone,tone);
    }
    g.setAttribute('color',shade);
    mesh.material.dispose();
    shapes.set(name,g);
  }
  return shapes;
}

// Each key holds a bit for every connected edge, including the station and dock.
// A ramp's high socket must meet the same absolute step on its neighbour.
function connections(level, layout) {
  const { PIECES, DX, DY, key, cell, opp } = window.TT;
  const sockets = new Map();
  const mask = {};
  function add(x,y,edge,rise=0) {
    const id = key(x,y);
    const height = window.TT.rail(cell(level,x,y)) + rise;
    const adjacent = key(x+DX[edge],y+DY[edge]);
    if (sockets.get(adjacent+':'+opp(edge)) === height) {
      mask[id] |= 1 << edge;
      mask[adjacent] |= 1 << opp(edge);
    }
    sockets.set(id+':'+edge,height);
  }
  add(level.start.x,level.start.y,level.start.dir);
  add(level.dock.x,level.dock.y,level.dock.from);
  for (const [id,pc] of Object.entries(layout)) {
    if (!pc) continue;
    const [x,y] = id.split(',').map(Number);
    const [a,h,b,k] = PIECES[pc.p].rots[pc.r];
    add(x,y,a,h);
    add(x,y,b,k);
  }
  return mask;
}

// At glancing angles coincident end caps can appear as dark lines through MSAA.
function openSockets(g, mask) {
  const pos = g.attributes.position;
  const index = g.index.array;
  const keep = [];
  function onEdge(i,edge) {
    const d = pos.getX(i)*window.TT.DX[edge]+pos.getZ(i)*window.TT.DY[edge];
    return Math.abs(d-.5) < .0001;
  }
  for (let i=0; i<index.length; i+=3) {
    const a=index[i], b=index[i+1], c=index[i+2];
    let internal = false;
    for (let e=0; e<4; e++) {
      if ((mask & (1<<e)) && onEdge(a,e) && onEdge(b,e) && onEdge(c,e)) internal = true;
    }
    if (!internal) keep.push(a,b,c);
  }
  g.setIndex(keep);
}

// Local north is -Z. Only the station and dock extend beyond the centre socket.
export function place(shape, rotation, x, height, row, locked = false, mask = 0) {
  const g = shape.clone();
  if (locked) {
    // Repaint the brass bolt swatch red, without a second draw or new GLB.
    const uv = g.attributes.uv;
    for (let i=0; i<uv.count; i++) {
      if (Math.floor(uv.getX(i)*16) === 10) uv.setX(i,4.5/16);
    }
  }
  g.rotateY(-rotation*Math.PI/2);
  if (mask) openSockets(g,mask);
  return g.translate(x,height,row);
}

function blueprint(valid) {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(valid ? '#208aff' : '#f14136') } },
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 grain;
      void main() {
        grain = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 grain;
      uniform vec3 tint;
      void main() {
        // UVs encode lateral position and distance along the board, even on curves.
        float across = (fract(grain.x*16.)-.5)/1.75;
        float along = (grain.y-.04)/.92;
        bool side = abs(across) > .185;
        bool edge = side || along < .035 || along > .965;
        float dash = step(.32,fract((side ? along : across)*9.));
        float ink = edge ? dash : 0.;
        gl_FragColor = vec4(mix(tint,vec3(1.),ink),.56+.42*ink);
      }`
  });
}

export async function loadKit() {
  const response = await fetch('models.json');
  if (!response.ok) throw Error('Kit manifest unavailable');
  const { kit } = await response.json();
  const shapes = await decodeKit(kit.model, pieces);
  if (window.TT_REGION) {
    const region = await decodeKit('assets/kit/regions.glb',window.TT_REGION.kit);
    for (const [name,g] of region) shapes.set(name,g);
  }
  const map = await new THREE.TextureLoader().loadAsync(kit.palette);
  if (map.image.width !== 256 || map.image.height !== 256) {
    map.dispose();
    throw Error('Invalid kit atlas');
  }
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  const material = new THREE.MeshStandardMaterial({ map, vertexColors:true, roughness: .67 });
  const yes = blueprint(true), no = blueprint(false);
  return {
    material, shapes, connections,
    ghost: valid => valid ? yes : no,
    geometry: (p,...args) => place(shapes.get(p),...args)
  };
}
