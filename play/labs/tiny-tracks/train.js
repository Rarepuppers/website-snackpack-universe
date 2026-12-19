// Rolling stock in local coordinates. +X faces forward, Y is up.
// Each moving part owns a pivot. All cars and spills share decoded geometry.
import * as THREE from './vendor/three.module.min.js';


const base = 'assets/train/';
export const portraits = {
  'Captain Comb': base+'captain.png', 'Farmer Dot': base+'dot.png', 'Pip Pollen': base+'pip.png'
};
const riders = ['skipper','gardener','elf','dog','gull'];
const names = ['the skipper','the gardener','the little elf','the dog','the gull','the golden engine'];
const bundles = {
  train:['classic','gold','axle','rods','open','flat'], friends:riders,
  apple:['apple','appleBroken'], fish:['fish','fishBroken'], honey:['honey','honeyBroken']
};

export function rewards(stars, levelIndex) {
  const tier = Math.min(6, Math.floor(stars/5));
  const count = Math.min(tier,riders.length);
  return { tier, label:names[tier-1], paint:tier===6 ? 'gold' : 'classic',
    rider:count ? riders[levelIndex%count] : null };
}

export async function loadTrain(files=bundles, directory=base) {
  const [{GLTFLoader},{MeshoptDecoder}] = await Promise.all([
    import('./vendor/loaders/GLTFLoader.js'), import('./vendor/meshopt_decoder.module.js')
  ]);
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const parts = new Map();
  await Promise.all(Object.entries({...files,...window.TT_REGION?.stock}).map(async ([file,keys]) => {
    const {scene} = await gltf.loadAsync(directory+file+'.glb');
    scene.updateMatrixWorld(true);
    for (const key of keys) {
      const meshes = [];
      scene.getObjectByName(key)?.traverse(m => { if (m.isMesh) meshes.push(m); });
      const [m] = meshes;
      if (meshes.length!==1 || !m.geometry.attributes.color) throw Error('Invalid train model '+key);
      const g = m.geometry.clone();
      // Expand quantized positions and normals before baking gltfpack's transforms.
      for (const id of ['position','normal']) {
        const a = g.attributes[id];
        const dst = new THREE.Float32BufferAttribute(new Float32Array(a.count*3),3);
        for (let i=0;i<a.count;i++) dst.setXYZ(i,a.getX(i),a.getY(i),a.getZ(i));
        g.setAttribute(id,dst);
      }
      g.applyMatrix4(m.matrixWorld);
      m.material.dispose();
      parts.set(key,g);
    }
  }));
  const paint = new THREE.MeshPhysicalMaterial({
    vertexColors:true, roughness:.48, clearcoat:.38, clearcoatRoughness:.24
  });
  const wood = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55});
  const glow = new THREE.MeshStandardMaterial({vertexColors:true,emissive:0xff8614,emissiveIntensity:.48});
  function toy(key) {
    const g = parts.get(key);
    if (!g) throw Error('Unknown toy '+key);
    const m = new THREE.Mesh(g, key==='lantern' ? glow :
      ['classic','gold','moonbeam','honey'].includes(key) ? paint : wood);
    m.name = key;
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  function chassis(name, drive) {
    const group = new THREE.Group();
    group.add(toy(name));
    const centers = drive ? [-.126,0,.126] : [-.1,.1];
    const wheels = new THREE.InstancedMesh(parts.get('axle'),wood,centers.length);
    wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    wheels.castShadow = true;
    group.add(wheels);
    const link = drive && toy('rods');
    if (link) group.add(link);
    const matrix = new THREE.Matrix4();
    group.userData.roll = distance => {
      const phase = -distance/.059;
      centers.forEach((x,i) => {
        wheels.setMatrixAt(i,matrix.makeRotationZ(phase).setPosition(x,.059,0));
      });
      wheels.instanceMatrix.needsUpdate = true;
      if (link) link.position.set(.031*Math.cos(phase),.059+.031*Math.sin(phase),0);
    };
    group.userData.roll(0);
    return group;
  }
  function engine({paint,rider}) {
    const group = chassis(paint,true);
    if (rider) {
      const passenger = toy(rider);
      passenger.position.set(-.112,.352,0);
      group.add(passenger);
    }
    return group;
  }
  function wagon(cargo) {
    const group = chassis(cargo==='lantern' ? 'carriage' : cargo==='honey' ? 'flat' : 'open',false);
    group.userData.items = [.075,-.075].map(x => {
      const item = toy(cargo);
      item.position.set(x,.13,0);
      group.add(item);
      return item;
    });
    return group;
  }
  return {toy,engine,wagon,parts};
}
