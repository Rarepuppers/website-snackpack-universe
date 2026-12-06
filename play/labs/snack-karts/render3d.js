import * as T from './vendor/three.module.min.js';
import { assetURL, loadAsset } from './assets.js';
import { readGLB } from './glb.js';
import { RACERS } from './data/racers.js';
import { edition } from './data/content.js';
import { SURFACES } from './surfaces.js';
import { angleDelta, clamp, wrap } from './track.js';

const BODY_MODELS = RACERS.map(racer => racer.model);
const GARAGE_BODIES = ['toaster_turbo','milk_carton_buggy','shopping_cart_cruiser','boba_cup_capsule'];
const PAID_PROPS = ['prop_picnic','prop_plate','prop_melon','prop_ant_hill','prop_sandwich','prop_fountain','prop_market_shelf','prop_basket','prop_slushie','prop_checkout','hazard_scanner'];
const PROP_NAMES = ['toaster', 'mug', 'teapot', 'bowl', 'butter', 'jam', 'loaf', 'croissant',
  'egg', 'cake', 'crumb', 'crumb_b', 'crumb_c', 'cookie', 'scone'];
const TIER_COLORS = ['blue', 'orange', 'purple'];
const TIER_LIGHT = [0, 0x72c9ff, 0xffa64c, 0xcc88ff];
const FIXED_ANGLE = -0.48;
const THEMES = {
  breakfast: { road: 0x615052, table: 0xbe8557 },
  sink: { road: 0x4d5863, table: 0x92a2a0 },
  toaster: { road: 0x644c4b, table: 0xb67d47 },
  stove: { road: 0x504952, table: 0x827577 },
  picnic: { road: 0x716454, table: 0x8ca464 }, melon: { road: 0x70644e, table: 0x94aa67 },
  ant: { road: 0x705941, table: 0xb99863 }, fountain: { road: 0x5b695b, table: 0x84a984 },
  market: { road: 0x4c516c, table: 0x796b8a }, freezer: { road: 0x536279, table: 0x8fa9c3 },
  shelf: { road: 0x5c4d65, table: 0x886c8e }, checkout: { road: 0x504563, table: 0x88628a },
};
const PHASE_MODELS = ['prop_sink', 'prop_sponge', 'prop_pan',
  'hazard_bubbles', 'hazard_milk', 'hazard_toast', 'hazard_burner',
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
    for (const side of [-1, 1]) {
      const point = track.at(s, offset + side * width / 2);
      positions.push(point.x, point.y + y, point.z);
    }
    const at = i * 2;
    if (i) indices.push(at - 2, at, at + 1, at - 2, at + 1, at - 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: 0.91, side: T.DoubleSide }));
  mesh.userData.owned = true;
  return mesh;
}

