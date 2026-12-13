import { alignKart, buildTerrain, surfaceRoad, landscape, finishStand } from './terrain-art.js';
import { finishFlags } from './finish.js';
import * as T from './vendor/three.module.min.js';
import { assetURL, loadAsset } from './assets.js';
import { readGhostPose } from './ghost.js';
import { readGLB } from './glb.js';
import { CUP_RIVALS, RACERS, STARTER_RACERS } from './data/racers.js';
import { SURFACES } from './surfaces.js';
import { courseEdges, edgePoint, walkKerb } from './course-edges.js';
import { kitchenScene, bakeryExit } from './kitchen.js';
import { COURSE_ART, tabletop } from './course-art.js';
import { angleDelta, clamp, wrap } from './track.js';

const BODY_MODELS = RACERS.map(racer => racer.model);
const GARAGE_BODIES = ['toaster_turbo','milk_carton_buggy','shopping_cart_cruiser','boba_cup_capsule'];
const TIER_COLORS = ['blue', 'orange', 'purple'];
const TIER_LIGHT = [0, 0x72c9ff, 0xffa64c, 0xcc88ff];
const FIXED_ANGLE = -0.48;
const LIGHTING = {
  maple: [0xd7c2aa, 0xfff1d9, 0xa27d85, 0.013],
  tile: [0xbac9c9, 0xeaf8f8, 0x889cb0, 0.012],
  enamel: [0xa7a2ae, 0xf0e9ed, 0x96808a, 0.014],
  gingham: [0xd5c7aa, 0xfff1d6, 0x8c9078, 0.013],
  grass: [0xc3d09c, 0xf6f2d3, 0x879963, 0.012],
  soil: [0xccb283, 0xf8e8c8, 0x877b62, 0.012],
  market: [0x918cab, 0xe2e7fa, 0x7f718b, 0.012],
};
const THEMES = {
  lunchbox: { road: 0x5c5b51 },
  breakfast: { road: 0x5c525a, table: 0xbe8557 },
  sink: { road: 0x4d5863, table: 0x92a2a0 },
  toaster: { road: 0x644c4b, table: 0xb67d47 },
  stove: { road: 0x504952, table: 0x827577 },
  picnic: { road: 0x716454, table: 0x8ca464 }, melon: { road: 0x70644e, table: 0x94aa67 },
  ant: { road: 0x705941, table: 0xb99863 }, fountain: { road: 0x5b695b, table: 0x84a984 },
  market: { road: 0x4c516c, table: 0x796b8a }, freezer: { road: 0x536279, table: 0x8fa9c3 },
  shelf: { road: 0x5c4d65, table: 0x886c8e }, checkout: { road: 0x494968, table: 0x88628a },
};
const COMMON_MODELS = ['start_gate', 'butter_boost_pad', 'item_box', 'prop_crumb_b',
  'item_peel', 'item_shield', 'item_espresso', 'item_rocket', 'item_sugar'];

function loadTexture(name) {
  return new T.TextureLoader().loadAsync(assetURL(`assets/effects/${name}.png`)).then(texture => {
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 2;
    return texture;
  });
}

async function loadModel(name) {
  const { json, accessor } = readGLB(await loadAsset(`assets/models/${name}.glb`));
  const materials = (json.materials ?? []).map(data => {
    const pbr = data.pbrMetallicRoughness ?? {};
    const [r, g, b] = pbr.baseColorFactor ?? [1, 1, 1];
    return new T.MeshStandardMaterial({
      color: new T.Color(r, g, b), roughness: pbr.roughnessFactor ?? 0.68,
      metalness: Math.min(0.2, pbr.metallicFactor ?? 0),
    });
  });
  const defaultMaterial = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const converted = new Map();
  const attributes = { POSITION: 'position', NORMAL: 'normal', COLOR_0: 'color' };
  const meshes = json.meshes.map(data => data.primitives.map(primitive => {
    const geometry = new T.BufferGeometry();
    for (const [key, label] of Object.entries(attributes)) {
      if (primitive.attributes[key] === undefined) continue;
      const { data, size, normalized } = accessor(primitive.attributes[key]);
      geometry.setAttribute(label, new T.BufferAttribute(data, size, normalized));
    }
    const indices = accessor(primitive.indices);
    geometry.setIndex(new T.BufferAttribute(indices.data, 1));
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const vertexColors = !!geometry.attributes.color;
    const key = `${primitive.material}-${vertexColors}`;
    if (!converted.has(key)) {
      const material = (materials[primitive.material] ?? defaultMaterial).clone();
      material.vertexColors = vertexColors;
      converted.set(key, material);
    }
    return new T.Mesh(geometry, converted.get(key));
  }));
  function node(index) {
    const data = json.nodes[index];
    const obj = new T.Group();
    obj.name = data.name ?? '';
    if (data.translation) obj.position.fromArray(data.translation);
    if (data.rotation) obj.quaternion.fromArray(data.rotation);
    if (data.scale) obj.scale.fromArray(data.scale);
    if (data.matrix) obj.applyMatrix4(new T.Matrix4().fromArray(data.matrix));
    for (const mesh of meshes[data.mesh] ?? []) obj.add(mesh.clone());
    for (const child of data.children ?? []) obj.add(node(child));
    return obj;
  }
  const root = new T.Group();
  for (const index of json.scenes[json.scene ?? 0].nodes) root.add(node(index));
  return root;
}

function strip(track, sections, width, y, color, offset = 0, start = 0, length = track.length) {
  const positions = [];
  const indices = [];
  for (let i = 0; i <= sections; i++) {
    const s = start + i * length / sections;
    const center = typeof offset === 'function' ? offset(s) : offset;
    const span = typeof width === 'function' ? width(s) : width;
    for (const side of [-1, 1]) {
      const point = track.at(s, center + side * span / 2);
      positions.push(point.x, point.y + y, point.z);
    }
    const at = i * 2;
    if (i) indices.push(at - 2, at, at + 1, at - 2, at + 1, at - 1);
  }
  return courseMesh(positions, indices, { color });
}

function courseMesh(positions, indices, options, colors) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  if (indices) geometry.setIndex(indices);
  if (colors) geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({
    roughness: 0.91, side: T.DoubleSide, ...options,
  }));
  mesh.userData.owned = true;
  return mesh;
}

