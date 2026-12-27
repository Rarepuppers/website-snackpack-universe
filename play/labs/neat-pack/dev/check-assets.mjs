import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readGLB } from '../glb.js';
import { catalogueURL, parseCatalogue } from '../catalogue.js';

const assetRoot = new URL('../assets/', import.meta.url);
const readJSON = (url) => JSON.parse(readFileSync(url, 'utf8'));
const manifest = readJSON(new URL('manifest.json', assetRoot));
const catalogue = parseCatalogue(readJSON(catalogueURL));
const conceptGate = process.argv.length === 3 && process.argv[2] === '--m5-concepts';
const milestone = conceptGate ? 'm4' : (process.argv[3] ?? 'm1').toLowerCase();
if (!conceptGate && ((process.argv.length !== 2 && (process.argv.length !== 4 || process.argv[2] !== '--upto')) ||
    !/^m[1-5]$/.test(milestone))) {
  console.error('Usage: node check-assets.mjs [--upto m1|m2|m3|m4|m5 | --m5-concepts]');
  process.exit(1);
}

const failures = [];
const listed = new Set();
const inventory = [];
function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}
function inspect(id, callback) {
  try { return callback(); } catch (error) { failures.push(`${id}: ${error.message}`); }
}
function pathOf(file) {
  requireThat(typeof file === 'string' && /^(glb|ogg|webp|themes)\/[\w.@/-]+$/.test(file) &&
    !file.split('/').includes('..'), `Invalid asset path ${file}`);
  listed.add(file);
  const path = fileURLToPath(new URL(file, assetRoot));
  requireThat(statSync(path).isFile(), `Not a file: ${file}`);
  return path;
}

function model(file, maximum) {
  const path = pathOf(file);
  const bytes = readFileSync(path);
  const { json, accessor } = readGLB(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  requireThat(json.asset?.version === '2.0' && json.buffers?.length === 1 && !json.buffers[0].uri,
    'Expected glTF 2.0 with embedded binary data');
  for (const key of ['animations', 'skins', 'cameras', 'images', 'textures', 'extensionsRequired', 'extensionsUsed']) {
    requireThat(!json[key]?.length, `Unsupported ${key}`);
  }
  requireThat(json.nodes?.length === 1 && json.nodes[0].mesh === 0 && json.meshes?.length === 1,
    'Expected a single mesh at the grid origin');
  const node = json.nodes[0];
  for (const [key, identity] of Object.entries({
    translation: [0, 0, 0], scale: [1, 1, 1], rotation: [0, 0, 0, 1],
    matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  })) {
    requireThat(!node[key] || identity.every((value, index) => Math.abs(node[key][index] - value) < 1e-6),
      `Non-identity node ${key}`);
  }
  for (const material of json.materials ?? []) {
    requireThat(!Object.keys(material).some((key) => key.startsWith('emissive') || key === 'extensions') &&
      (!material.alphaMode || material.alphaMode === 'OPAQUE') &&
      (material.pbrMetallicRoughness?.metallicFactor ?? 1) === 0 &&
      !Object.keys(material.pbrMetallicRoughness ?? {}).some((key) => key.endsWith('Texture')),
    'Expected matte opaque vertex-colour material');
  }
  const meshes = [];
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  for (const p of json.meshes[0].primitives) {
    requireThat((p.mode ?? 4) === 4 && !p.targets && !p.extensions && p.attributes.COLOR_0 !== undefined &&
      !Object.keys(p.attributes).some((key) => /^TEXCOORD|^JOINTS|^WEIGHTS/.test(key)),
    'Expected uncompressed vertex-colour triangle geometry without UVs or rigging');
    const positions = accessor(p.attributes.POSITION).data;
    const indices = accessor(p.indices).data;
    const color = accessor(p.attributes.COLOR_0);
    requireThat((color.size === 3 || color.size === 4) &&
      color.data.length / color.size === positions.length / 3, 'Malformed vertex colours');
    requireThat(indices.length % 3 === 0, 'Malformed triangle indices');
    if (color.size === 4) {
      requireThat(color.data.every((value, i) => i % 4 !== 3 || value === color.limit),
        'Unexpected vertex alpha');
    }
    for (let i = 0; i < positions.length; i++) {
      requireThat(Number.isFinite(positions[i]), 'Non-finite position');
      low[i % 3] = Math.min(low[i % 3], positions[i]);
      high[i % 3] = Math.max(high[i % 3], positions[i]);
    }
    requireThat(indices.every((index) => index * 3 + 2 < positions.length), 'Index outside position buffer');
    triangles += indices.length / 3;
    meshes.push({ positions, indices });
  }
  requireThat(triangles > 0 && triangles <= maximum, `${triangles} triangles exceeds ${maximum} or is empty`);
  inventory.push(`${file}\t${triangles}\t${bytes.length}`);
  return { low, high, meshes, triangles };
}

function visitTriangles(geometry, callback) {
  for (const { positions, indices } of geometry.meshes) {
    for (let n = 0; n < indices.length; n += 3) {
      callback([0, 1, 2].map((i) => Array.from(positions.subarray(indices[n + i] * 3, indices[n + i] * 3 + 3))));
    }
  }
}

function edge(a, b, x, z) {
  return (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
}
function raster(geometry, axes, steps, origin, pitch, accept = () => true) {
  const [width, depth] = steps;
  const mask = new Uint8Array(width * depth);
  visitTriangles(geometry, (triangle) => {
    if (!accept(triangle)) return;
    const points = triangle.map((v) => [v[axes[0]], v[axes[1]]]);
    const [a, b, c] = points;
    const orientation = Math.sign(edge(a, b, c[0], c[1]));
    if (!orientation) return;
    const range = (axis, limit) => [
      Math.max(0, Math.floor((Math.min(...points.map((p) => p[axis])) - origin[axis]) / pitch[axis])),
      Math.min(limit - 1, Math.floor((Math.max(...points.map((p) => p[axis])) - origin[axis]) / pitch[axis])),
    ];
    const [x0, x1] = range(0, width);
    const [z0, z1] = range(1, depth);
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const px = origin[0] + (x + .5) * pitch[0];
        const pz = origin[1] + (z + .5) * pitch[1];
        if ([edge(a,b,px,pz), edge(b,c,px,pz), edge(c,a,px,pz)]
          .every((distance) => distance * orientation >= -1e-8)) mask[z * width + x] = 1;
      }
    }
  });
  return mask;
}