function batch(scene, prototype, positions) {
  prototype.updateMatrixWorld(true);
  const transform = new T.Object3D();
  const matrix = new T.Matrix4();
  prototype.traverse(obj => {
    if (!obj.isMesh || positions.length === 0) return;
    const mesh = new T.InstancedMesh(obj.geometry, obj.material, positions.length);
    positions.forEach(([point, angle, scale], index) => {
      transform.position.set(point.x, point.y, point.z);
      transform.rotation.set(0, angle, 0);
      transform.scale.setScalar(scale);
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

function vergePosition(track, s, side, verge, radius) {
  const clearance = track.width / 2 + radius + 0.12;
  for (const extra of [0, 0.5, 1, 1.9]) {
    const point = track.at(s, side * (track.width / 2 + Math.max(verge, radius + 0.23) + extra));
    if (track.samples.every(sample => (sample.x - point.x) ** 2 + (sample.z - point.z) ** 2 > clearance ** 2)) {
      return point;
    }
  }
  return null;
}

function buildCourse(scene, track, models) {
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
  // Mesh generated from exactly the same centre line used by collision.
  scene.add(strip(track, 280, track.width + 1.3, -0.11, 0xc99a63));
  scene.add(strip(track, 280, track.width, -0.025, theme.road));
  for (const side of [-1, 1]) {
    scene.add(strip(track, 280, 0.046, -0.023, 0xc7a48b, side * (track.width / 2 - 0.31)));
  }
  for (const zone of track.zones) {
    scene.add(strip(track, Math.max(4, Math.ceil(zone.length)), zone.width, -0.015, SURFACES[zone.type].color,
      zone.offset, zone.s - zone.length / 2, zone.length));
  }
  if (track.verge && track.verge !== 'curb') {
    for (const side of [-1,1]) scene.add(strip(track,280,0.69,-0.020,SURFACES[track.verge].color,side * (track.width / 2 - 0.39)));
  }
  const table = new T.Mesh(new T.BoxGeometry(105, 1.4, 106),
    new T.MeshStandardMaterial({ color: theme.table, roughness: 0.85 }));
  table.position.y = -0.83;
  table.userData.owned = true;
  scene.add(table);
  const kitchen = new T.Mesh(new T.PlaneGeometry(950, 950),
    new T.MeshStandardMaterial({ color: 0xd4cac0, roughness: 0.9 }));
  kitchen.rotation.x = -Math.PI / 2;
  kitchen.userData.owned = true;
  kitchen.position.y = -2.1;
  scene.add(kitchen);

  const paidTheme = ['picnic','melon','ant','fountain'].includes(track.theme) ? PAID_PROPS.slice(0,6)
    : ['market','freezer','shelf','checkout'].includes(track.theme) ? PAID_PROPS.slice(6,10) : [];
  const props = paidTheme.length ? [...paidTheme, ...PROP_NAMES.slice(2,11).map(name=>`prop_${name}`)] : PROP_NAMES.map(name=>`prop_${name}`);
  const segmentLength = track.length / 12;
  for (let area = 0; area < 12; area++) {
    const origin = area * segmentLength;
    const edges = [];
    for (let s = origin; s < origin + segmentLength - 0.35; s += 1.57) {
      for (const side of [-1, 1]) {
        const point = track.at(s, side * track.width * 0.5);
        edges.push([point, point.angle, 1]);
      }
    }
    batch(scene, models.edge_straight, edges);

    // Split scenery into twelve frustum-cullable groups. 150 placements,
    // with repeats drawn through instancing inside each group.
    for (let i = 0; i < props.length; i++) {
      const placements = [];
      for (let index = 0; index < (area % 2 ? 12 : 13); index++) {
        const prop = (index + area * 4) % props.length;
        if (i !== prop) continue;
        const side = (index + area) % 2 ? -1 : 1;
        const s = origin + segmentLength * (index + 0.42) / 13;
        const landmark = ['toaster', 'teapot', 'mug', 'bowl'].some(name => props[prop] === `prop_${name}`);
        const verge = landmark ? 0.95 : 1.55 + ((index * 13 + area) % 5) * 0.73;
        const scale = landmark ? 2.0 + (area % 3) * 0.29 : 1 + (index % 4) * 0.18;
        const point = vergePosition(track, s, side, verge, footprint(props[prop]) * scale);
        if (point) placements.push([point, point.angle + index * 0.37, scale]);
      }
      batch(scene, models[props[i]], placements);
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
    setPiece(scene, models.butter_boost_pad, { ...p, y: p.y - 0.142 }, p.angle, 1);
  }
  for (const mark of track.landmarks) {
    const p = vergePosition(track, mark.s, mark.side, 2.7, footprint(mark.model) * mark.size);
    if (p) setPiece(scene, models[mark.model], p, p.angle + Math.PI * 0.35, mark.size);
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
    return { mark, instances };
  });
  for (const patch of track.crumbs) {
    const p = track.at(patch.s, patch.side * (track.width / 2 - 0.72));
    setPiece(scene, models.prop_crumb_b, p, p.angle, 0.65);
  }
  return hazards;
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
  for (const wheel of wheels) tint(wheel,racer.wheels);
  const driver = root.getObjectByName('Driver');
  const head = root.getObjectByName('Head');
  const badge = new T.Mesh(new T.SphereGeometry(0.055, 8, 6),
    new T.MeshBasicMaterial({ color: racer.color }));
  badge.position.set(0, 0.19, -0.62);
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
    root,
    dispose() {
      scene.remove(root, shadow);
      for (const mesh of [shadow, badge, glow, ...sparks]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      shield.traverse(mesh => { if (mesh.isMesh) mesh.material.dispose(); });
      for (const material of ownedMaterials) material.dispose();
    },
    racePose(kart, pose, clock, frame) {
      root.position.set(pose.x, pose.y, pose.z);
      root.rotation.y = pose.heading + (kart.spin > 0 ? (1 - kart.spin / 0.9) * Math.PI * 4 : 0);
      root.scale.setScalar(kart.sugar > 0 ? 1.28 : 1);
      shield.visible = kart.shield;
      root.rotation.x = kart.boostTier === 3 && kart.boost > kart.boostSource - 0.25
        ? -0.12 * clamp((kart.boost - kart.boostSource + 0.25) / 0.25, 0, 1) : 0;
      shadow.position.set(pose.x, pose.y - 0.008, pose.z);
      shadow.rotation.z = -pose.heading;
      wheelAngle -= kart.speed * frame / 0.143;
      for (const wheel of wheels) wheel.rotation.x = wheelAngle;
      driver.rotation.z = kart.slip * 0.68;
      head.rotation.y = -kart.slip * 0.48;
      const tier = kart.tier || (kart.boost > 0 ? kart.boostTier : 0);
      for (const spark of sparks) {
        spark.visible = tier > 0;
        if (tier) {
          spark.material.map = textures.spark[tier - 1];
          spark.material.color.set(racer.trail ?? TIER_LIGHT[tier]);
          spark.material.opacity = (0.79 + 0.20 * Math.sin(clock * 32 + spark.position.x * 8));
          spark.scale.x = (kart.boost > 0 ? 1.18 : 0.64) + tier * 0.16;
        }
      }
      glow.visible = kart.boost > 0;
    },
  };
}

export async function createView(canvas, track, low) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setClearColor(0xd7c2aa);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xd7c2aa, 0.024);
  scene.add(new T.HemisphereLight(0xfff1d9, 0xa27d85, 2.25));
  const key = new T.DirectionalLight(0xffecd0, 1.75);
  key.position.set(-15, 25, -8);
  scene.add(key);
  const camera = new T.PerspectiveCamera(48, 1, 0.15, 160);
  const native = edition() === 'native';
  const bodies = native ? [...BODY_MODELS, ...GARAGE_BODIES] : BODY_MODELS.slice(0,2);
  const names = [...bodies.flatMap(model => [model, model + '_low']), ...(native ? PAID_PROPS : []),
    'edge_straight', 'start_gate', 'butter_boost_pad', 'item_box', ...PROP_NAMES.map(name => `prop_${name}`), ...PHASE_MODELS];
  const [models, spark, skid] = await Promise.all([
    Promise.all(names.map(async name => [name, await loadModel(name)])).then(Object.fromEntries),
    Promise.all(TIER_COLORS.map(name => loadTexture(`spark_ribbon_${name}`))),
    loadTexture('skid_decal'),
  ]);
  const course = new T.Group();
  const items = new T.Group();
  scene.add(course, items);
  let hazardViews = buildCourse(course, track, models);
  let currentTrack = track;
  let boxes = [];
  const tokens = new Map();
  const ghost = models.corn_cob_cruiser_low.clone(true);
  ghost.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.material = new T.MeshBasicMaterial({ color: 0x80e0ff, transparent:true, opacity:0.26, depthWrite:false });
  });
  ghost.visible = false;
  scene.add(ghost);
  const pickupGeometry = new T.RingGeometry(0.63, 0.73, 20);
  const pickupMaterial = new T.MeshBasicMaterial({ color: 0xffd76d, side: T.DoubleSide,
    transparent: true, opacity: 0.72, depthWrite: false });
  const textures = { spark, skid };
  const effects = makeParticles(scene, textures);
  let actors = [];
  let angle = 0;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let lastTick = -Infinity;
  const look = new T.Vector3();

  function reset(race, scheme) {
    for (const actor of actors) actor.dispose();
    if (race.track !== currentTrack) {
      course.traverse(node => {
        if (node.userData.owned) { node.geometry.dispose(); node.material.dispose(); }
        if (node.isInstancedMesh) node.dispose();
      });
      course.clear();
      currentTrack = race.track;
      hazardViews = buildCourse(course, race.track, models);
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
    angle = scheme === 'fixed' ? FIXED_ANGLE : race.player.heading;
    lastTick = -Infinity;
    effects.clear();
  }

  function render(race, previous, blend, frame, scheme, reducedMotion) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, low ? 1 : 1.55);
    if (w !== width || h !== height || ratio !== pixelRatio) {
      width = w;
      height = h;
      pixelRatio = ratio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.fov = w < h ? 56 : 48;
      camera.updateProjectionMatrix();
    }
    const clock = race.tick / 60;
    const ghostFrame = race.ghost?.poses[Math.floor(Math.max(0, race.tick) / 6)];
    ghost.visible = !!ghostFrame && race.tick >= 0;
    if (ghostFrame) {
      ghost.position.set(ghostFrame[0], ghostFrame[1], ghostFrame[2]);
      ghost.rotation.y = ghostFrame[3];
    }
    for (const [index, box] of race.boxes.entries()) {
      const { tin, halo, y } = boxes[index];
      const ready = race.tick >= box.readyAt || race.tick < 0;
      const flash = (race.tick - box.readyAt + 180) / 16;
      tin.visible = ready;
      halo.visible = ready || (flash >= 0 && flash < 1);
      const motion = reducedMotion ? 0 : Math.sin(clock * 5 + index);
      const scale = ready ? 1 + motion * 0.05 : 1 + Math.max(0, flash) * 0.8;
      halo.scale.setScalar(scale);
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
    for (const { mark, instances } of hazardViews) {
      const cycle = (Math.max(0, race.tick) + mark.phase);
      if (['burner','scanner'].includes(mark.type)) {
        const active = cycle % 240 >= 142;
        const warning = cycle % 240 >= 104;
        for (const { mesh } of instances) {
          mesh.scale.y = active ? 1.8 : warning ? 1.2 + Math.sin(clock * 19) * 0.28 : 0.36;
        }
      }
      if (mark.type === 'bubbles') {
        for (const [i, { mesh, y }] of instances.entries()) {
          mesh.visible = cycle % 210 < 105;
          mesh.position.y = y + (0.26 + 0.21 * Math.sin(clock * 6 + i));
        }
      }
    }
    for (const kart of race.karts) {
      const from = previous[kart.id] ?? kart;
      const pose = {
        x: from.x + (kart.x - from.x) * blend,
        y: from.y + (kart.y - from.y) * blend,
        z: from.z + (kart.z - from.z) * blend,
        heading: from.heading + angleDelta(kart.heading, from.heading) * blend,
      };
      actors[kart.id].racePose(kart, pose, clock, frame);
      if (race.tick !== lastTick) effects.mark(kart, race.tick);
    }
    if (race.tick !== lastTick) effects.update(race.tick);
    lastTick = race.tick;

    const player = actors[0].root.position;
    const want = scheme === 'fixed' ? FIXED_ANGLE : race.player.heading + race.player.slip * 0.23;
    angle += angleDelta(want, angle) * (scheme === 'fixed' ? 1 : 1 - Math.exp(-frame * 7));
    const ax = Math.sin(angle);
    const az = Math.cos(angle);
    const portrait = width < height;
    const zoom = scheme === 'fixed' ? 1.27 : 1;
    const cameraHeight = (portrait ? 11.2 : 8.3) * zoom;
    const trailing = (portrait ? 8.4 : 7.0) * zoom;
    const boost = !reducedMotion && race.player.boost > 0 ? (race.player.boostTier * 0.10) : 0;
    const lead = scheme === 'chase'
      ? (portrait ? 4.2 : 3.0) + race.player.speed * 0.075
      : 0.8;
    camera.position.set(player.x - ax * (trailing + boost), player.y + cameraHeight,
      player.z - az * (trailing + boost));
    const leadHeading = scheme === 'fixed' ? FIXED_ANGLE : race.player.heading;
    look.set(player.x + Math.sin(leadHeading) * lead, player.y, player.z + Math.cos(leadHeading) * lead);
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
    reset, render, screenDirection,
    setQuality(value) { low = value; },
    counts: () => ({ triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }),
  };
}