function courseRibbon(edges, left, right, y, color) {
  const inner = edges(left);
  const outer = edges(right);
  const positions = [];
  const indices = [];
  for (let i = 0; i < inner.length; i++) {
    for (const point of [inner[i], outer[i]]) positions.push(point.x, point.y + y, point.z);
    const at = i * 2;
    if (i) indices.push(at - 2, at, at + 1, at - 2, at + 1, at - 1);
  }
  return courseMesh(positions, indices, { color });
}

function kerbMesh(edges, track, side) {
  const raised = track.bumperCurbs;
  const innerEdge = raised ? track.roadEdge - 0.12 : track.curbStart;
  const outerEdge = raised ? track.roadEdge + 0.34 : track.curbEnd;
  const rings = [edges(side * innerEdge), edges(side * outerEdge)];
  const sections = raised ? [[0, -0.022], [0.14, 0.21], [0.86, 0.21], [1, -0.022]]
    : [[0, -0.008], [1, -0.008]];
  const positions = [];
  const colors = [];
  const palette = [new T.Color(0xb9543e), new T.Color(0xf5dfb6)];
  walkKerb(edges(side * (innerEdge + outerEdge) / 2), (i, from, to, band) => {
    const start = rings.map(ring => edgePoint(ring, i, from));
    const end = rings.map(ring => edgePoint(ring, i, to));
    const color = palette[band];
    for (let j = 1; j < sections.length; j++) {
      const [lo, hi] = [sections[j - 1], sections[j]];
      for (const [edge, section] of [[start, lo], [end, lo], [end, hi], [start, lo], [end, hi], [start, hi]]) {
        const [u, height] = section;
        const [a, b] = edge;
        positions.push(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + height, a.z + (b.z - a.z) * u);
        const sculpted = (track.theme === 'breakfast' || track.theme === 'checkout');
        const shade = sculpted ? 1 - .28 * u : 1;
        colors.push(color.r * shade, color.g * shade, color.b * shade);
      }
    }
  });
  return courseMesh(positions, null, { vertexColors: true }, colors);
}

function batch(scene, prototype, positions, heightScale = 1) {
  prototype.updateMatrixWorld(true);
  const transform = new T.Object3D();
  const matrix = new T.Matrix4();
  prototype.traverse(obj => {
    if (!obj.isMesh || positions.length === 0) return;
    const mesh = new T.InstancedMesh(obj.geometry, obj.material, positions.length);
    positions.forEach(([point, angle, scale], index) => {
      transform.position.set(point.x, point.y, point.z);
      transform.rotation.set(0, angle, 0);
      transform.scale.set(scale, scale * heightScale, scale);
      transform.updateMatrix();
      mesh.setMatrixAt(index, matrix.multiplyMatrices(transform.matrix, obj.matrixWorld));
    });
    mesh.computeBoundingSphere();
    scene.add(mesh);
  });
}

function setPiece(scene, prototype, point, angle, size = 1) {
  const instance = prototype.clone(true);
  instance.position.set(point.x, point.y, point.z);
  instance.rotation.y = angle;
  instance.scale.setScalar(size);
  scene.add(instance);
  return instance;
}

export function vergePosition(track, s, side, verge, radius) {
  const sceneryEdge = Math.max(track.roadEdge, track.edgeAt(s, side));
  const clearance = sceneryEdge + radius + 0.12;
  for (const extra of [0, 0.5, 1, 1.9]) {
    const point = track.at(s, side * (sceneryEdge + Math.max(verge, radius + 0.23) + extra));
    if (track.samples.every(sample => (sample.x - point.x) ** 2 + (sample.z - point.z) ** 2 > clearance ** 2)) {
      return point;
    }
  }
  return null;
}

function pilotScenery(scene, track, low) {
  const kinds = {
    trunks: [new T.CylinderGeometry(.12,.20,1.1,5),0x806346],
    canopy: [new T.IcosahedronGeometry(1,0),0x537842],
    shrubs: [new T.IcosahedronGeometry(1,0),0x6c873f],
    rock: [new T.DodecahedronGeometry(1,0),0x9d9481],
    blanket: [new T.BoxGeometry(1,1,1),0xbd674d],
    seat: [new T.BoxGeometry(1,1,1),0xb68858],
    body: [new T.CylinderGeometry(.22,.32,.56,6),0x639999],
    head: [new T.SphereGeometry(.20,7,5),0xd1a079],
    wheels: [new T.CylinderGeometry(.34,.34,.24,9),0x4d4244],
  };
  const placements = new Map();
  const dummy = new T.Object3D();
  function put(kind, p, height, sx=1, sy=1, sz=1) {
    dummy.position.set(p.x,p.y+height,p.z);
    dummy.scale.set(sx,sy,sz);
    dummy.rotation.y = p.angle;
    dummy.updateMatrix();
    if (!placements.has(kind)) placements.set(kind, []);
    placements.get(kind).push(dummy.matrix.clone());
  }
  for (const [fraction, authoredSide, group] of track.pilot.scenery) {
    const side = authoredSide * (track.mirror ? -1 : 1);
    const s = fraction * track.length;
    if (group === 'trees' || group === 'shrubs' || group === 'rocks') {
      for (let i=0;i<(low ? 2 : 5);i++) {
        const spot = vergePosition(track,s + (i-1)*2.3,side,3.3 + (i%2)*1.4,1.1);
        if (!spot) continue;
        const scale = .65 + (i%3)*.19;
        if (group === 'trees') {
          put('trunks',spot,.52,scale,1.05,scale);
          put('canopy',spot,1.68,scale*1.05,1.24,scale);
        } else if (group === 'shrubs') put('shrubs',spot,.40,scale,.50,scale);
        else put('rock',spot,.28,scale,.37,scale*.8);
      }
      continue;
    }
    const spot = vergePosition(track,s,side,2.3,1.6);
    if (!spot) continue;
    put(group === 'pit' ? 'seat' : 'blanket',spot,.10,2.7,.20,1.45);
    for (let i=0;i<(low ? 2 : 3);i++) {
      const shift = (i - 1) * .74;
      const p = { ...spot, x:spot.x + Math.sin(spot.angle)*shift, z:spot.z + Math.cos(spot.angle)*shift };
      if (group === 'pit') put('wheels',p,.24 + i*.18);
      else {
        put('body',p,.42);
        put('head',p,.79);
      }
    }
  }
  for (const [kind, [geometry, color]] of Object.entries(kinds)) {
    const matrices = placements.get(kind);
    if (!matrices) { geometry.dispose(); continue; }
    const mesh = new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color,roughness:.9}),matrices.length);
    matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));
    mesh.computeBoundingSphere();
    mesh.userData.owned = true;
    scene.add(mesh);
  }
}