function footprint(geometry, item, modelHeight) {
  const [w, d, h] = item.cells;
  requireThat(modelHeight === undefined || (modelHeight > .08 && modelHeight <= h),
    'Visual height must fit inside the logical height');
  for (const [axis, size] of [w, h, d].entries()) {
    const top = axis === 1 && modelHeight !== undefined ? modelHeight : size - .04;
    requireThat(Math.abs(geometry.low[axis] - .04) <= .020001 &&
      Math.abs(geometry.high[axis] - top) <= .020001 &&
      geometry.low[axis] >= 0 && geometry.high[axis] <= size,
    `Axis ${axis} outside inset envelope: ${geometry.low[axis]}–${geometry.high[axis]}`);
  }
  const mask = raster(geometry, [0, 2], [w * 16, d * 16], [0, 0], [1 / 16, 1 / 16]);
  const allowed = item.shape ? new Set(item.shape.map(([x, z]) => `${x},${z}`)) : null;
  for (let z = 0; z < d; z++) {
    for (let x = 0; x < w; x++) {
      let hits = 0;
      for (let j = 0; j < 16; j++) {
        for (let i = 0; i < 16; i++) hits += mask[(z * 16 + j) * w * 16 + x * 16 + i];
      }
      if (allowed && !allowed.has(`${x},${z}`)) {
        requireThat(hits === 0, `Silhouette covers ${hits} samples outside shape at (${x},${z})`);
      } else {
        requireThat(hits >= 70, `Footprint too sparse at (${x},${z}): ${hits}/256 samples`);
      }
    }
  }
}

function span(actual, expected, description) {
  requireThat(actual.every((value, i) => Math.abs(value - expected[i]) < 1e-5),
    `${description}: expected ${expected}, got ${actual}`);
}
function tileFaces(geometry, axes, fixed, planes, start, extent) {
  for (const plane of planes) {
    const mask = raster(geometry, axes, [16,16], start, extent.map((n) => n / 16),
      (triangle) => triangle.every((v) => Math.abs(v[fixed] - plane) < 1e-5));
    requireThat(mask.every(Boolean), `Gap in mating face at axis ${fixed}, ${plane}`);
  }
}

for (const [id, item] of Object.entries(catalogue)) {
  if (item.milestone > milestone && !manifest.models[id]) continue;
  inspect(id, () => {
    const entry = manifest.models[id];
    requireThat(entry, 'Catalogue item missing from manifest');
    for (const key of ['cells', 'shape', 'material', 'tags', 'variants']) {
      requireThat(JSON.stringify(item[key]) === JSON.stringify(entry[key]), `Manifest mismatch for ${key}`);
    }
    const maximum = (entry.shape?.length ?? entry.cells.reduce((a, n) => a * n, 1)) <= 2 ? 1500 : 3000;
    const geometry = model(entry.file, maximum);
    requireThat(entry.tris === geometry.triangles, 'Incorrect manifest triangle count');
    footprint(geometry, item, entry.modelHeight);
    for (const file of entry.variants) inspect(file, () => footprint(model(file, maximum), item, entry.modelHeight));
  });
}
for (const id of Object.keys(manifest.models)) {
  if (!Object.hasOwn(catalogue, id)) failures.push(`${id}: Manifest model missing from catalogue`);
}

