import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from '../vendor/three.module.min.js';
import { readGLB } from '../glb.js';
import { bakery, shops } from '../data/shops.js';

const root = new URL('../assets/', import.meta.url);
const read = file => readFileSync(new URL(file, root));
const m1=JSON.parse(readFileSync(new URL('./catalogue-draft.json', import.meta.url)));
const m2=JSON.parse(readFileSync(new URL('./catalogue-m2.json', import.meta.url)));
const m34=JSON.parse(readFileSync(new URL('./catalogue-m3-m4.json', import.meta.url)));
const webp=JSON.parse(readFileSync(new URL('./webp-m2.json', import.meta.url)));
const catalogue={...m1,...m2,...m34};
const upto=process.argv.includes('--upto') ? process.argv[process.argv.indexOf('--upto')+1] : 'm4';
assert.match(upto,/^m[1-4]$/,'Expected --upto m1, m2, m3 or m4');
const stage=Number(upto[1]);
assert.ok(stage===4 || !process.argv.includes('--write'),'Write the manifest after verifying all milestones');
const addedWebp=JSON.parse(readFileSync(new URL('./webp-m3-m4.json',import.meta.url)));
if (stage>=3) Object.assign(webp,Object.fromEntries(Object.entries(addedWebp).filter(([,spec])=>spec.milestone<=stage)));
const kinds = ['arm_l', 'arm_r', 'body', 'head', 'leg_l', 'leg_r'];
const attachments = ['hand', 'hat', 'back'];
const models = {};
const audioM2 = [
  ...['pop', 'drop', 'cash_sweep'].flatMap(name => [1,2,3].map(num => name+'_'+num)),
  ...[1,2,3,4].map(num => 'step_'+num),
  'pad_tick','pad_build','oven_ding','mixer_loop','register_bell','shopper_happy','shopper_sad','music_bakery_sketch',
];
const audioM4=[
  'music_bakery','music_diner','music_depot','music_menu','shop_complete','star_1','star_2','star_3',
  'rush_hour_bell','unlock','helper_hired','truck_dispatch','drive_thru_chime','critic_happy','assembly_click',
  'sort_batch','wrap_finish',...Array.from({length:6},(_,i)=>'honk_'+(i+1)),
  'grill_loop','fryer_loop','popper_loop','forklift_loop','wrap_loop','conveyor_loop',
];
const allAudio=stage>=4 ? [...audioM2,...audioM4] : audioM2;
const pos = new THREE.Vector3();