function drawPilotRoutes(scene, track) {
  const { apron, lane } = track.pilot;
  const side = apron.side * (track.mirror ? -1 : 1);
  const apronStart = track.length * apron.start;
  const apronLength = track.length * (apron.end - apron.start);
  for (const edgeSide of [-1, 1]) {
    const outside = s => track.edgeAt(s, edgeSide);
    scene.add(strip(track, Math.ceil(track.length / .65),
      s => Math.max(0, outside(s) - track.curbEnd), -.061,
      SURFACES[track.shoulderSurface].color,
      s => edgeSide * (outside(s) + track.curbEnd) / 2));
    scene.add(strip(track, Math.ceil(track.length / .65), .13, -.054, 0x836448,
      s => edgeSide * outside(s)));
  }
  scene.add(strip(track, 44, .22, -.049, 0xb2a75f,
    s => side * track.edgeAt(s, side), apronStart, apronLength));
  const length = track.length * (lane.end-lane.start);
  const start = track.length * lane.start;
  scene.add(strip(track, Math.ceil(length/.55), lane.width, -.004,
    SURFACES.packedDirt.color, track.laneOffset, start, length));
  // Paint split arrows before commitment, facing the approaching driver.
  const dir=Math.sign(track.laneOffset(start));
  const arrows=[];
  for(const branch of [-1,1]) {
    const point=(s,x)=>{
      const p=track.at(start+s,dir*(1.2+branch*x));
      return [p.x,p.y-.009,p.z];
    };
    arrows.push(...point(-8,0),...point(-5,1.25),...point(-5,.75),
      ...point(-8,0),...point(-5,.75),...point(-8,-.38),
      ...point(-5,.44),...point(-5,1.65),...point(-3.6,1.53));
  }
  scene.add(courseMesh(arrows,null,{color:0xffdf84}));
  for (let n=1;n<7;n++) {
    const fraction = n/7;
    const s = start + fraction * length;
    const fieldSide = lane.side * (track.mirror ? -1 : 1);
    scene.add(strip(track, 3, .13, -.001, 0xffdd87,
      t => track.laneOffset(t)+fieldSide*(lane.width/2-.12), s-.57, 1.14));
  }
}