const bentoParts = ['floor','wall','corner','divider','lid','blocked'];
function checkContainer(id, container) {
  const fitted = {};
  for (const part of bentoParts) {
    inspect(`${id} ${part}`, () => { fitted[part] = model(container.parts[part], 800); });
  }
  inspect(`${id} example`, () => model(container.example, 3000));
  inspect(`${id} tiling`, () => {
    const { floor, wall, corner, divider, lid, blocked } = fitted;
    span(floor.low, [0, -.06, 0], 'Floor low');
    span(floor.high, [1, 0, 1], 'Floor high');
    tileFaces(floor, [1,2], 0, [0,1], [-.06,0], [.048,1]);
    tileFaces(floor, [0,1], 2, [0,1], [0,-.06], [1,.048]);
    span(wall.low, [0, 0, -.08], 'Wall low');
    span(wall.high, [1, 1, .0055], 'Wall high');
    tileFaces(wall, [1,2], 0, [0,1], [0,-.08], [1,.08]);
    tileFaces(wall, [0,2], 1, [0,1], [0,-.08], [1,.08]);
    span(corner.low, [-.08, 0, -.08], 'Corner low');
    span(corner.high, [0, 1, 0], 'Corner high');
    tileFaces(corner, [1,2], 0, [-.08,0], [0,-.08], [1,.08]);
    tileFaces(corner, [0,1], 2, [-.08,0], [-.08,0], [.08,1]);
    span(divider.low, [0,0,-.015], 'Divider low');
    span(divider.high, [1,.84,.015], 'Divider high');
    requireThat(lid.low[0] >= -1e-6 && lid.low[2] >= -1e-6 && lid.high[0] <= 1.000001 &&
      lid.high[2] <= 1.000001, 'Lid must scale from a 1 × 1 cell envelope');
    requireThat(blocked.low.every((value) => value >= 0) && blocked.high.every((value) => value <= 1),
      'Sauce pot protrudes outside its blocked cell');
    requireThat(24*floor.triangles + 40*wall.triangles + 8*corner.triangles <= 3000,
      '6 × 4 × 2 assembled bento exceeds 3000 triangles');
  });
  for (const part of Object.keys(container.parts)) {
    if (!bentoParts.includes(part)) failures.push(`${id} ${part}: Unknown part`);
  }
}
const m3Kits = ['fridge','pantry','crate','sidetable'];
const m2Kits = ['bento','bento_small','lunchbox'];
const m3Layouts = {
  fridge: ['back_and_sides',[6,4,3],2],
  pantry: ['perimeter',[6,4,2],1],
  crate: ['perimeter',[6,5,4],2],
  sidetable: ['floor_only',[6,5,1],1],
};
const expectM3 = milestone >= 'm3';