for (const [name, spec] of Object.entries(catalogue).filter(([,entry])=>(entry.milestone ?? 1)<=stage)) {
  const buf = read(spec.file);
  const { json, accessor } = readGLB(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  try {
    assert.equal(json.asset.version, '2.0');
    assert.equal(json.extensionsRequired?.length ?? 0, 0);
    for (const type of ['textures', 'skins', 'animations', 'images', 'cameras']) assert.equal(json[type]?.length ?? 0, 0, type);
    const names = new Map(json.nodes.map(node => [node.name, node]));
    for (const anchor of spec.anchors ?? []) assert.ok(names.has(anchor), 'missing anchor '+anchor);
    if (spec.group === 'rig') {
      for (const id of kinds) assert.notEqual(names.get(id)?.mesh, undefined, 'missing rig mesh '+id);
      for (const id of attachments) {
        assert.ok(names.has(id), 'missing rig anchor '+id);
        assert.equal(names.get(id).mesh, undefined, 'rig anchor has a mesh '+id);
      }
      assert.equal(names.get('rig')?.children?.length, 9);
    }
    const bounds = new THREE.Box3();
    let tris = 0;
    function nodeBounds(index, parentMatrix) {
      const node = json.nodes[index];
      const local = new THREE.Matrix4().compose(
        new THREE.Vector3(...(node.translation ?? [0,0,0])),
        new THREE.Quaternion(...(node.rotation ?? [0,0,0,1])),
        new THREE.Vector3(...(node.scale ?? [1,1,1])),
      );
      if (node.matrix) local.fromArray(node.matrix);
      const matrix = new THREE.Matrix4().multiplyMatrices(parentMatrix, local);
      for (const primitive of json.meshes?.[node.mesh]?.primitives ?? []) {
        assert.ok(primitive.attributes.COLOR_0 !== undefined, 'missing vertex colour');
        assert.ok(primitive.attributes.TEXCOORD_0 === undefined, 'unexpected UVs');
        assert.ok(primitive.targets === undefined, 'unexpected morph target');
        assert.equal(primitive.mode ?? 4, 4);
        const positions = accessor(primitive.attributes.POSITION);
        tris += (primitive.indices === undefined ? positions.data.length / 3 : accessor(primitive.indices).data.length) / 3;
        for (let offset = 0; offset < positions.data.length; offset += 3) {
          bounds.expandByPoint(pos.fromArray(positions.data, offset).applyMatrix4(matrix));
        }
        if (spec.group === 'rig') {
          let edge = node.name === 'body' || node.name === 'head' ? Infinity : -Infinity;
          for (let i = 1; i < positions.data.length; i += 3) {
            edge = node.name === 'body' || node.name === 'head' ? Math.min(edge, positions.data[i]) : Math.max(edge, positions.data[i]);
          }
          assert.ok(Math.abs(edge) <= .05, 'joint pivot far from mesh '+node.name);
        }
      }
      for (const child of node.children ?? []) nodeBounds(child, matrix);
    }
    for (const node of json.scenes[json.scene ?? 0].nodes) nodeBounds(node, new THREE.Matrix4());
    assert.ok(tris > 0 && tris <= spec.maxTris, 'triangle budget '+tris+' / '+spec.maxTris);
    const size = bounds.getSize(new THREE.Vector3());
    if (spec.cells) {
      assert.ok(Math.abs(size.x - (spec.cells[0]-.05)) <= .03, 'footprint width '+size.x);
      assert.ok(Math.abs(size.z - (spec.cells[1]-.05)) <= .03, 'footprint depth '+size.z);
      assert.ok(Math.abs(bounds.min.y) <= .02, 'footprint floor '+bounds.min.y);
      const centre = bounds.getCenter(new THREE.Vector3());
      assert.ok(Math.hypot(centre.x, centre.z) <= .075, 'off-centre footprint');
    }
    if (spec.stackH) {
      assert.ok(Math.abs(size.y-spec.stackH) <= .01 && Math.abs(bounds.min.y) <= .01, 'invalid stack height/origin');
    }
    models[name] = { ...spec, tris, bytes: buf.byteLength };
  } catch (error) {
    throw new Error(name + ': ' + error.message, { cause: error });
  }
}

if (stage>=2) {
  for (const shop of stage===2 ? [bakery] : Object.values(shops)) {
    for (const id of ['register','bin','pad',...shop.stations.map(station=>station.model),...shop.decor.map(spec=>spec.id)]) {
      if (id==='arcade_cabinet' && stage<4) continue;
      assert.ok(models[id],id);
    }
  }
}
assert.deepEqual(readdirSync(new URL('glb/', root)).sort(), Object.values(catalogue).map(entry => entry.file.slice(4)).sort());
const audio = {};
const aac = {};
for (const id of allAudio) {
  const file = 'ogg/'+id+'.ogg';
  const path = fileURLToPath(new URL(file, root));
  const details = JSON.parse(execFileSync('ffprobe', ['-v','error','-show_streams','-show_format','-of','json',path]));
  const stream = details.streams[0];
  assert.equal(stream.codec_name, 'vorbis', id);
  assert.equal(stream.sample_rate, '48000', id);
  const music = id.startsWith('music_');
  assert.equal(stream.channels, music ? 2 : 1, id);
  assert.ok(statSync(path).size < (music ? 1200000 : 60000), id);
  const duration = Number(details.format.duration);
  assert.ok(music ? (id.endsWith('_sketch') ? duration>=30 && duration<=45 : duration>=58 && duration<=69) : id.endsWith('_loop') ? duration>=1 && duration<=3 : duration<1, id);
  const measured = spawnSync('ffmpeg', ['-hide_banner','-i',path,'-af','loudnorm=print_format=json','-f','null','-'], { encoding: 'utf8' });
  assert.equal(measured.status, 0, id);
  const lufs = Number(measured.stderr.match(/"input_i"\s*:\s*"([\d.-]+)"/)?.[1]);
  if (duration >= .40) assert.ok(lufs >= -22 && lufs <= -12, id+' loudness '+lufs);
  audio[id] = file;
  if (stage>=2) {
    const fallback='aac/'+id+'.m4a';
    const fallbackPath=fileURLToPath(new URL(fallback,root));
    const track=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',fallbackPath])).streams[0];
    assert.equal(track.codec_name,'aac',id);
    assert.equal(track.sample_rate,'48000',id);
    assert.equal(track.channels,music ? 2 : 1,id);
    aac[id]=fallback;
  }
}
assert.deepEqual(readdirSync(new URL('ogg/', root)).sort(), [...audioM2,...audioM4].map(id=>id+'.ogg').sort());
const portrait = read('mabel.webp');
assert.equal(portrait.subarray(8,12).toString(), 'WEBP');
assert.ok(portrait.byteLength < 60_000);
if (upto==='m1') {
  console.log(Object.keys(models).length+' M1 models and '+allAudio.length+' audio originals checked');
  process.exit(0);
}
for (const [file,spec] of Object.entries(webp)) {
  const path=fileURLToPath(new URL(file,root));
  assert.ok(statSync(path).size<=spec.maxBytes,file);
  const [format,width,height]=execFileSync('magick',['identify','-format','%m %w %h',path],{encoding:'utf8'}).split(' ');
  assert.equal(format,'WEBP',file);
  assert.deepEqual([Number(width),Number(height)],spec.size,file);
}
if (stage<4) { console.log(Object.keys(models).length+' GLBs through '+upto+' verified'); process.exit(0); }
const expected=JSON.stringify({models,audio,aac,webp,portraits:{mabel:'mabel.webp',mabelM2:'webp/owners/mabel.webp',pete:'webp/owners/pete.webp',drivers:'webp/owners/drivers.webp',belgianWaffle:'webp/owners/belgian-waffle.webp',crispin:'webp/owners/crispin-zest.webp','duncan-rusk':'webp/owners/duncan-rusk.webp','tilly-malt':'webp/owners/tilly-malt.webp','rhoda-rye':'webp/owners/rhoda-rye.webp'}},null,2)+'\n';
if (process.argv.includes('--write')) writeFileSync(new URL('manifest.json',root),expected);
else assert.equal(read('manifest.json').toString(),expected,'manifest differs from verified assets');
console.log(Object.keys(models).length+' GLBs, '+allAudio.length+' audio pairs and '+(Object.keys(webp).length+1)+' WebP files checked');
