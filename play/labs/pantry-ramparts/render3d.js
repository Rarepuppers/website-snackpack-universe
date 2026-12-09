import * as T from './vendor/three.module.min.js';
import { loadAsset } from './assets.js';
import { readGLB } from './glb.js';
import { HZ, firingAura } from './engine.js';
import { ARCHER_BRANCHES, ENEMIES, MAGE_BRANCHES, HEROES, towerTier } from './data/content.js';

const modelCache=new Map();
const artistCamera=[.3,8.3,7.9];
const dynamicTypes=[...Object.keys(ENEMIES),'arrow','feather','spell','ice','trebuchet','soldier'];
const textureLoader=new T.TextureLoader();

async function loadModel(name,base) {
  const buffer=await loadAsset(`${base}assets/models/${name}.glb`);
  const {json,accessor}=readGLB(buffer);
  const decoder=new DataView(buffer);
  const bin=28+decoder.getUint32(12,true);
  const maps=await Promise.all((json.images??[]).map(async image=>{
    const view=json.bufferViews[image.bufferView];
    const src=URL.createObjectURL(new Blob([new Uint8Array(buffer,bin+(view.byteOffset??0),view.byteLength)],{type:image.mimeType}));
    try {
      const map=await textureLoader.loadAsync(src);
      map.colorSpace=T.SRGBColorSpace;
      map.flipY=false;
      return map;
    } finally {
      URL.revokeObjectURL(src);
    }
  }));
  const materials=(json.materials??[]).map(data=>{
    const pbr=data.pbrMetallicRoughness??{};
    const [r,g,b]=pbr.baseColorFactor??[1,1,1];
    return new T.MeshStandardMaterial({
      color:new T.Color(r,g,b),roughness:pbr.roughnessFactor??.72,
      side:data.doubleSided?T.DoubleSide:T.FrontSide,
      map:maps[json.textures?.[pbr.baseColorTexture?.index]?.source]??null,
    });
  });
  const variants=new Map();
  const meshes=json.meshes.map(entry=>entry.primitives.map(primitive=>{
    const geometry=new T.BufferGeometry();
    const channel=json.materials?.[primitive.material]?.pbrMetallicRoughness?.baseColorTexture?.texCoord??0;
    const attributes={POSITION:'position',NORMAL:'normal',COLOR_0:'color',[`TEXCOORD_${channel}`]:'uv'};
    for (const [key,label] of Object.entries(attributes)) {
      if (primitive.attributes[key]===undefined) continue;
      const {data,size,normalized}=accessor(primitive.attributes[key]);
      geometry.setAttribute(label,new T.BufferAttribute(data,size,normalized));
    }
    geometry.setIndex(new T.BufferAttribute(accessor(primitive.indices).data,1));
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const colors=!!geometry.attributes.color;
    const key=`${primitive.material}:${colors}`;
    if (!variants.has(key)) {
      const material=(materials[primitive.material]??new T.MeshStandardMaterial()).clone();
      material.vertexColors=colors;
      variants.set(key,material);
    }
    return new T.Mesh(geometry,variants.get(key));
  }));
  function node(index) {
    const data=json.nodes[index];
    const obj=new T.Group();
    obj.name=data.name??'';
    if (data.translation) obj.position.fromArray(data.translation);
    if (data.rotation) obj.quaternion.fromArray(data.rotation);
    if (data.scale) obj.scale.fromArray(data.scale);
    if (data.matrix) obj.applyMatrix4(new T.Matrix4().fromArray(data.matrix));
    for (const mesh of meshes[data.mesh]??[]) obj.add(mesh.clone());
    for (const child of data.children??[]) obj.add(node(child));
    return obj;
  }
  const root=new T.Group();
  for (const index of json.scenes[json.scene??0].nodes) root.add(node(index));
  return root;
}

function model(name,base) {
  const key=base+name;
  if (!modelCache.has(key)) {
    modelCache.set(key,loadModel(name,base).catch(error=>{modelCache.delete(key);throw error}));
  }
  return modelCache.get(key);
}