function checkM3Kit(id, entry, rootId, category) {
  const { parts, layout, example, exampleSize, maxSize } = entry;
  const [expectedLayout, expectedMaximum, exampleHeight] = m3Layouts[rootId];
  requireThat(layout === expectedLayout, 'Incorrect container wall layout');
  span(maxSize, expectedMaximum, 'Largest supported container');
  span(exampleSize, [4,4,exampleHeight], 'Proof example size');
  requireThat(Object.keys(parts).length === bentoParts.length, 'Incomplete or unknown kit parts');
  const meshes = {};
  for (const name of bentoParts) {
    inspect(`${id} ${name}`, () => { meshes[name] = model(parts[name],800); });
  }
  inspect(`${id} example`, () => model(example,3000));
  const { floor, wall, corner, divider, lid, blocked } = meshes;
  if (!bentoParts.every((name) => meshes[name])) return;
  span(floor.low,[0,-.06,0],'Floor origin');
  span(floor.high,[1,0,1],'Floor top');
  tileFaces(floor,[1,2],0,[0,1],[-.06,0],[.048,1]);
  tileFaces(floor,[0,1],2,[0,1],[0,-.06],[1,.048]);
  span(wall.low,[0,0,category ? -.08 : -.084],'Wall decorative envelope');
  span(wall.high,[1,1,0],'Wall length and height');
  tileFaces(wall,[1,2],0,[0,1],[0,-.08],[1,.08]);
  tileFaces(wall,[0,2],1,[0,1],[0,-.08],[1,.08]);
  span(corner.low,[-.08,0,-.08],'Corner low');
  span(corner.high,[0,1,0],'Corner high');
  tileFaces(corner,[1,2],0,[-.08,0],[0,-.08],[1,.08]);
  tileFaces(corner,[0,1],2,[-.08,0],[-.08,0],[.08,1]);
  span(divider.low,[0,0,-.015],'Divider low');
  span(divider.high,[1,.84,.015],'Divider high');
  requireThat(lid.low[0] >= -1e-6 && lid.low[2] >= -1e-6 &&
    lid.high[0] <= 1.000001 && lid.high[2] <= 1.000001, 'Lid exceeds the 1 × 1 cell envelope');
  requireThat(blocked.low.every((value) => value >= 0) && blocked.high.every((value) => value <= 1),
    'Shelf stop protrudes outside its blocked cell');
  let endTriangles = 0;
  if (category) {
    requireThat(entry.category === category, 'Incorrect category for crate colourway');
    for (const [z,sign] of [[-.08,-1],[0,1]]) {
      const mask = raster(wall,[0,1],[16,16],[0,0],[1/16,1/16],([a,b,c]) => {
        const orientation = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        return orientation*sign > 0 && [a,b,c].every((v) => Math.abs(v[2]-z) < 1e-5);
      });
      requireThat(mask.every(Boolean), `Crate wall faces the wrong direction at Z=${z}`);
    }
    const stamp = model(entry.endMark,800);
    requireThat(stamp.low[0] >= 0 && stamp.low[1] >= 0 && stamp.high[0] <= 1 &&
      stamp.high[1] <= 1 && stamp.high[2] < -.084 && stamp.low[2] > -.1,
    'Crate symbol must fit its end mount outside the wall');
    endTriangles = stamp.triangles * 2;
  } else requireThat(!entry.endMark, 'Unexpected crate symbol');
  const [w,d,h] = maxSize;
  const walls = layout === 'floor_only' ? 0 : h * (2*d+(layout === 'perimeter' ? 2*w : w));
  const corners = layout === 'floor_only' ? 0 : 4*h;
  const triangles = w*d*floor.triangles + walls*wall.triangles + corners*corner.triangles + endTriangles;
  requireThat(triangles <= 3000, `Largest assembly has ${triangles} triangles (limit 3000)`);
}

const containerIds = milestone === 'm1' ? ['bento'] : [...m2Kits, ...(expectM3 ? m3Kits : [])];
for (const id of new Set([...containerIds, ...Object.keys(manifest.containers)])) {
  inspect(id, () => {
    requireThat([...m2Kits,...m3Kits].includes(id), 'Unknown container');
    const entry = manifest.containers[id];
    requireThat(entry, 'Missing container');
    if (m2Kits.includes(id)) checkContainer(id,entry);
    else {
      checkM3Kit(id,entry,id,id === 'crate' ? 'dry' : undefined);
      if (id === 'crate') {
        requireThat(Object.keys(entry.colourways ?? {}).sort().join(',') === 'cold,fresh',
          'Expected cold and fresh crate colourways');
        for (const category of ['cold','fresh']) inspect(`${id} ${category}`, () =>
          checkM3Kit(`${id}_${category}`,entry.colourways[category],id,category));
      }
    }
  });
}
if (milestone > 'm1' || manifest.containers.bento?.dividerVariants) inspect('leaf divider', () => {
  const leaf = model(manifest.containers.bento.dividerVariants.leaf, 800);
  requireThat(leaf.low[0] >= -1e-6 && leaf.high[0] <= 1.000001 &&
    leaf.low[1] >= -1e-6 && leaf.high[1] <= 1 && leaf.high[2]-leaf.low[2] <= .06,
    'Leaf divider is outside the one-cell divider envelope');
});
const expectM4 = milestone >= 'm4';
const setIds = ['bakery_table', ...(expectM3 ? ['farmhouse_kitchen','depot'] : []), ...(expectM4 ? ['shelf'] : [])];
const checkedSets = {};
for (const id of new Set([...setIds,...Object.keys(manifest.sets)])) {
  inspect(id, () => {
    requireThat(['bakery_table','farmhouse_kitchen','depot','shelf'].includes(id), 'Unknown room set');
    const geometry = model(manifest.sets[id],id === 'shelf' ? 15000 : 20000);
    checkedSets[id] = geometry;
    if (id === 'shelf') return;
    const inside = raster(geometry, [0,2], [128,128], [0,0], [1/16,1/16],
      (triangle) => triangle.some((vertex) => vertex[1] > 1e-6));
    requireThat(!inside.some(Boolean), 'Scenery covers the 8 × 8 play area');
  });
}

