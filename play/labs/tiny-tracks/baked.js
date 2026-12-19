import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';

async function read(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error(path);
  return response;
}

export async function loadIsland(view, level, terrain) {
  const spec = (await (await read('models.json')).json())[level.id];
  if (!spec?.island || !spec.day || view.terrain !== terrain) return;
  const gold = new URLSearchParams(location.search).get('mood') === 'gold';
  const w = (level.w + 12) * 24, h = (level.h + 12) * 24;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.loadAsync(spec.island);
  const meshes = [];
  scene.traverse(o => { if (o.isMesh) meshes.push(o); });
  const dispose = () => meshes.forEach(m => { m.geometry.dispose(); m.material.dispose(); });
  let map, distance;
  try {
    if (!meshes.length || meshes.some(m => !m.geometry.attributes.uv1)) throw Error('Missing light UV');
    const textures = new THREE.TextureLoader();
    distance = await textures.loadAsync(spec.shore);
    if (distance.image.width !== w || distance.image.height !== h) throw Error('Invalid shore map');
    distance.flipY = false;
    distance.generateMipmaps = false;
    map = await textures.loadAsync(gold ? spec.gold : spec.day);
    if (map.image.width !== 1024 || map.image.height !== 1024) throw Error('Invalid bake');
  } catch (error) {
    dispose(); distance?.dispose(); map?.dispose(); throw error;
  }
  // A restart can reuse the same level object. Only install on this exact build.
  if (view.terrain !== terrain) { dispose(); distance.dispose(); map.dispose(); return; }
  map.flipY = false;
  map.channel = 1;
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  const material = new THREE.MeshBasicMaterial({ map });
  for (const m of meshes) { m.material.dispose(); m.material = material; }
  terrain.visible = false;
  view.world.add(scene);
  const water = view.water.material.uniforms;
  distance.magFilter = distance.minFilter = THREE.LinearFilter;
  distance.needsUpdate = true;
  water.uDist.value.dispose();
  water.uDist.value = distance;
  water.uBaked.value = true;
  view.baked = material;
  view.toys.group.visible = !view.signals;
  view.sun.color.set(gold ? '#ffbf83' : '#fff0d2');
  view.signals?.baked?.(spec, gold);
  view.trackGroup.children.forEach(piece => { piece.castShadow = false; });
}