function buildCourse(scene, track, models, low = false, textured = false) {
  const footprints = new Map();
  const bound = new T.Box3();
  function footprint(name) {
    if (footprints.has(name)) return footprints.get(name);
    bound.setFromObject(models[name]);
    const radius = Math.hypot(Math.max(Math.abs(bound.min.x), Math.abs(bound.max.x)),
      Math.max(Math.abs(bound.min.z), Math.abs(bound.max.z)));
    footprints.set(name, radius);
    return radius;
  }
  const theme = THEMES[track.theme] ?? THEMES.breakfast;
  // Visual ribbons share joins while race projection retains the original course.
  const edges = courseEdges(track);
  const shoulderEdge = track.bumperCurbs ? track.roadEdge + 0.65 : track.edgeLimit + 0.18;
  scene.add(courseRibbon(edges, -shoulderEdge, shoulderEdge, -0.07, SURFACES[track.shoulderSurface].color));
  const road=courseRibbon(edges, -track.curbEnd, track.curbEnd, -0.025, theme.road);
  if(track.terrain || textured) surfaceRoad(road,track,low);
  scene.add(road);
  for (const side of [-1, 1]) {
    const line = side * (track.width / 2 - 1.02);
    scene.add(courseRibbon(edges, line - 0.023, line + 0.023, -0.020, 0xc7a48b));
    if (!track.bumperCurbs && !track.pilot) {
      const edge = side * track.edgeLimit;
      scene.add(courseRibbon(edges, edge - 0.07, edge + 0.07, -0.055, 0x836448));
    }
    scene.add(kerbMesh(edges, track, side));
  }
  for (const zone of track.zones) {
    scene.add(strip(track, Math.max(4, Math.ceil(zone.length)), zone.width, -0.015, SURFACES[zone.type].color,
      zone.offset, zone.s - zone.length / 2, zone.length));
  }
  const art = COURSE_ART[track.theme] ?? COURSE_ART.breakfast;
  const deck=track.terrain ? scene.children.slice() : null;
  const ground=tabletop(art,low || track.terrain);
  scene.add(ground);
  if (track.pilot) {
    drawPilotRoutes(scene, track);
    pilotScenery(scene, track, low);
  }
  const kitchen = new T.Mesh(new T.PlaneGeometry(950, 950),
    new T.MeshStandardMaterial({ color: 0xd4cac0, roughness: 0.9 }));
  kitchen.rotation.x = -Math.PI / 2;
  kitchen.userData.owned = true;
  kitchen.position.y = -2.1;
  scene.add(kitchen);

  const reflection = track.mirror ? -1 : 1;
  function placeArt(fraction, handedness, name, size, setback) {
    const side = handedness * reflection;
    const suggested = fraction * track.length;
    for (const nudge of [0, -2.5, 2.5, -5, 5, -8, 8]) {
      const s = suggested + nudge;
      const point = vergePosition(track, s, side, setback, footprint(name) * size);
      if (!point) continue;
      const turn = point.angle - side * Math.PI * 0.70;
      const piece = setPiece(scene, models[name], point, turn, size);
      piece.name = name;
      return { s, side };
    }
    return null;
  }

  if (!track.terrain) {
    const [first, side, scale] = art.hero;
    const name = `landmark_${track.theme}`;
    const grid = track.at(-2);
    const forward = new T.Vector3(Math.sin(grid.angle), 0, Math.cos(grid.angle));
    const preview = new T.PerspectiveCamera(56, 390 / 844, 0.15, 160);
    preview.position.set(grid.x, grid.y + 11.2, grid.z).addScaledVector(forward, -8.4);
    preview.lookAt(new T.Vector3(grid.x, grid.y, grid.z).addScaledVector(forward, 4.2));
    preview.updateMatrixWorld();
    const projected = new T.Vector3();
    let hero = null;
    for (const direction of [side, -side]) {
      for (const delta of [0, 2, 4, 6, 8, 10, 12, 14]) {
        const s = first * track.length + delta;
        const handedness = direction * reflection;
        const point = vergePosition(track, s, handedness, 0.45, footprint(name) * scale);
        if (!point) continue;
        projected.set(point.x, point.y + scale * 0.8, point.z).project(preview);
        const score = Math.abs(projected.x) + Math.abs(projected.y - 0.30) * 0.8 + delta * 0.016;
        if (!hero || score < hero.score) hero = { point, scale, s, side: handedness, score };
      }
    }
    if (hero) {
      const { point, side } = hero;
      setPiece(scene, models[name], point, point.angle - side * Math.PI * 0.77, scale).name = name;
      // A small composition reads as one scene as the kart passes. Match the
      // scale and facing across the reflections and keep every item off-road.
      for (const [index, [, , prop, size]] of art.details.entries()) {
        const position = hero.s + (index ? 4.8 : -4.4);
        const detailScale = size * 0.78;
        const detail = vergePosition(track, position, side, 1.55, footprint(prop) * detailScale);
        if (detail) setPiece(scene, models[prop], detail, detail.angle - side * 1.65, detailScale);
      }
    } else {
      hero = placeArt(first, side, name, scale, 0.45);
    }
    const accents = [hero, ...art.details.map(([distance, handedness, model, size]) =>
      placeArt(distance, handedness, model, size, 1.2))];
    for (const placement of accents) {
      if (!placement) continue;
      const { s, side } = placement;
      const edge = side * (track.width / 2 - 0.28);
      scene.add(strip(track, 8, 0.10, -0.011, art.edge, edge, s - 4.5, 7.8));
      scene.add(strip(track, 9, 0.65, -0.063, art.colors[1],
        side * (track.width / 2 + 0.99), s - 5.3, 11.4));
      if (low) continue;
      const trail = [];
      for (const [distance, extra] of [[-7, .30], [-5, .17], [4, .12]]) {
        const size = 0.68;
        const point = vergePosition(track, s + distance, side, 0.44 + extra, footprint('prop_crumb_b') * size);
        if (point) trail.push([point, point.angle, size]);
      }
      batch(scene, models.prop_crumb_b, trail);
    }

    for (const group of art.scenery ?? []) {
      if (low && group.highOnly) continue;
      placeArt(group.fraction, group.side, group.model, group.scale, group.setback ?? 1.7);
    }

  }
  const checker = [[], []];
  for (let column = -8; column < 8; column++) {
    for (let row = 0; row < 2; row++) {
      const points = [[row, column], [row + 1, column], [row + 1, column + 1], [row, column + 1]]
        .map(([s, offset]) => track.at(s * 0.42, offset * 0.42))
        .map(p => [p.x, p.y - 0.017, p.z]);
      checker[(column + row + 8) % 2].push(...[0, 1, 2, 0, 2, 3].flatMap(i => points[i]));
    }
  }
  for (const [index, positions] of checker.entries()) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    const tile = new T.Mesh(geometry, new T.MeshBasicMaterial({
      color: index ? 0x382732 : 0xffebbb, side: T.DoubleSide,
    }));
    tile.userData.owned = true;
    scene.add(tile);
  }
  const gate = track.at(0.45);
  setPiece(scene, models.start_gate, gate, gate.angle + Math.PI);
  for (const pad of track.boostPads) {
    const p = track.at(pad.s, pad.offset);
    const marker=setPiece(scene, models.butter_boost_pad, { ...p, y: p.y - 0.142 }, p.angle, 1);
    if(pad.duration)marker.scale.x=1.22/.75;
  }
  for (const zone of track.zones) {
    if (!['water', 'ice', 'oil', 'milk'].includes(zone.type)) continue;
    for (const side of [-1, 1]) {
      const edge = zone.offset + side * (zone.width / 2 - 0.10);
      scene.add(strip(track, Math.max(4, Math.ceil(zone.length)), 0.09, -0.009, art.edge,
        edge, zone.s - zone.length / 2, zone.length));
    }
  }
  const hazards = track.hazards.map(mark => {
    const instances = [];
    const at = track.at(mark.s, mark.offset);
    const add = (distance, offset, size) => {
      const p = track.at(mark.s + distance, mark.offset + offset);
      const mesh = setPiece(scene, models[`hazard_${mark.type}`], p, at.angle, size);
      instances.push({ mesh, y: p.y });
    };
    if (mark.type === 'bubbles') {
      for (let i = 0; i < 7; i++) add((i-3)*0.57, (i%2-0.5)*0.94, 0.72+(i%3)*0.37);
    } else if (mark.type === 'toast') {
      for (let i = -1; i <= 1; i++) add(i * 1.22, 0, 1.29);
    } else {
      for (let i = -1; i <= 1; i++) add(i * mark.span / 3, 0, mark.type === 'milk' ? 0.87 : 0.84);
    }
    const guide = ['burner', 'scanner', 'toast', 'bubbles'].includes(mark.type) ? {
      approach: strip(track, 5, 0.13, -0.006, 0xfac459, mark.offset, mark.s - mark.span / 2 - 3.5, 2.7),
      boundary: strip(track, 6, 0.18, -0.007, 0xef775c, mark.offset, mark.s - mark.span / 2, mark.span),
    } : null;
    if (guide) scene.add(guide.approach, guide.boundary);
    if (mark.type === 'toast') {
      guide.boundary.material.color.set(0xffce43);
      for (const sign of [-1,1]) {
        const start = mark.s - mark.span/2 - 2.3;
        scene.add(strip(track, 5, .26, .018, 0xffd348,
          s => mark.offset + sign * .65 * (1 - (s-start)/1.25), start, 1.25));
      }
    }
    return { mark, instances, guide };
  });
  for (const patch of track.crumbs) {
    const p = track.at(patch.s, patch.side * (track.width / 2 - 0.72));
    setPiece(scene, models.prop_crumb_b, p, p.angle, 0.65);
  }
  if (track.theme === 'breakfast') {
    for (const side of [-1,1]) {
      scene.add(strip(track, 22, .18, .013, 0xffedac, side * (track.width / 2 - .44),
        bakeryExit[0]*track.length, (bakeryExit[1]-bakeryExit[0])*track.length));
    }
  }
  if(track.terrain || textured) {
    if(!track.terrain)landscape(scene,track,low,ground,vergePosition);
    if(track.id==='ridge'){
      const arch=track.at(track.length*.59);
      setPiece(scene,models.wafer_crest,arch,arch.angle,1.12);
    } else if(track.id==='eight' || track.theme==='picnic') {
      const isMill=track.theme==='picnic';
      const station=(isMill ? .73 : .69)*track.length;
      const p=vergePosition(track,station,reflection,5,3.6);
      if(p)setPiece(scene,models[isMill?'jam_mill':'pretzel_garden'],
        {...p,y:-.13},p.angle+Math.PI+.45*reflection,1.18);
    }
  }
  const cheer=track.terrain && !low ? finishStand(scene,track,vergePosition) : null;
  const flags = finishFlags(scene,track,low);
  const kitchenMotion = kitchenScene(scene,track,low,vergePosition);
  const crossing=track.terrain && buildTerrain(scene,track,low,deck,ground);
  return { hazards, crossing, animate(race, reduced) {
    cheer?.(race,reduced);
    flags(race,reduced);
    kitchenMotion(race,reduced);
  } };
}