function audio(file, mode = 'effect') {
  const music = mode !== 'effect';
  const path = pathOf(file);
  const meta = JSON.parse(execFileSync('ffprobe', ['-v','error','-show_streams','-show_format','-of','json',path]));
  const stream = meta.streams[0];
  const size = Number(meta.format.size);
  const duration = Number(meta.format.duration);
  requireThat(meta.format.format_name === 'ogg' && meta.streams.length === 1 &&
    stream.codec_name === 'vorbis' && Number(stream.sample_rate) === 48000 &&
    stream.channels === (music ? 2 : 1), 'Expected 48 kHz Ogg Vorbis with correct channel count');
  const durationOK = mode === 'loop' ? duration >= 60 && duration <= 90
    : mode === 'sketch' ? duration >= 30 && duration <= 45
    : duration > 0 && duration < 1.2;
  requireThat(durationOK && size < (music ? 1200000 : 60000),
    `Audio duration or size out of budget: ${duration} s, ${size} bytes`);
  const output = execFileSync('ffmpeg', ['-v','error','-i',path,'-af',
    'apad=whole_dur=0.4,ebur128=metadata=1,ametadata=print:file=-','-f','null','-'], { encoding: 'utf8' });
  // One- to three-second short-term windows are unavailable for these
  // effects. Use the loudest 400 ms momentary window, padding short clips.
  const metric = music ? 'I' : 'M';
  const measured = [...output.matchAll(new RegExp(`lavfi\\.r128\\.${metric}=(-?[\\d.]+)`, 'g'))]
    .map((match) => Number(match[1]));
  const lufs = music ? measured.at(-1) : Math.max(...measured);
  requireThat(Math.abs(lufs + 16) <= 3.5, `Loudness ${lufs.toFixed(1)} LUFS (${metric})`);
  if (mode === 'loop') {
    const pcm = execFileSync('ffmpeg', ['-v','error','-i',path,'-f','s16le','-'],
      { maxBuffer: 24_000_000 });
    const frames = pcm.length / 4;
    requireThat(Math.abs(frames - Math.round(duration * 48000)) <= 1, 'Decoded loop has extra or missing frames');
    const near = 96;
    for (let channel = 0; channel < 2; channel++) {
      const sample = (frame) => pcm.readInt16LE(frame * 4 + channel * 2);
      let adjacent = 0;
      for (let i = 0; i < near; i++) {
        adjacent = Math.max(adjacent, Math.abs(sample(i + 1) - sample(i)),
          Math.abs(sample(frames - 1 - i) - sample(frames - 2 - i)));
      }
      const seam = Math.abs(sample(0) - sample(frames - 1));
      requireThat(seam <= adjacent + 32 && seam < 768,
        `Unnatural PCM step over loop boundary: ${seam}/32768`);
    }
  }
  inventory.push(`${file}\t${duration.toFixed(3)} s\t${size}\t${lufs.toFixed(1)} LUFS ${metric}`);
}
const cues = ['box_full','lid_close','music_world1_sketch'];
for (const material of ['soft','paper','wood','glass']) {
  for (const action of ['pickup','drop','slide']) {
    const key = `${material}_${action}`;
    cues.push(key);
    inspect(key, () => {
      const files = manifest.audio[key];
      requireThat(Array.isArray(files) && files.length === 4 && new Set(files).size === 4, 'Expected four variants');
      files.forEach((file, index) => inspect(file, () => {
        requireThat(file === `ogg/${key}_${index+1}.ogg`, 'Incorrect variant filename');
        audio(file);
      }));
    });
  }
}
for (const key of cues.slice(0,3)) inspect(key, () => {
  requireThat(manifest.audio[key] === `ogg/${key}.ogg`, 'Missing or incorrect audio filename');
  audio(manifest.audio[key], key === 'music_world1_sketch' ? 'sketch' : 'effect');
});
const loops = ['music_away','music_world1','music_world2','music_world3','music_menu'];
const stings = ['star_1','star_2','star_3','secret_found','unlock'];
for (const key of [...loops,...stings]) {
  if (expectM4 || Object.hasOwn(manifest.audio,key)) inspect(key, () => {
    requireThat(manifest.audio[key] === `ogg/${key}.ogg`, 'Missing or incorrect M4 audio filename');
    audio(manifest.audio[key], loops.includes(key) ? 'loop' : 'effect');
  });
}
for (const key of Object.keys(manifest.audio)) {
  if (![...cues,...loops,...stings].includes(key)) failures.push(`${key}: Unknown audio cue`);
}