function bakeTint(root) {
  const vertices=[], normals=[], colors=[];
  const pos=new T.Vector3(), normal=new T.Vector3();
  const normalMatrix=new T.Matrix3();
  root.updateMatrixWorld(true);
  root.traverse(object=>{
    if (!object.isMesh) return;
    const {position,normal:sourceNormal,color}=object.geometry.attributes;
    const indices=object.geometry.index;
    const tint=object.material.color;
    normalMatrix.getNormalMatrix(object.matrixWorld);
    for (let i=0;i<(indices?.count??position.count);i++) {
      const j=indices?indices.getX(i):i;
      pos.fromBufferAttribute(position,j).applyMatrix4(object.matrixWorld);
      normal.fromBufferAttribute(sourceNormal,j).applyNormalMatrix(normalMatrix);
      vertices.push(pos.x,pos.y,pos.z);
      normals.push(normal.x,normal.y,normal.z);
      colors.push(tint.r*(color?.getX(j)??1),tint.g*(color?.getY(j)??1),tint.b*(color?.getZ(j)??1));
    }
  });
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geometry;
}

function addLight(scene,color,strength,xyz) {
  const light=new T.DirectionalLight(color,strength);
  light.position.set(...xyz);
  scene.add(light);
}

function cameraFit(camera,element) {
  const aspect=Math.max(.1,element.clientWidth/Math.max(1,element.clientHeight));
  const width=Math.max(10.6,5.70*aspect);
  camera.left=-width/2;
  camera.right=width/2;
  camera.top=width/aspect/2;
  camera.bottom=-camera.top;
  camera.updateProjectionMatrix();
}