function makeParticles(scene, textures) {
  const marks = [];
  const geometry = new T.PlaneGeometry(0.62, 0.125);
  const material = new T.MeshBasicMaterial({
    map: textures.skid, color: 0x513b37, transparent: true, opacity: 0.31, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: T.DoubleSide,
  });
  const decals = new T.InstancedMesh(geometry, material, 256);
  decals.instanceMatrix.setUsage(T.DynamicDrawUsage);
  decals.count = 0;
  decals.frustumCulled = false;
  scene.add(decals);
  const dummy = new T.Object3D();
  let cursor = 0;
  let dirty = false;
  return {
    clear() {
      marks.length = 0;
      decals.count = 0;
      cursor = 0;
      dirty = false;
    },
    mark(kart, tick) {
      if (tick % 3 !== 0 || Math.abs(kart.slip) < 0.09 || kart.speed < 7) return;
      for (const side of [-1, 1]) {
        const hx = Math.sin(kart.heading);
        const hz = Math.cos(kart.heading);
        marks[cursor] = {
          x: kart.x - 0.36 * hx + 0.29 * side * hz,
          z: kart.z - 0.36 * hz - 0.29 * side * hx,
          y: kart.y - 0.014, angle: kart.heading, tick,
        };
        cursor = (cursor + 1) % decals.instanceMatrix.count;
      }
      dirty = true;
    },
    update(tick) {
      if (!marks.length || (!dirty && tick % 6 !== 0)) return;
      decals.count = marks.length;
      for (let i = 0; i < marks.length; i++) {
        const mark = marks[i];
        const scale = clamp(1 - (tick - mark.tick) / 190, 0, 1);
        dummy.position.set(mark.x, mark.y, mark.z);
        dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2 - mark.angle);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        decals.setMatrixAt(i, dummy.matrix);
      }
      decals.instanceMatrix.needsUpdate = true;
      dirty = false;
    },
  };
}

function makeKart(scene, models, textures, racer, low) {
  const suffix = low ? '_low' : '';
  const root = models[BODY_MODELS[racer.model] + suffix].clone(true);
  const ownedMaterials = [];
  let body = root.getObjectByName('Body');
  const replacement = models[(racer.body ?? '') + suffix]?.getObjectByName('Body');
  if (replacement) {
    const parent = body.parent;
    parent.remove(body);
    body = replacement.clone(true);
    parent.add(body);
  }
  function tint(node,color) {
    if (!color) return;
    node.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.material = mesh.material.clone();
      mesh.material.color.set(color);
      ownedMaterials.push(mesh.material);
    });
  }
  tint(body,racer.livery);
  const shadow = new T.Mesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({
    color: 0x36242a, opacity: 0.28, transparent: true, depthWrite: false, polygonOffset: true,
    polygonOffsetFactor: -1,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.40, 0.63, 1);
  scene.add(shadow);

  const wheels = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].map(name => root.getObjectByName(name));
  const trims = [];
  for (const wheel of wheels) {
    if (racer.wheels !== 'checks') { tint(wheel,racer.wheels); continue; }
    const geometry = new T.CylinderGeometry(.148,.148,.155,12,1,true).toNonIndexed();
    geometry.rotateZ(Math.PI/2);
    const colors = [];
    for (let i=0;i<geometry.attributes.position.count;i++) {
      const light = Math.floor(i/6) % 2;
      colors.push(...(light ? [1,.82,.38] : [.06,.025,.018]));
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const trim = new T.Mesh(geometry,new T.MeshStandardMaterial({ vertexColors:true }));
    wheel.add(trim);
    trims.push(trim);
  }
  const driver = root.getObjectByName('Driver');
  const head = root.getObjectByName('Head');
  // A small tail pennant distinguishes the player when two drivers share a body.
  const player = racer.id === 0 || racer.id == null;
  const badge = new T.Mesh(player ? new T.OctahedronGeometry(.11) : new T.SphereGeometry(0.055, 8, 6),
    new T.MeshBasicMaterial({ color: racer.color }));
  badge.position.set(0, 0.19, -0.62);
  if (player) {
    badge.material.color.set(0xffe68c);
    badge.position.y = .33;
    badge.scale.set(racer.model === 1 ? 2 : 1.25, 1, .75);
  }
  root.add(badge);
  const sparks = [];
  for (const side of [-1, 1]) {
    const material = new T.MeshBasicMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    });
    const effect = new T.Mesh(new T.PlaneGeometry(1.25, 0.38), material);
    effect.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    effect.position.set(side * 0.30, 0.15, -0.91);
    effect.visible = false;
    root.add(effect);
    sparks.push(effect);
  }
  const shield = models.item_shield.clone(true);
  shield.position.set(0, 0.05, 0); shield.scale.setScalar(1.44); shield.visible = false;
  shield.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.material = mesh.material.clone();
    mesh.material.transparent = true;
    mesh.material.opacity = 0.27;
    mesh.material.depthWrite = false;
  });
  root.add(shield);
  const glow = new T.Mesh(new T.SphereGeometry(0.07, 8, 6),
    new T.MeshBasicMaterial({ color: 0xffea9a }));
  glow.position.set(0, 0.19, -0.55);
  glow.visible = false;
  root.add(glow);
  scene.add(root);

  let wheelAngle = 0;
  return {
    root, shadow,
    dispose() {
      scene.remove(root, shadow);
      for (const mesh of [shadow, badge, glow, ...sparks, ...trims]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      shield.traverse(mesh => { if (mesh.isMesh) mesh.material.dispose(); });
      for (const material of ownedMaterials) material.dispose();
    },
    racePose(kart, pose, clock, frame, reducedMotion) {
      root.position.set(pose.x, pose.y, pose.z);
      root.rotation.y = pose.heading + (kart.spin > 0 ? (1 - kart.spin / 0.9) * Math.PI * 4 : 0);
      root.scale.setScalar(kart.sugar > 0 ? 1.28 : 1);
      const breakAge = clock - (kart.shieldBreakTick ?? -Infinity) / 60;
      const breaking = !reducedMotion && !kart.shield && breakAge >= 0 && breakAge < .16;
      shield.visible = kart.shield || breaking;
      shield.scale.setScalar(breaking ? 1.44 * (1 - breakAge / .16) : 1.44);
      root.rotation.x = !reducedMotion && kart.boostTier === 3 && kart.boost > kart.boostSource - 0.25
        ? -0.12 * clamp((kart.boost - kart.boostSource + 0.25) / 0.25, 0, 1) : 0;
      const impactAge = clock - kart.lastWallImpact / 60;
      if (!reducedMotion && impactAge >= 0 && impactAge < 0.16) {
        root.rotation.x += 0.12 * Math.sin(Math.PI * impactAge / 0.16) * (1 - impactAge / 0.16);
      }
      shadow.position.set(pose.x, pose.y - 0.008, pose.z);
      shadow.rotation.z = -pose.heading;
      wheelAngle -= kart.speed * frame / 0.143;
      for (const wheel of wheels) wheel.rotation.x = wheelAngle;
      const bounce = !reducedMotion && kart.boost > 0 ? Math.max(0,1 - (kart.boostSource-kart.boost)*6) : 0;
      root.scale.y *= 1 - .08 * bounce;
      driver.rotation.z = reducedMotion ? 0 : kart.finish !== null ? .15*Math.sin(clock*12) : kart.slip * 0.68;
      head.rotation.x = breaking ? -.25 * Math.sin(Math.PI * breakAge / .16) : 0;
      head.rotation.y = reducedMotion ? 0 : -kart.slip * 0.48;
      const tier = kart.tier || (kart.boost > 0 ? kart.boostTier : 0);
      for (const spark of sparks) {
        const scrape = !tier && !reducedMotion && Math.sign(spark.position.x) === kart.wallSide
          ? kart.wallScrape : 0;
        const drafting=!tier && !reducedMotion && (kart.draft>=24 || kart.tow>0);
        spark.visible = tier > 0 || scrape > 0.15 || drafting;
        if(drafting){
          spark.material.map=textures.spark[0];
          spark.material.color.set(0x95f6ff);
          spark.material.opacity=kart.tow>0 ? .93 : .45;
          spark.position.z=-.91;
          spark.scale.x=kart.tow>0 ? 1.5 : .7;
        } else if (tier) {
          spark.position.z = -0.91;
          spark.material.map = textures.spark[tier - 1];
          spark.material.color.set(racer.trail ?? TIER_LIGHT[tier]);
          spark.material.opacity = reducedMotion ? .9 : (0.79 + 0.20 * Math.sin(clock * 32 + spark.position.x * 8));
          spark.scale.x = (kart.boost > 0 ? 1.18 : 0.64) + tier * 0.16;
        } else if (spark.visible) {
          spark.material.map = textures.spark[1];
          spark.material.color.set(0xffbc68);
          spark.material.opacity = 0.33 * scrape;
          spark.position.z = -0.35;
          spark.scale.x = 0.45;
        }
      }
      glow.visible = kart.boost > 0;
    },
  };
}