const trophyIds = Array.from({length:12},(_,i) => `trophy_${String(i+1).padStart(2,'0')}`);
if (expectM4 || manifest.shelf) {
  inspect('shelf sockets', () => {
    const { slots } = manifest.shelf;
    const shelf = checkedSets.shelf;
    for (const [type,count] of [['trophies',12],['figurines',4]]) {
      requireThat(slots?.[type]?.length === count && new Set(slots[type].map(String)).size === count,
        `Expected ${count} distinct ${type} positions`);
      for (const point of slots[type]) {
        requireThat(point.length === 3 && point.every((n,i) => Number.isFinite(n) &&
          n >= shelf.low[i] && n <= shelf.high[i]), 'A mounting spot is outside the shelf');
      }
    }
  });
  for (const id of trophyIds) inspect(id, () => {
    const entry = manifest.shelf.trophies[id];
    requireThat(entry?.file === `glb/${id}.glb` && entry.name, 'Missing trophy or display name');
    const g = model(entry.file,1200);
    requireThat(Math.abs(g.low[1]) < 1e-5 && g.high[1] <= 1.12 && Math.max(...[0,2].map((axis) =>
      Math.max(Math.abs(g.low[axis]),Math.abs(g.high[axis])))) <= .54, 'Trophy must fit its shelf mount');
  });
  for (const id of Object.keys(manifest.shelf?.trophies ?? {})) {
    if (!trophyIds.includes(id)) failures.push(`${id}: Unknown trophy`);
  }
}

const secretIds = ['secret_pick','secret_feather','secret_button'];
if (expectM4 || manifest.secrets) {
  for (const [index,id] of secretIds.entries()) inspect(id, () => {
    const entry = manifest.secrets.items[id];
    requireThat(entry?.file === `glb/${id}.glb` && entry.world === index+1 && !!entry.name,
      'Missing canon item or incorrect world');
    span(entry.cells,[1,1,1],'Secret item box');
    footprint(model(entry.file,1500),entry);
  });
  inspect('secret box', () => {
    const entry = manifest.secrets.box;
    requireThat(entry?.file === 'glb/secret_box.glb', 'Missing Secret Box');
    span(entry.cells,[2,2,2],'Secret Box footprint');
    footprint(model(entry.file,3000),entry);
  });
}