export async function showBoard(canvas, game, view) {
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,70);
  camera.position.set(...artistCamera);
  camera.lookAt(0,.06,0);
  camera.updateMatrixWorld();
  const vector=new T.Vector3();
  const ray=new T.Raycaster();
  const ground=new T.Plane(new T.Vector3(0,1,0),-.04);
  function project(x,z,y=.11) {
    cameraFit(camera,canvas);
    vector.set(x,y,z).project(camera);
    return {left:(vector.x+1)*50,top:(1-vector.y)*50};
  }
  function worldAt(clientX,clientY) {
    const rect=canvas.getBoundingClientRect();
    cameraFit(camera,canvas);
    ray.setFromCamera({x:(clientX-rect.left)/rect.width*2-1,y:1-(clientY-rect.top)/rect.height*2},camera);
    ray.ray.intersectPlane(ground,vector);
    return {x:vector.x,z:vector.z};
  }
  const fallback={
    project,worldAt,
    draw(state) {
      view.fallback(state,project);
    }, dispose(){},
  };
  let renderer;
  try {
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  } catch {
    view.onFallback();
    return fallback;
  }
  renderer.setPixelRatio(Math.min(view.high?1.65:1,devicePixelRatio));
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.37;
  scene.add(new T.HemisphereLight(0xffebce,0x92714a,2.05));
  addLight(scene,0xffddaf,2.35,[-4,7,6]);
  addLight(scene,0xc8eaff,.80,[5,5,-5]);
  const own=[];
  function material(options) {
    const m=new T.MeshStandardMaterial({roughness:.72,...options});
    own.push(m);
    return m;
  }
  function geometry(g) {
    own.push(g);
    return g;
  }
  const heroModel=HEROES[game.kit.hero].model;
  const enemySet=new Set(game.battle.waves.flatMap(wave=>wave.groups.map(group=>group.enemy)));
  if (enemySet.has('captain_gullbeak')) enemySet.add('moth_swarm');
  if (enemySet.has('stale_baron')) enemySet.add('burnt_toast_knight');
  if (enemySet.has('rat_king')) enemySet.add('rat_raider');
  const enemies=[...enemySet];
  const towers=game.kit.towers.flatMap(key=>Array.from({length:game.kit.maxTier},(_,index)=>towerTier(key,index+1).model));
  const sourceNames=[game.battle.decor.replace('.glb',''),'bakery_keep','paver_plot',heroModel,
    ...towers,...(game.kit.archerBranches?Object.values(ARCHER_BRANCHES).map(branch=>branch.model):[]),...(game.kit.mageBranches?Object.values(MAGE_BRANCHES).map(branch=>branch.model):[]),...enemies,'arrow','gate_open','gate_closed'];
  let models;
  try {
    models=new Map(await Promise.all(sourceNames.map(async name=>[name,await model(name,view.base??'')])));
  } catch (error) {
    renderer.dispose();
    console.error(error);
    view.onFallback();
    return fallback;
  }
  const painted=material({vertexColors:true});
  const clone=(name)=>models.get(name).clone(true);
  const boardMesh=new T.Mesh(geometry(bakeTint(models.get(sourceNames[0]))),painted);
  scene.add(boardMesh);
  const keep=clone('bakery_keep');
  keep.position.set(game.battle.keep.x+.43,.015,game.battle.keep.z);
  keep.scale.setScalar(.88);
  scene.add(keep);
  for (const plot of game.battle.plots) {
    const paver=clone('paver_plot');
    paver.position.set(plot.x,0,plot.z);
    paver.scale.set(.78,1,.78);
    scene.add(paver);
  }
  const routing=game.battle.routingGate;
  let gateArm, openPose, closedPose, gateTarget, gateStarted, gateFrom;
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  if (routing) {
    const gate=clone('gate_closed');
    const pos=routing.position;
    gate.position.set(pos.x,.16,pos.z);
    gate.rotation.y=Math.PI/2;
    gateArm=gate.getObjectByName('GateArm');
    closedPose=gateArm.quaternion.clone();
    openPose=clone('gate_open').getObjectByName('GateArm').quaternion.clone();
    gateFrom=closedPose.clone();
    scene.add(gate);
  }
  const rings=new T.Group();
  const ring=new T.Mesh(geometry(new T.RingGeometry(.98,1,64)),new T.MeshBasicMaterial({color:0xffed97,side:T.DoubleSide}));
  own.push(ring.material);
  ring.rotation.x=-Math.PI/2;
  rings.add(ring);
  scene.add(rings);
  const routeTrails=new Map();
  for (const path of Object.values(game.paths)) {
    if (path.flying || !routing || ![routing.groundPathA,routing.groundPathB].includes(path.id)) continue;
    const line=new T.Group();
    const primary=path.id===routing.groundPathA;
    const markerGeometry=geometry(new T.CircleGeometry(primary?.068:.064,primary?8:4));
    const markerMaterial=new T.MeshBasicMaterial({color:primary?0xffd36c:0x8df0dc,side:T.DoubleSide});
    own.push(markerMaterial);
    const step=primary?.24:.21;
    const count=Math.floor((path.length-1)/step);
    const markers=new T.InstancedMesh(markerGeometry,markerMaterial,count);
    const matrix=new T.Matrix4().makeRotationX(-Math.PI/2);
    for (let i=0;i<count;i++) {
      const point=path.at(1+i*step);
      matrix.setPosition(point.x,point.y+.025,point.z);
      markers.setMatrixAt(i,matrix);
    }
    line.add(markers);
    scene.add(line);
    routeTrails.set(path.id,line);
  }

  const hero=clone(heroModel);
  hero.scale.setScalar(HEROES[game.kit.hero].flying?.60:.77);
  scene.add(hero);
  const instancePools=new Map();
  const maxInstances=224;
  for (const type of dynamicTypes.filter(key=>!ENEMIES[key]||enemySet.has(key))) {
    const custom=type==='soldier'||type==='trebuchet'||type==='spell'||type==='feather'||type==='ice';
    const mesh=new T.InstancedMesh(
      geometry(type==='soldier'?new T.CapsuleGeometry(.07,.13,2,5):
        type==='trebuchet'?new T.IcosahedronGeometry(.12,0):type==='spell'?new T.IcosahedronGeometry(.083,0):['feather','ice'].includes(type)?new T.OctahedronGeometry(.095):bakeTint(models.get(type))),
      custom?material({color:type==='soldier'?0x457d63:type==='spell'?0xa8efcd:type==='feather'?0x9ad4ff:type==='ice'?0xb8f9ff:0x79533d}):painted,maxInstances,
    );
    mesh.count=0;
    mesh.frustumCulled=false;
    scene.add(mesh);
    instancePools.set(type,mesh);
  }
  const hp=new T.InstancedMesh(geometry(new T.PlaneGeometry(.27,.026)),new T.MeshBasicMaterial({color:0xc5f076}),120);
  hp.frustumCulled=false;
  hp.count=0;
  own.push(hp.material);
  scene.add(hp);
  const markerMaterial=new T.MeshBasicMaterial({color:0xffca69});
  own.push(markerMaterial);
  const statuses=new T.InstancedMesh(geometry(new T.PlaneGeometry(.085,.023)),markerMaterial,256);
  statuses.frustumCulled=false;
  statuses.count=0;
  scene.add(statuses);
  const chillMaterial=new T.MeshBasicMaterial({color:0xa9f5ff});
  const beamMaterial=new T.MeshBasicMaterial({color:0xffc573,transparent:true,opacity:.81});
  const feastMaterial=new T.MeshBasicMaterial({color:0xffda9b,transparent:true,opacity:.58,side:T.DoubleSide});
  own.push(chillMaterial,beamMaterial,feastMaterial);
  const armourShape=new T.Shape();
  armourShape.moveTo(-.08,.065);
  armourShape.lineTo(.08,.065);
  armourShape.lineTo(.075,-.025);
  armourShape.lineTo(0,-.085);
  armourShape.lineTo(-.075,-.025);
  armourShape.closePath();
  const split=new T.Path();
  split.moveTo(-.02,.05);
  split.lineTo(.014,.05);
  split.lineTo(-.009,.004);
  split.lineTo(.025,.004);
  split.lineTo(-.017,-.062);
  split.lineTo(-.005,-.015);
  split.lineTo(-.037,-.015);
  split.closePath();
  armourShape.holes.push(split);
  const armour=new T.InstancedMesh(geometry(new T.ShapeGeometry(armourShape)),markerMaterial,120);
  const chills=new T.InstancedMesh(geometry(new T.RingGeometry(.069,.089,8,1,.33,Math.PI*2-.66)),chillMaterial,120);
  const beams=new T.InstancedMesh(geometry(new T.CylinderGeometry(.019,.025,1,5)),beamMaterial,14);
  const frostShards=new T.InstancedMesh(geometry(new T.OctahedronGeometry(.061)),chillMaterial,72);
  const bursts=[];
  const dash=geometry(new T.RingGeometry(.978,1,6,1,0,Math.PI/9));
  const feastMark=new T.InstancedMesh(dash,feastMaterial,12);
  const dashMatrix=new T.Matrix4();
  for (let i=0;i<12;i++) feastMark.setMatrixAt(i,dashMatrix.makeRotationZ(i*Math.PI/6));
  feastMark.instanceMatrix.needsUpdate=true;
  feastMark.rotation.x=-Math.PI/2;
  for (const mesh of [armour,chills,beams,frostShards]) {
    mesh.frustumCulled=false;
    mesh.count=0;
  }
  scene.add(armour,chills,beams,feastMark,frostShards);
  const dummy=new T.Object3D();
  const up=new T.Vector3(0,1,0), direction=new T.Vector3();
  const from=new T.Vector3(),to=new T.Vector3();
  const visuals=new Map();
  let previous=new Map(), current=new Map();
  let renderedTick=-1;
  let width=0,height=0;

  function syncInstances(state,fraction) {
    for (const mesh of instancePools.values()) mesh.count=0;
    hp.count=0;
    const army=state.vanguard?[...state.towers,state.vanguard]:state.towers;
    const troops=army.flatMap(tower=>tower.soldiers.filter(soldier=>soldier.hp>0).map(soldier=>({...soldier,type:'soldier'})));
    const units=[...state.enemies,...state.projectiles,...troops];
    if (state.tick!==renderedTick) {
      previous=current;
      current=new Map(units.map(unit=>[unit.id,{x:unit.x,y:unit.y,z:unit.z}]));
      renderedTick=state.tick;
    }
    for (const unit of units) {
      const mesh=instancePools.get(unit.type);
      if (!mesh || mesh.count>=maxInstances) continue;
      const last=previous.get(unit.id)??unit;
      dummy.position.set(T.MathUtils.lerp(last.x,unit.x,fraction),T.MathUtils.lerp(last.y,unit.y,fraction),T.MathUtils.lerp(last.z,unit.z,fraction));
      dummy.rotation.set(0,unit.angle??0,0);
      const boss=ENEMIES[unit.type]?.boss;
      const scale=boss?1.05:ENEMIES[unit.type] ? .76 : unit.type==='arrow'?.48:1;
      const phase=(state.tick-(unit.rallyTick??-Infinity))/(HZ*.85);
      const lift=boss && !reduceMotion.matches && phase>=0 && phase<1?Math.sin(Math.PI*phase):0;
      dummy.position.y+=lift*(unit.flying?.24:.15);
      dummy.rotateZ(lift*(unit.flying?.44:-.18));
      dummy.scale.setScalar(scale*(1+.10*lift));
      dummy.updateMatrix();
      mesh.setMatrixAt(mesh.count++,dummy.matrix);
      if (ENEMIES[unit.type] && unit.hp<unit.maxHP && hp.count<120) {
        dummy.position.y+=ENEMIES[unit.type]?.boss?1.0:.39;
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.set(Math.max(.12,unit.hp/unit.maxHP),1,1);
        dummy.updateMatrix();
        hp.setMatrixAt(hp.count++,dummy.matrix);
      }
    }
    for (const mesh of [...instancePools.values(),hp]) mesh.instanceMatrix.needsUpdate=true;
  }

  function syncStatuses(state) {
    statuses.count=0;
    armour.count=0;
    chills.count=0;
    beams.count=0;
    function pair(unit,height,mask) {
      dummy.position.set(unit.x,height,unit.z);
      dummy.quaternion.copy(camera.quaternion);
      for (const side of [-1,1]) {
        dummy.position.x=unit.x+side*.050;
        dummy.quaternion.copy(camera.quaternion);
        dummy.rotateZ(side*mask);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        statuses.setMatrixAt(statuses.count++,dummy.matrix);
      }
    }
    for (const enemy of state.enemies) {
      if (armour.count<120 && (enemy.exposedUntil??0)>state.tick) {
        dummy.position.set(enemy.x+.14,enemy.y+.46,enemy.z);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        armour.setMatrixAt(armour.count++,dummy.matrix);
      }
      if (chills.count<120 && (enemy.chillUntil??0)>state.tick) {
        dummy.position.set(enemy.x-.15,enemy.y+.35,enemy.z);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        chills.setMatrixAt(chills.count++,dummy.matrix);
      }
    }
    for (const tower of state.towers) {
      if (statuses.count>=250) break;
      if (firingAura(state.towers,tower,state.feast)) pair(tower,1.10,1.02);
      if (tower.branch!=='sunbeam' || beams.count>=14) continue;
      const target=state.enemies.find(enemy=>enemy.id===tower.focusId);
      if (!target) continue;
      from.set(tower.x,.84,tower.z);
      to.set(target.x,target.y+.24,target.z);
      direction.subVectors(to,from);
      dummy.position.lerpVectors(from,to,.5);
      dummy.scale.set(1,direction.length(),1);
      dummy.quaternion.setFromUnitVectors(up,direction.normalize());
      dummy.updateMatrix();
      beams.setMatrixAt(beams.count++,dummy.matrix);
    }
    feastMark.visible=!!state.feast;
    if (state.feast) {
      feastMark.position.set(state.feast.x,state.feast.y+.063,state.feast.z);
      feastMark.scale.set(state.feast.range,state.feast.range,1);
    }
    for (const mesh of [statuses,armour,chills,beams]) mesh.instanceMatrix.needsUpdate=true;
  }

  function syncFrostBursts(tick) {
    const previousCount=frostShards.count;
    frostShards.count=0;
    const duration=HZ*.32;
    while (bursts.length && tick-bursts[0].tick>=duration) bursts.shift();
    const amount=view.high?6:3;
    for (const burst of bursts) {
      const progress=(tick-burst.tick)/duration;
      for (let i=0;i<amount;i++) {
        const angle=i*Math.PI*2/amount+burst.tick*.13;
        const spread=.10+.34*progress;
        dummy.position.set(burst.x+Math.cos(angle)*spread,.14+Math.sin(progress*Math.PI)*.21,
          burst.z+Math.sin(angle)*spread);
        dummy.rotation.set(progress,angle,0);
        dummy.scale.set(.70*(1-progress),1.30*(1-progress),.70*(1-progress));
        dummy.updateMatrix();
        frostShards.setMatrixAt(frostShards.count++,dummy.matrix);
      }
    }
    if (frostShards.count || previousCount) frostShards.instanceMatrix.needsUpdate=true;
  }

  function draw(state, selected, fraction=1) {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (w!==width || h!==height) {
      width=w;
      height=h;
      cameraFit(camera,canvas);
      renderer.setSize(w,h,false);
    }
    for (const tower of state.towers) {
      const existing=visuals.get(tower.plotId);
      const name=towerTier(tower.tower,tower.tier,tower.branch).model;
      if (existing?.name===name) continue;
      if (existing) scene.remove(existing.object);
      const object=clone(name);
      object.position.set(tower.x,.125,tower.z);
      object.scale.setScalar(.81);
      scene.add(object);
      visuals.set(tower.plotId,{name,object});
    }
    for (const [plot,visual] of visuals) {
      if (state.towers.some(tower=>tower.plotId===plot)) continue;
      scene.remove(visual.object);
      visuals.delete(plot);
    }
    const route=state.active?state.waveRoute:state.route;
    if (gateArm) {
      const now=performance.now();
      const target=route===routing.groundPathB?openPose:closedPose;
      if (target!==gateTarget) {
        gateFrom.copy(gateTarget?gateArm.quaternion:target);
        gateTarget=target;
        gateStarted=now;
      }
      const progress=reduceMotion.matches?1:Math.min(1,(now-gateStarted)/220);
      gateArm.quaternion.slerpQuaternions(gateFrom,gateTarget,T.MathUtils.smoothstep(progress,0,1));
    }
    for (const [id,trail] of routeTrails) trail.visible=view.patterns && id===route;
    hero.visible=state.hero.hp>0;
    hero.position.set(state.hero.x,state.hero.y,state.hero.z);
    hero.rotation.y=state.hero.angle;
    ring.visible=!!selected;
    if (selected) {
      const tower=state.towers.find(item=>item.plotId===selected);
      const plot=game.battle.plots.find(item=>item.id===selected);
      const range=tower?towerTier(tower.tower,tower.tier,tower.branch).range:towerTier('archer').range;
      ring.position.set(plot.x,.08,plot.z);
      ring.scale.set(range,range,1);
    }
    syncInstances(state,fraction);
    syncStatuses(state);
    syncFrostBursts(state.tick);
    renderer.render(scene,camera);
  }

  return {
    draw,project,worldAt,
    effects(events) {
      if (reduceMotion.matches) return;
      for (const event of events) {
        if (event.name!=='frost-impact') continue;
        if (bursts.length===12) bursts.shift();
        bursts.push(event);
      }
    },
    metrics:()=>({...renderer.info.render}),
    settings(high,patterns) {
      renderer.setPixelRatio(Math.min(high?1.65:1,devicePixelRatio));
      view.high=high;
      view.patterns=patterns;
      width=0;
    },
    dispose() {
      for (const resource of own) resource.dispose();
      renderer.dispose();
    },
  };
}