export async function createView(canvas, track, low) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xd7c2aa);
  const ambient = new T.HemisphereLight(0xfff1d9, 0xa27d85, 1.57);
  scene.add(ambient);
  const key = new T.DirectionalLight(0xffecd0, 1.67);
  key.position.set(-15, 25, -8);
  scene.add(key);
  const camera = new T.PerspectiveCamera(48, 1, 0.15, 160);

  const models = Object.create(null);
  const pending = new Map();
  function requireModel(name) {
    if (models[name]) return Promise.resolve();
    if (!pending.has(name)) {
      pending.set(name, loadModel(name).then(model => { models[name] = model; })
        .finally(() => pending.delete(name)));
    }
    return pending.get(name);
  }
  function prepareTrack(track) {
    if(track.terrain)return requireModel(track.id==='ridge'?'wafer_crest':'pretzel_garden');
    const { details, scenery = [] } = COURSE_ART[track.theme];
    const needed = [...(track.theme==='picnic'?['jam_mill']:[]),`landmark_${track.theme}`, ...details.map(detail => detail[2]),
      ...scenery.map(group => group.model),
      ...track.hazards.map(mark => `hazard_${mark.type}`)];
    return Promise.all([...new Set(needed)].map(requireModel));
  }
  function prepareRacer(id, useLow = low, body, fleet = false) {
    const suffix = useLow ? '_low' : '';
    const needed = new Set([BODY_MODELS[id]]);
    for (const racer of fleet ? CUP_RIVALS : STARTER_RACERS) needed.add(racer.model);
    if (GARAGE_BODIES.includes(body)) needed.add(body);
    return Promise.all([...needed].map(name => requireModel(name + suffix)));
  }
  const [, spark, skid] = await Promise.all([
    Promise.all(COMMON_MODELS.map(requireModel)),
    Promise.all(TIER_COLORS.map(name => loadTexture(`spark_ribbon_${name}`))),
    loadTexture('skid_decal'),
    prepareTrack(track),
    prepareRacer(0),
  ]);
  function setLighting(track) {
    const [sky, top, ground, fog] = LIGHTING[COURSE_ART[track.theme].ground];
    renderer.localClippingEnabled=track.id==='eight';
    renderer.setClearColor(sky);
    scene.fog.color.set(sky);
    scene.fog.density = fog;
    if(track.terrain){
      scene.fog.color.set(track.id==='eight'?0xffdbb3:0xb7e2df);
      renderer.setClearColor(scene.fog.color);
      scene.fog.density=.016;
    }
    ambient.color.set(top);
    ambient.groundColor.set(ground);
  }

  setLighting(track);
  const course = new T.Group();
  const items = new T.Group();
  scene.add(course, items);
  let stage = buildCourse(course, track, models, low);
  let currentTrack = track;
  let currentLow = low, currentTexture = false;
  let boxes = [];
  const tokens = new Map();
  const ghost = new T.Group();
  const ghostPose = {};
  const ghostMaterial = new T.MeshBasicMaterial({ color: 0x80e0ff, transparent:true, opacity:0.26, depthWrite:false });
  async function prepareGhost() {
    await requireModel('corn_cob_cruiser_low');
    if (ghost.children.length) return;
    const body = models.corn_cob_cruiser_low.clone(true);
    body.traverse(mesh => { if (mesh.isMesh) mesh.material = ghostMaterial; });
    ghost.add(body);
  }
  ghost.visible = false;
  scene.add(ghost);
  const pickupGeometry = new T.RingGeometry(0.63, 0.73, 20);
  const pickupMaterial = new T.MeshBasicMaterial({ color: 0xffd76d, side: T.DoubleSide,
    transparent: true, opacity: 0.72, depthWrite: false });
  const textures = { spark, skid };
  const effects = makeParticles(scene, textures);
  let actors = [];
  let angle = 0;
  let cameraRace;
  let cameraRespawns = -1;
  let cameraSpeed = 0;
  let cameraBoost = 0;
  let cameraScrape = 0;
  const anchor = new T.Vector3();
  const playerPose = {};
  const damp = (rate, frame) => 1 - Math.exp(-rate * frame);
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let lastTick = -Infinity;
  let menuElapsed = 0;
  let showingMenu = false;
  const look = new T.Vector3();

  let stillValid = false;
  canvas.addEventListener('webglcontextrestored', () => { stillValid = false; });
  document.addEventListener('visibilitychange', () => { stillValid = false; });
  function reset(race) {
    stillValid = false;
    for (const actor of actors) actor.dispose();
    if (race.track !== currentTrack || low !== currentLow || !!race.textured !== currentTexture) {
      course.traverse(node => {
        if (node.userData.owned) {
          node.geometry.dispose();
          node.material.map?.dispose();
          node.material.dispose();
        }
        if (node.isInstancedMesh) node.dispose();
      });
      course.clear();
      setLighting(race.track);
      currentTrack = race.track;
      currentLow = low;
      currentTexture=!!race.textured;
      stage = buildCourse(course, race.track, models, low, currentTexture);
    }
    items.clear();
    tokens.clear();
    boxes = race.boxes.map(box => {
      const p = race.track.at(box.s, box.offset);
      const tin = setPiece(items, models.item_box, p, p.angle, 0.74);
      const halo = new T.Mesh(pickupGeometry, pickupMaterial);
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(p.x, p.y + 0.012, p.z);
      items.add(halo);
      return { tin, halo, y: p.y };
    });
    actors = race.karts.map(racer => makeKart(scene, models, textures, racer, low));
    if (cameraRace !== race) {
      cameraRace = race;
      cameraRespawns = -1;
    }
    lastTick = -Infinity;
    effects.clear();
  }

  function render(race, previous, blend, frame, scheme, reducedMotion, menu = false, cameraDistance = 'standard', still = false) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, low ? 1 : menu ? 1.85 : 1.55);
    const resize = w !== width || h !== height || ratio !== pixelRatio;
    if (still && stillValid && !resize) return;
    stillValid = still;
    if (menu && showingMenu && !resize) {
      menuElapsed += frame;
      if (menuElapsed < 1 / 30 - 0.001) return;
      frame = menuElapsed;
    }
    showingMenu = menu;
    menuElapsed = 0;
    if (resize) {
      width = w;
      height = h;
      pixelRatio = ratio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.fov = w < h ? 56 : 51;
      camera.updateProjectionMatrix();
    }
    const clock = (race.tick - 1 + blend) / 60;
    ghost.visible = readGhostPose(race.ghost, clock, ghostPose);
    if (ghost.visible) {
      ghost.position.set(ghostPose.x, ghostPose.y, ghostPose.z);
      ghost.rotation.y = ghostPose.heading;
      ghostMaterial.opacity = ghostPose.opacity;
    }
    for (const [index, box] of race.boxes.entries()) {
      const { tin, halo, y } = boxes[index];
      const ready = race.tick >= box.readyAt || race.tick < 0 && box.readyAt === 0;
      const refill = box.collectedAt !== undefined && ready ? Math.max(0, 1 - (race.tick - box.readyAt) / 18) : 0;
      tin.visible = ready;
      halo.visible = ready;
      const motion = reducedMotion ? 0 : Math.sin(clock * 5 + index);
      const scale = 1 + motion * 0.05 + refill * 0.42;
      halo.scale.setScalar(reducedMotion ? 1 : scale);
      tin.position.y = y + 0.07 + motion * 0.045;
      tin.rotation.y += reducedMotion ? 0 : frame;
    }
    for (const [token, node] of tokens) {
      if (!race.objects.includes(token)) { items.remove(node); tokens.delete(token); }
    }
    for (const token of race.objects) {
      if (!tokens.has(token)) {
        const node = setPiece(items, models[`item_${token.type}`], token, token.angle,
          token.type === 'rocket' ? 0.85 : 0.72);
        if (token.type === 'rocket') node.rotateX(Math.PI / 2);
        tokens.set(token, node);
      } else {
        const node = tokens.get(token);
        node.position.set(token.x, token.y, token.z);
        if (token.type === 'rocket') node.rotation.set(Math.PI / 2, token.angle, 0, 'YXZ');
      }
    }
    stage.animate(race, reducedMotion);
    for (const { mark, instances, guide } of stage.hazards) {
      const cycle = (Math.max(0, race.tick) + mark.phase);
      if (['burner','scanner'].includes(mark.type)) {
        const active = cycle % 240 >= 142;
        const warning = cycle % 240 >= 104;
        guide.approach.visible = warning && !active;
        guide.boundary.visible = active;
        for (const { mesh } of instances) {
          mesh.scale.y = active ? 1.8 : warning ? 1.2 + (reducedMotion ? 0 : Math.sin(clock * 19) * 0.28) : 0.36;
        }
      }
      if (mark.type === 'bubbles') {
        // The foam line precedes the next active interval by half a second.
        guide.approach.visible = cycle % 210 >= 180;
        guide.boundary.visible = cycle % 210 < 105;
        for (const [i, { mesh, y }] of instances.entries()) {
          mesh.visible = cycle % 210 < 105;
          mesh.position.y = y + (0.26 + (reducedMotion ? 0 : 0.21 * Math.sin(clock * 6 + i)));
        }
      }
    }
    for (const kart of race.karts) {
      const snapshot = previous[kart.id];
      const from = snapshot?.respawns === kart.respawns ? snapshot : kart;
      const pose = kart === race.player ? playerPose : {};
      pose.x = from.x + (kart.x - from.x) * blend;
      pose.y = from.y + (kart.y - from.y) * blend;
      pose.z = from.z + (kart.z - from.z) * blend;
      pose.heading = from.heading + angleDelta(kart.heading, from.heading) * blend;
      if (kart === race.player) {
        pose.speed = from.speed + (kart.speed - from.speed) * blend;
        pose.slip = from.slip + (kart.slip - from.slip) * blend;
      }
      actors[kart.id].racePose(kart, pose, clock, frame, reducedMotion);
      if(race.track.terrain || race.textured) alignKart(actors[kart.id],kart,race.track,race.tick,reducedMotion);
      if (!kart.flight && race.tick !== lastTick) effects.mark(kart, race.tick);
    }
    if (race.tick !== lastTick) effects.update(race.tick);
    lastTick = race.tick;

    const { player, track } = race;
    const snap = cameraRespawns !== player.respawns;
    const contact = player.wallSide !== 0;
    cameraScrape = snap ? 0 : cameraScrape + (Number(contact) - cameraScrape) * damp(contact ? 9 : 5, frame);
    const bodyHeading = playerPose.heading + playerPose.slip * 0.23;
    const ahead = track.at(player.s + 0.85);
    const behind = track.at(player.s - 0.85);
    let tangent = Math.atan2(ahead.x - behind.x, ahead.z - behind.z);
    const alignment = Math.cos(angleDelta(tangent, bodyHeading));
    if (alignment < 0) tangent += Math.PI;
    // The preferred tangent changes direction near a square hit. Ease it out there.
    const tangentWeight = 0.68 * cameraScrape * Math.abs(alignment) ** 2;
    const want = scheme === 'fixed' ? FIXED_ANGLE
      : bodyHeading + angleDelta(tangent, bodyHeading) * tangentWeight;
    angle = snap ? want : angle + angleDelta(want, angle) * damp(7 - 2 * cameraScrape, frame);
    const ax = Math.sin(angle);
    const az = Math.cos(angle);
    if (snap) {
      cameraRespawns = player.respawns;
      cameraSpeed = playerPose.speed;
      cameraBoost = 0;
      anchor.set(playerPose.x, playerPose.y, playerPose.z);
    } else {
      const sideways = (playerPose.x - anchor.x) * az - (playerPose.z - anchor.z) * ax;
      // Keep longitudinal progress responsive while filtering corrections across the road.
      const lag = clamp(sideways * (1 - damp(8 - 3 * cameraScrape, frame)), -0.75, 0.75);
      anchor.set(playerPose.x - lag * az,
        anchor.y + (playerPose.y - anchor.y) * damp(12, frame), playerPose.z + lag * ax);
      cameraSpeed += (playerPose.speed - cameraSpeed) * damp(6, frame);
    }
    const portrait = width < height;
    const zoom = scheme === 'fixed' ? 1.27 : 1;
    const close = scheme === 'chase' && !menu && cameraDistance === 'close';
    const cameraHeight = (portrait ? 11.2 : 9.4) * zoom * (close ? (portrait ? 0.76 : 0.82) : 1);
    const trailing = (portrait ? 8.4 : 8.0) * zoom * (close ? (portrait ? 0.80 : 0.84) : 1);
    const staticFraming = reducedMotion || close;
    const boost = player.boost > 0 ? player.boostTier * 0.10 : 0;
    cameraBoost = staticFraming ? 0 : cameraBoost + (boost - cameraBoost) * damp(9, frame);
    const lead = scheme === 'chase' ? (portrait ? 4.2 : 4.0) + cameraSpeed * 0.075 : 0.8;
    camera.position.set(anchor.x - ax * (trailing + cameraBoost), anchor.y + cameraHeight,
      anchor.z - az * (trailing + cameraBoost));
    look.set(anchor.x + ax * lead, anchor.y, anchor.z + az * lead);
    if(track.terrain || race.textured){
      if(stage.crossing)stage.crossing(player,actors,race.karts);
      if(scheme==='chase'){
        camera.position.y-=(portrait?3.6:3.15)*(close ? .67 : 1);
        const dist=trailing*(portrait ? .55 : .38);
        const rise=reducedMotion?0:(track.at(player.s+(portrait?5:3.1)).y-player.y)*.6;
        look.set(anchor.x+ax*dist,anchor.y+.25+rise,anchor.z+az*dist);
      }
    }
    camera.lookAt(look);
    renderer.render(scene, camera);
  }

  function screenDirection(dx, dy) {
    const forward = new T.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new T.Vector3(-forward.z, 0, forward.x);
    return Math.atan2(dx * right.x - dy * forward.x, dx * right.z - dy * forward.z);
  }

  return {
    reset, render, screenDirection, prepareTrack, prepareRacer, prepareGhost,
    preview(target, racer) {
      // Render one still with the live kart materials. Reuse the game context.
      stillValid = false;
      const studio = new T.Scene();
      studio.background = new T.Color(0xffda99);
      studio.add(ambient.clone(),key.clone());
      const camera = new T.OrthographicCamera(-1.14,1.14,.646,-.646,.05,20);
      if (racer.previewSlot === 'wheels') {
        camera.zoom = 1.28;
        camera.updateProjectionMatrix();
      }
      camera.position.set(2.5,1.94,3.6);
      camera.lookAt(0,.35,0);
      const actor = makeKart(studio,models,textures,racer,false);
      const ctx = target.getContext('2d');
      const w = Math.min(canvas.width, canvas.height * target.width / target.height);
      const h = w * target.height / target.width;
      const ratio = renderer.getPixelRatio();
      const viewport = renderer.getViewport(new T.Vector4());
      try {
        renderer.setViewport(0,0,w/ratio,h/ratio);
        renderer.render(studio,camera);
        ctx.drawImage(canvas,0,canvas.height-h,w,h,0,0,target.width,target.height);
        if (racer.trail) {
          ctx.fillStyle = racer.trail;
          for (const y of [target.height-20,target.height-11]) {
            ctx.beginPath();
            ctx.moveTo(8,y);
            ctx.lineTo(target.width-12,y-4);
            ctx.lineTo(target.width-12,y+3);
            ctx.fill();
          }
        }
      } finally {
        actor.dispose();
        renderer.setViewport(viewport);
      }
    },
    setQuality(value) { low = value; stillValid = false; },
    counts: () => ({ triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }),
  };
}