const themes = { matcha_cafe:20, retro_diner:60, sakura_picnic:100, midnight_neon:150 };
function luminance(hex) {
  const color = [1,3,5].map((offset) => Number.parseInt(hex.slice(offset,offset+2),16)/255)
    .map((component) => component < .04045 ? component/12.92 : ((component+.055)/1.055)**2.4);
  return color[0]*.2126 + color[1]*.7152 + color[2]*.0722;
}
function contrast(ink, paper) {
  const [a,b] = [luminance(ink),luminance(paper)].sort((x,y) => y-x);
  return (a+.05)/(b+.05);
}
if (expectM4 || manifest.themes) {
  const color = /^#[a-fA-F0-9]{6}$/;
  const uiTokens = new Set([...readFileSync(new URL('ui-tokens.css',assetRoot),'utf8')
    .matchAll(/(--np-[a-z-]+):/g)].map((match) => match[1]));
  for (const [id,stars] of Object.entries(themes)) inspect(id, () => {
    const file = manifest.themes[id];
    requireThat(file === `themes/${id}.json`, 'Missing theme palette');
    const path = pathOf(file);
    const theme = readJSON(path);
    requireThat(theme.id === id && theme.unlockStars === stars && theme.name &&
      theme.set === `glb/set_bakery_table_${id}.glb`, 'Invalid theme ID, star gate or room variant');
    const set = model(theme.set,20000);
    const original = checkedSets.bakery_table;
    span(set.low,original.low,'Themed room origin and bounds');
    span(set.high,original.high,'Themed room extent');
    requireThat(set.triangles === original.triangles, 'A recolour must preserve the original room geometry');
    const { space, remap, containerSwatches } = theme.vertexColors;
    requireThat(space === 'srgb' && Object.keys(remap).length >= 28 &&
      Object.entries(remap).every(([a,b]) => color.test(a) && color.test(b)), 'Invalid colour remap');
    for (const container of ['bento','bento_small','lunchbox']) {
      const swatches = containerSwatches[container];
      requireThat(swatches?.length >= 5 && swatches.every((swatch) => Object.hasOwn(remap,swatch)),
        `Incomplete remap for ${container}`);
    }
    const ui = theme.ui;
    requireThat(Object.keys(ui).length >= 12 && Object.entries(ui).every(([name,value]) =>
      uiTokens.has(name) && /^#[a-fA-F0-9]{6}([a-fA-F0-9]{2})?$/.test(value)),
    'Unknown or invalid UI token');
    for (const [foreground,background] of [['ink','paper'],['muted','paper'],['button-ink','gold']]) {
      requireThat(color.test(ui[`--np-${foreground}`]) && color.test(ui[`--np-${background}`]) &&
        contrast(ui[`--np-${foreground}`],ui[`--np-${background}`]) >= 4.5,
      `The ${foreground} token needs stronger contrast on ${background}`);
    }
    inventory.push(`${file}\tpalette\t${statSync(path).size}`);
  });
  for (const id of Object.keys(manifest.themes ?? {})) {
    if (!Object.hasOwn(themes,id)) failures.push(`${id}: Unknown theme`);
  }
}

function checkWebP(file, expectedWidth, expectedHeight, maxBytes, transparent, mustBeOpaque = false) {
  const path = pathOf(file);
  const size = statSync(path).size;
  const [width, height, format, opaque] = execFileSync(
    'magick', ['identify','-format','%w %h %m %[opaque]',path], { encoding: 'utf8' }).trim().split(/\s+/);
  requireThat(format === 'WEBP' && Number(width) === expectedWidth &&
    Number(height) === expectedHeight && size < maxBytes && (!transparent || opaque === 'False') &&
    (!mustBeOpaque || opaque === 'True'),
    `Expected ${expectedWidth} × ${expectedHeight} WebP below ${maxBytes} bytes` +
    (transparent ? ' with transparency' : mustBeOpaque ? ' and fully opaque' : ''));
  inventory.push(`${file}\t${width} × ${height}\t${size}`);
}
const requiredIcons = ('undo hint eye swivel rotate tip lift star_on star_off lock play pause home settings ' +
  'back next replay sound_on sound_off music_on music_off vibe_on vibe_off hand_left hand_right daily ' +
  'shelf theme full_game secret world_bakery world_farm world_depot rule_fragile rule_heavy rule_upright ' +
  'rule_cold rule_dry rule_fresh panel button tray').split(' ');
const figurines = ['corgi_on_the_cob','belgian_waffle','bark_b_q','booklava'];
if (expectM4 || manifest.shelf?.display) {
  const display = manifest.shelf?.display;
  for (const [key, file, width, height, maxBytes] of [
    ['small', 'cabinet.webp', 600, 750, 30000],
    ['large', 'cabinet@2x.webp', 1200, 1500, 95000],
  ]) {
    const path = `webp/shelf/${file}`;
    inspect(path, () => {
      requireThat(display?.[key] === `./assets/${path}`, `Incorrect cabinet reference for ${key}`);
      checkWebP(path, width, height, maxBytes, false, true);
    });
  }
  const home = 'webp/shelf/home.webp';
  inspect(home, () => {
    const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    requireThat(markup.includes(`src="./assets/${home}"`), 'Missing shelf image in the Home markup');
    checkWebP(home, 192, 144, 8000, false, true);
  });
  const collectibles = [...trophyIds, ...figurines, ...secretIds, 'secret_box',
    'milestone_picnic', 'milestone_pantry', 'milestone_dispatch'];
  for (const id of collectibles) {
    const path = `webp/shelf/${id}.webp`;
    inspect(path, () => checkWebP(path, 256, 256, 9000, true));
  }
}
const surfaces = ['panel','button','tray'];
const expectM2 = milestone > 'm1';
for (const id of new Set([...(expectM2 ? requiredIcons : []), ...Object.keys(manifest.ui ?? {})])) {
  inspect(id, () => {
    const entry = manifest.ui[id];
    requireThat(entry, 'Missing UI asset');
    if (surfaces.includes(id)) {
      const slice = ['top','right','bottom','left'].map((edge) => entry.slice?.[edge]);
      requireThat(slice.every(n => Number.isInteger(n) && n > 0 && n < 64), 'Invalid 9-slice insets');
    }
    checkWebP(typeof entry === 'string' ? entry : entry.file, 128, 128, 16000, true);
  });
}
for (const id of new Set([...(expectM2 ? figurines : []), ...Object.keys(manifest.figurines ?? {})])) {
  inspect(id, () => {
    const figure = model(manifest.figurines?.[id], 3000);
    requireThat(figure.low[1] >= -1e-6 && Math.abs(figure.high[1]-2) < .12,
      'Figurine must stand on its base and be about two cells tall');
  });
}
const hosts = [...(expectM2 ? ['mabel'] : []), ...(expectM3 ? ['farmer_dot','captain_comb'] : [])];
for (const id of new Set([...hosts,...Object.keys(manifest.hosts ?? {})])) {
  inspect(id, () => {
    requireThat(['mabel','farmer_dot','captain_comb'].includes(id), 'Unknown host');
    checkWebP(manifest.hosts?.[id],512,512,60000,true);
  });
}
if (expectM2 || manifest.art) {
  inspect('title logo', () => checkWebP(manifest.art?.title_logo, 1200, 600, 120000, true));
  inspect('menu backdrop', () => checkWebP(manifest.art?.menu_bg, 1080, 1920, 200000, false));
}
if (manifest.art?.home_bento) {
  inspect('Home bento artwork', () => checkWebP(manifest.art.home_bento, 650, 650, 60000, true));
  inspect('Picnic keepsake artwork', () => checkWebP(manifest.art.picnic_bento, 650, 641, 60000, true));
}
for (const room of ['farmhouse','depot']) {
  if (manifest.art?.[`home_${room}`]) {
    inspect(`Home ${room} artwork`, () => checkWebP(manifest.art[`home_${room}`], 640, 480, 65000, true));
  }
}
for (const [room,file] of Object.entries(manifest.accents ?? {})) {
  inspect(`${room} scenery accents`, () => {
    requireThat(manifest.sets?.[room], 'Accent has no matching room');
    const {low,high} = model(file,4800);
    requireThat(low[2]>=-.54 && high[2]<=.54 && high[1]<=.55,
      'Tabletop scenery must stay within its shallow strip beside the board');
  });
}
if (expectM2) inspect('UI tokens', () => {
  const css = readFileSync(new URL('ui-tokens.css', assetRoot), 'utf8');
  requireThat(css.includes('--np-ink:') && css.includes('--np-radius-') &&
    css.includes('--np-shadow-') && css.includes('--np-text-'), 'Missing Neat Pack token groups');
});
if (conceptGate || milestone === 'm5' || manifest.launchIdentity) inspect('M5 icon concepts', () => {
  const concepts = manifest.launchIdentity?.iconConcepts;
  requireThat(Array.isArray(concepts) && concepts.length === 3 &&
    new Set(concepts.map(concept => concept.id)).size === 3, 'Expected three distinct icon concepts');
  for (const { id, title, description, background, file } of concepts) inspect(id, () => {
    requireThat(/^[a-z]+(?:_[a-z]+)*$/.test(id) && title?.trim() && description?.trim() &&
      /^#[0-9a-f]{6}$/i.test(background) && file === `webp/launch/${id}.webp`,
    'Invalid icon concept metadata');
    checkWebP(file, 1024, 1024, 240000, false, true);
  });
});
if (milestone === 'm5' || manifest.launchIdentity?.finals) inspect('M5 final launch art', () => {
  const { approvedConcept, iconConcepts, finals } = manifest.launchIdentity ?? {};
  requireThat(iconConcepts?.some(({ id }) => id === approvedConcept), 'Missing approved icon concept');
  const sizes = {
    launcher_icon: [512, 512], launcher_adaptive: [432, 432], launcher_monochrome: [432, 432],
    feature_graphic: [1024, 500], feature_graphic_notext: [1024, 500],
  };
  requireThat(finals && Object.keys(finals).length === Object.keys(sizes).length,
    'Expected three launcher previews and two feature graphics');
  for (const [id, [width, height]] of Object.entries(sizes)) inspect(id, () => {
    const file = finals[id];
    requireThat(file === `webp/launch/${id}.webp`, 'Invalid launch asset path');
    const mono = id === 'launcher_monochrome';
    checkWebP(file, width, height, 240000, mono, !mono);
  });
});
inspect('tray previews', () => {
  const {file,columns,files} = manifest.tray;
  checkWebP(file,columns*120,Math.ceil(files.length/columns)*80,180000,true);
});
for (const folder of ['glb', 'ogg', 'webp', 'themes']) {
  const url = new URL(folder + '/', assetRoot);
  let names;
  try { names = readdirSync(fileURLToPath(url), { recursive: true }); }
  catch (error) {
    if (error.code === 'ENOENT' && (folder === 'webp' || (folder === 'themes' && !expectM4))) continue;
    failures.push(error.message);
    continue;
  }
  for (const name of names) {
    const file = `${folder}/${name.replaceAll('\\','/')}`;
    if (/\.(glb|ogg|webp|json)$/.test(name) && !listed.has(file)) failures.push(`${file}: Unlisted file`);
  }
}
console.log('File\tTriangles, duration or dimensions\tBytes\tLoudness');
console.log(inventory.join('\n'));
if (failures.length) {
  console.error(failures.map((failure) => `FAIL ${failure}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log(`PASS ${conceptGate ? 'm5-concepts' : milestone}: ${inventory.length} files checked`);
}
