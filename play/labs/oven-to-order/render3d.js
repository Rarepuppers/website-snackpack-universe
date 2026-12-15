import { menuFor } from './finishes.js';
import { counters, specials } from './service.js';
import * as THREE from './vendor/three.module.min.js';
import { readGLB } from './glb.js';
import { approach, bakery, recipes } from './data/shops.js';
import { activeStation, order, toastStand } from './engine.js';

import { asset } from './resources.js';
const vertexPaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .79 });
const dot = new THREE.Vector3();
const palette = new Map();
const cube = new THREE.BoxGeometry();
const stationFinishes = {
  crate_flour: 'bakery_finish_flour',
  shelf_bread: 'bakery_finish_shelf',
  popper: 'diner_finish_popper',
  counter_diner: 'diner_finish_counter',
  assembly_table: 'diner_finish_prep',
  drive_thru: 'diner_finish_window',
  sort_table: 'depot_finish_sort',
  dock_bay: 'depot_finish_dock',
};


function paint(color) {
  if (!palette.has(color)) palette.set(color, new THREE.MeshStandardMaterial({ color, roughness: .84 }));
  return palette.get(color);
}

function block(group, x, y, z, w, h, d, color) {
  const mesh = new THREE.Mesh(cube, paint(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  group.add(mesh);
  return mesh;
}

function fittings(model,station) {
  return [0,1].map(i=>{
    const tier=new THREE.Group();
    model.add(tier);
    const trim=i?'#ffc94a':'#51b9a0';
    if(station.sells||station.dispatch) {
      const y=1.13+i*.34;
      block(tier,0,y,0,1.68,.065,.85,'#af633b');
      block(tier,0,y,.43,1.7,.09,.065,trim);
      for(const x of [-.8,.8])block(tier,x,y+.12,0,.075,.34,.82,'#804b32');
      if(i)block(tier,0,y+.34,0,1.74,.07,.91,trim);
    } else {
      block(tier,0,.23+i*.11,0,1.46,.065,1.42,trim);
      if(i) {
        block(tier,0,1.52,0,1.65,.18,1.47,'#a85937');
        block(tier,0,1.67,0,1.35,.14,1.23,trim);
      } else block(tier,0,.9,.78,1.04,.1,.16,'#cf7346');
      const x=i?.32:-.32;
      block(tier,x,1.26,.77,.27,.26,.11,'#392d2b');
      block(tier,x,1.26,.84,.21,.2,.05,'#ffefd0');
      block(tier,x,1.29,.88,.04,.14,.03,'#b9442b').rotation.z=i?.58:-.58;
    }
    return tier;
  });
}

// Decoration sockets are visual only. All parts share the same geometry and paint cache.
function installStyle(world,id,slot,s) {
  const group=new THREE.Group();
  world.add(group);
  const rack=Object.values(s.stations).find(t=>t.sells||t.dispatch);
  const points={window:[-5.6,0,-7.7],entrance:[-2.7,0,8.2],counter:[rack.x,0,rack.z],
    wall:[-3,0,-9],sign:[.8,0,-9.2],project:[-5.5,0,6.3],spill:[-2,0,1]};
  group.position.set(...points[slot]);
  const b=(...args)=>block(group,...args);
  const red='#b84032',cream='#fff1bd',oak='#844531',gold='#ffc348',green='#23725c',ink='#3b3132';
  const plant=(x,y,flower)=>{
    b(x,y+.28,0,.6,.55,.57,red);
    b(x,y+.56,0,.69,.12,.64,oak);
    for(let i=-1;i<=1;i++)b(x+i*.23,y+.85,0,.22,.61,.27,i?green:'#73ab4a').rotation.z=-i*.6;
    if(flower)b(x,y+1.23,0,.35,.3,.3,gold).rotation.z=.65;
  };
  if(/^(bakery|diner|depot)[0-3]$/.test(id)){
    const tone=id.startsWith('bakery')?'#c66d43':id.startsWith('diner')?'#f85c93':'#2789b6';
    const tier=Number(id.at(-1));
    if(id==='bakery0')for(const x of [-.76,0,.76])plant(x,0,true);
    else if(id==='bakery2'){
      for(const x of [-1,1])b(x,1,0,.1,2,.1,green);
      for(let i=-3;i<=3;i++)b(i*.35,2,0,.35,.18,1.85,i%2?tone:cream).rotation.x=.23;
    }else{
      b(0,1.68,0,2.5,1.28,.2,ink);
      for(let i=-2;i<=2;i++){
        const y=1.75+(tier===3&&i%2?.15:0);
        b(i*.44,y,.16,.39,tier===0?.52:.93,.13,i%2?tone:cream).rotation.z=tier===2?.5:0;
        if(tier===3)b(i*.44,1.18,.2,.14,.14,.1,gold);
      }
      if(id==='diner0')b(.12,2.15,.27,.13,.65,.13,gold).rotation.z=-.3;
      if(id==='diner2')for(const x of [-.66,.66])b(x,1.23,.3,.35,.35,.15,ink);
    }
  } else if(id==='spill'){
    for(let i=-1;i<2;i++)b(.55*i,.065,.23*i,1,.035,.78,cream).rotation.y=i*.5;
    b(.65,.54,0,.085,1.14,.09,oak).rotation.z=-.45;
    b(.42,.13,0,.62,.18,.36,green);
  } else if(['basil','herbs','flowers','barrier'].includes(id)){
    for(const x of id==='basil'?[0]:[-.76,0,.76])plant(x,id==='herbs'?1:0,id==='flowers');
    if(id==='herbs')for(const x of [-.76,0,.76])b(x,1.98,-.35,.06,1.94,.05,oak);
  } else if(['stripe','check'].includes(id)){
    for(let i=0;i<8;i++)for(let j=0;j<2;j++)b(-.77+i*.22,.43+.32*j,.55,.22,.31,.05,(i+(id==='check'?j:0))%2?red:cream);
  } else if(id==='truck'){
    group.position.set(-5,0,7.8);
    b(0,.7,0,1.85,1.1,1.04,red);b(1.25,.62,0,.7,.96,1,cream);
    b(1.25,.89,.52,.56,.35,.07,green);b(0,.68,.53,1.86,.24,.07,gold);
    for(const x of [-.58,1.15])b(x,.25,.55,.48,.48,.18,ink);
  } else if(slot==='entrance'||slot==='project'){
    const stage=slot==='project'?s.club.stage:3;
    if(slot==='project'){b(0,.45,0,2,.85,1,green);b(0,.9,0,2.3,.12,1.2,cream);}
    if(stage>=2){
      for(const x of [-1,1])b(x,1,0,.12,2,.12,oak);
      for(let i=-3;i<=3;i++)b(i*.36,2.17,0,.36,.22,1.35,i%2?cream:id==='arch'?green:red).rotation.x=.24;
    }
    if(stage>=3)for(let i=-2;i<=2;i++)b(i*.4,1.76,.6,.25,.25,.07,i%2?green:gold).rotation.z=.78;
    if(s.club.plaques)b(0,1.12,.57,.48,.48,.1,gold).rotation.z=.78;
  } else {
    const color={recipe:cream,menu:green,mural:'#ca6046',tile:'#479596',jukebox:red,books:oak,clock:ink,brass:gold,paint:green,lights:red}[id];
    b(0,1.83,0,2.6,1.52,.21,oak);b(0,1.83,.13,2.37,1.34,.1,color);
    if(id==='clock'){
      b(0,1.83,.22,1.08,1.08,.12,cream);
      b(0,2,.3,.07,.42,.04,ink);b(.2,1.83,.3,.48,.07,.04,ink);
    } else if(id==='books'||id==='tile'||id==='mural'){
      for(let i=-3;i<=3;i++)for(let j=0;j<2;j++)b(i*.31,1.55+j*.58,.22,.27,.48,.1,[green,red,cream,gold][(i+j+3)%4]);
    } else {
      for(let i=-1;i<2;i++)b(0,1.83+i*.26,.22,1.48-.28*i,.11,.06,color===cream?red:cream);
      if(id==='lights'||id==='jukebox')for(let i=-3;i<=3;i++)for(const y of [1.24,2.42])b(i*.33,y,.24,.14,.14,.13,gold);
    }
  }
  return group;
}
// One mesh per finish. Repaint only when a preview or equipped style changes.
function finishPlane(view,slot,id,shop){
  const floor=slot==='floor',night=id.endsWith('B');
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=floor?1280:256;
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const colors={
    bakery:night?['#eabcb2','#f6d0c1','#96535e']:['#e8be89','#f5d5a3','#ad6941'],
    diner:night?['#b7dcd0','#cee6dc','#317776']:['#e9c7b9','#ffe0ca','#ae4040'],
    depot:night?['#a9b4b9','#c1c9c7','#e5a13c']:['#91aebc','#a8bec7','#425d72']
  }[shop];
  if(floor){
    ctx.fillStyle=colors[2];ctx.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=64)for(let x=0;x<w;x+=64){
      const edge=x===0||y===0||x===w-64||y===h-64;
      ctx.fillStyle=colors[edge&&((x+y)%128===0)?2:((x+y)%128===0?0:1)];
      ctx.fillRect(x+1,y+1,63,63);
      if(shop==='bakery'||night){
        ctx.save();ctx.translate(x+32,y+32);ctx.rotate(Math.PI/4);
        ctx.fillStyle=colors[edge?1:0];ctx.fillRect(-8,-8,16,16);ctx.restore();
      }
    }
  }else{
    const sky=ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,night?'#363868':'#87cedb');sky.addColorStop(1,night?'#ee9a95':'#ffe0a4');
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#fff1ba';ctx.beginPath();ctx.arc(750,72,39,0,7);ctx.fill();
    for(let i=0;i<25;i++){
      const x=i*43,y=108+Math.sin(i*17)*49;
      ctx.fillStyle=night?'#3d4266':shop==='bakery'?'#488777':'#598397';
      if(shop==='bakery'){
        ctx.fillRect(x,y,10,150);ctx.beginPath();ctx.arc(x,y,47,0,7);ctx.fill();
        ctx.fillStyle='#ffbc73';ctx.fillRect(x-9,y-13,10,10);
      }else{
        ctx.fillRect(x,y,41,200);
        ctx.fillStyle='#ffdb86';
        for(let j=0;j<4;j++)ctx.fillRect(x+7,y+10+j*23,shop==='depot'?29:12,10);
      }
    }
    ctx.fillStyle=colors[2];ctx.fillRect(0,220,w,36);
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const face=new THREE.Mesh(new THREE.PlaneGeometry(floor?14:15,floor?18.6:3.75),new THREE.MeshBasicMaterial({map}));
  if(floor){face.rotation.x=-Math.PI/2;face.position.set(0,.008,0);}
  else face.position.set(0,2.12,-9.75);
  view.world.add(face);
  return face;
}
function releaseFinish(mesh){
  mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.dispose();
}
function updateStyle(view,s) {
  const c=s.club;
  view.furniture??=new Map();
  for(const slot of ['floor','background']){
    const prior=view.furniture.get(slot),id=c.look[slot];
    if(prior?.id===id)continue;
    if(prior){view.world.remove(prior.model);releaseFinish(prior.model);view.furniture.delete(slot);}
    if(id)view.furniture.set(slot,{id,model:finishPlane(view,slot,id,s.shopId)});
  }
  if(c.vip&&!view.guest){
    const actor=view.guest=view.place('shopper_chef',-1.8,5.65);
    if(s.shopId==='diner'){
      block(actor,0,1.32,0,.84,.07,.72,'#322644');
      block(actor,0,1.55,0,.53,.44,.54,'#322644');
      block(actor,0,1.4,0,.55,.12,.56,'#f6c450');
    }else{
      for(const x of [-.34,.34])block(actor,x,1.13,0,.35,.35,.46,'#e4485b').rotation.z=.6;
      block(actor,0,1,.38,.15,.15,.15,'#e4485b');
    }
  }
  if(view.guest)view.guest.visible=!!c.vip;
  for(const slot of ['counter','window','entrance','wall','sign','project','spill']){
    const id=slot==='spill'?(c.spill?'spill':null):slot==='project'?(c.stage?'stand'+c.stage+Boolean(c.plaques):null):c.look[slot];
    const prior=view.furniture.get(slot);
    if(prior?.id===id)continue;
    if(prior)view.world.remove(prior.model);
    if(id)view.furniture.set(slot,{id,model:installStyle(view.world,id,slot,s)});
    else view.furniture.delete(slot);
  }
}

export async function loadModel(entry) {
  const response = await fetch(asset(entry.file));
  if (!response.ok) throw new Error('Could not load ' + entry.file);
  const { json, accessor } = readGLB(await response.arrayBuffer());
  const nodes = json.nodes.map(node => {
    const group = new THREE.Group();
    group.name = node.name ?? '';
    if (node.translation) group.position.fromArray(node.translation);
    if (node.rotation) group.quaternion.fromArray(node.rotation);
    if (node.scale) group.scale.fromArray(node.scale);
    if (node.matrix) group.applyMatrix4(new THREE.Matrix4().fromArray(node.matrix));
    if (node.mesh !== undefined) {
      for (const primitive of json.meshes[node.mesh].primitives) {
        const geometry = new THREE.BufferGeometry();
        for (const [source, target] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['COLOR_0', 'color']]) {
          const attribute = accessor(primitive.attributes[source]);
          geometry.setAttribute(target, new THREE.BufferAttribute(attribute.data, attribute.size, attribute.normalized));
        }
        if (primitive.indices !== undefined) geometry.setIndex(new THREE.BufferAttribute(accessor(primitive.indices).data, 1));
        group.add(new THREE.Mesh(geometry, vertexPaint));
      }
    }
    return group;
  });
  for (const [index, node] of json.nodes.entries()) {
    for (const child of node.children ?? []) nodes[index].add(nodes[child]);
  }
  const root = new THREE.Group();
  root.add(...json.scenes[json.scene ?? 0].nodes.map(index => nodes[index]));
  return root;
}

export function light(scene) {
  scene.add(new THREE.HemisphereLight('#fff7e7', '#bd947b', 1.45));
  const sun = new THREE.DirectionalLight('#fff2d9', 1.65);
  sun.position.set(-4, 10, 5);
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#d7e9ff', .60);
  fill.position.set(6, 4, -4);
  scene.add(fill);
}

function instances(group, source, limit) {
  source.updateMatrixWorld(true);
  const layers = [];
  source.traverse(node => {
    if (!node.isMesh) return;
    const batch = new THREE.InstancedMesh(node.geometry, node.material, limit);
    batch.count = 0;
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(batch);
    layers.push({ batch, transform: node.matrixWorld.clone() });
  });
  const placement = new THREE.Object3D();
  const matrix = new THREE.Matrix4();
  return {
    set(placements) {
      for (const { batch, transform } of layers) {
        batch.count = Math.min(placements.length, limit);
        for (let index = 0; index < batch.count; index += 1) {
          const [x, y, z, yaw = 0, tilt = 0, size = 1] = placements[index];
          placement.position.set(x, y, z);
          placement.rotation.set(0, yaw, tilt);
          placement.scale.setScalar(size);
          placement.updateMatrix();
          batch.setMatrixAt(index, matrix.multiplyMatrices(placement.matrix, transform));
        }
        batch.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

function rig(model, scale = 1) {
  model.scale.setScalar(scale);
  return {
    model,
    leftArm: model.getObjectByName('arm_l'),
    rightArm: model.getObjectByName('arm_r'),
    leftLeg: model.getObjectByName('leg_l'),
    rightLeg: model.getObjectByName('leg_r'),
    hand: model.getObjectByName('hand'),
  };
}

export function pose(toy, walking, carrying, now, offset = 0) {
  const stride = walking ? Math.sin(now * 13 + offset) : 0;
  toy.leftLeg.rotation.x = stride * .56;
  toy.rightLeg.rotation.x = -stride * .56;
  toy.leftArm.rotation.x = carrying ? -1.36 : -stride * .40;
  toy.rightArm.rotation.x = carrying ? -1.36 : stride * .40;
}

function shopUsesLift(shop,item) {
  return shop.dispatch && (item==='pallet_load' || item==='wrapped_pallet');
}

export class BakeryView {
  constructor(canvas, manifest, models, { pixelRatio, manager = 'char_manager', shop = bakery } = {}) {
    this.canvas = canvas;
    this.shop=shop;
    this.models = models;
    this.manifest = manifest;
    this.webgl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.webgl.setPixelRatio(pixelRatio ?? Math.min(1.6, window.devicePixelRatio || 1));
    this.webgl.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#e6ebd3');
    this.camera = new THREE.OrthographicCamera();
    this.world = new THREE.Group();
    this.scene.add(this.world);
    light(this.scene);
    this.scene.fog = new THREE.Fog('#e6ebd3', 55, 90);

    this.stationModels = new Map();
    this.shoppers = new Map();
    this.helpers = new Map();
    this.planted = new Map();
    this.notes = instances(this.world, this.copy('cash_note'), 40);
    const itemNames=new Set(shop.stations.flatMap(station=>[
      station.supply,station.sells,...(station.dispatch ? ['wrapped_pallet'] : []),
      ...(recipes[station.recipe] ?? []).flatMap(recipe=>[recipe.output,...recipe.needs]),
    ]).filter(Boolean));
    this.items=Object.fromEntries([...itemNames].map(name=>[
      name,instances(this.world,this.copy('item_'+name),120),
    ]));
    if (shop.id==='bakery') {
      const stand=this.toaster=new THREE.Group();
      this.world.add(stand);
      stand.position.set(toastStand.x,0,toastStand.z);
      block(stand,0,.4,0,1.66,.8,.91,'#ae6038');
      block(stand,0,.84,0,1.78,.12,.98,'#ffda8a');
      block(stand,.41,1.11,0,.72,.45,.66,'#468d86');
      for (const z of [-.14,.14]) block(stand,.41,1.34,z,.5,.04,.09,'#523420');
      this.toastLight=block(stand,.4,1.13,.34,.18,.12,.04,'#fff2d2');
      for (let i=0;i<5;i++) block(stand,-.76+.16*i,.95,.02,.16,.12,.76,i%2 ? '#ce5549' : '#fff0cb');
      const slice=new THREE.Group();
      block(slice,0,0,0,.32,.085,.31,'#a64f27');
      block(slice,0,.05,0,.26,.025,.25,'#ffc05e');
      block(slice,0,.073,0,.12,.025,.09,'#fff0a0');
      this.items.toast=instances(this.world,slice,40);
    }
    this.effects=[];
    this.spriteEffects=[];
    this.effectTextures=new Map();
    this.circles = new Map();
    this.shadowGeometry = new THREE.CircleGeometry(.46, 16);
    this.shadowGeometry.rotateX(-Math.PI / 2);
    this.shadowMaterial = new THREE.MeshBasicMaterial({ color: '#734e34', opacity: .16, transparent: true, depthWrite: false });
    if (shop.id==='bakery') this.room();
    else this.expansionRoom();
    const contact = new THREE.Mesh(this.shadowGeometry, this.shadowMaterial);
    this.stationShadows = instances(this.world, contact, shop.stations.length + 2);

    this.manager = rig(this.copy(manager), 1.18);
    this.owner = rig(this.copy({bakery:'char_mabel',diner:'owner_pete',depot:'driver_corgi'}[shop.id]), 1.13);
    this.owner.model.position.set(shop.register.x+1,0,shop.register.z-.25);
    this.owner.model.rotation.y = 1.04;
    this.world.add(this.manager.model, this.owner.model);
    this.playerRing=new THREE.Group();
    this.world.add(this.playerRing);
    for (const [inner,outer,colour] of [[.55,.68,'#114c49'],[.45,.55,'#fff1af']]) {
      const band=new THREE.Mesh(new THREE.RingGeometry(inner,outer,48,1,-Math.PI/2+.18,Math.PI*2-.36),
        new THREE.MeshBasicMaterial({color:colour}));
      band.rotation.x=-Math.PI/2;
      this.playerRing.add(band);
    }
    this.apron=new THREE.Group();
    this.manager.model.add(this.apron);
    block(this.apron,0,.48,.19,.45,.39,.14,'#c03455');
    block(this.apron,0,.43,.27,.26,.13,.03,'#ffdf9b');
    this.wearables=new Map();
    this.makeCounter();
    this.badge=this.models.star_badge && this.place('star_badge',0,0);
    if (this.badge) this.badge.visible=false;
    this.pad = this.copy('pad');
    this.world.add(this.pad);
    this.payRing = new THREE.Mesh(new THREE.RingGeometry(.70, .80, 36), new THREE.MeshBasicMaterial({
      color: '#287961', side: THREE.DoubleSide,
    }));
    this.payRing.rotation.x = -Math.PI / 2;
    this.pad.add(this.payRing);
    this.nextWidth = 16.9;
    this.cameraWidth = 16.9;
  }

  copy(id) {
    const alias=id.replace('item_sorted_','item_box_');
    const finish = this.shop.id === 'depot' && this.models['depot_finish_'+alias];
    if (finish) return finish.clone();
    if (this.models[alias]) return this.models[alias].clone();
    if (id.startsWith('shopper_')) return this.models.shopper_jogger.clone();
    if (id.startsWith('driver_') || id.startsWith('owner_')) return this.models.char_mabel.clone();
    const mesh=new THREE.Group();
    if (id.startsWith('item_')) block(mesh,0,.07,0,.29,.14,.25,'#d68a46');
    else {
      block(mesh,0,.31,0,1.0,.62,.86,'#7996a2');
      block(mesh,0,.65,0,1.1,.10,.96,'#eccca5');
    }
    return mesh;
  }

  place(id, x, z, yaw = 0) {
    const model = this.copy(id);
    model.position.set(x, 0, z);
    model.rotation.y = yaw;
    this.world.add(model);
    return model;
  }

  makeCounter() {
    const {x,z,host,trim}=counters[this.shop.id];
    const counter=this.counter=new THREE.Group();
    counter.position.set(x,0,z);
    this.world.add(counter);
    const face='#fff0bd';
    if (this.shop.id!=='bakery') {
      block(counter,0,.43,0,1.55,.83,.82,trim);
      block(counter,0,.88,0,1.7,.13,.95,'#fec379');
    }
    for (const side of [-1,1]) block(counter,side*.76,1.31,-.31,.07,1.63,.07,'#794634');
    for (let i=-2;i<=2;i++) block(counter,i*.34,2.05,0,.34,.16,.95,i%2 ? face : trim).rotation.x=.16;
    this.pump=new THREE.Group();
    counter.add(this.pump);
    block(this.pump,-.62,1.19,.14,.29,.58,.29,'#28675d');
    block(this.pump,-.49,1.52,.14,.48,.09,.14,face);
    this.syrup=block(this.pump,-.27,1.37,.14,.07,.25,.07,'#ffbb32');
    this.ticket=block(counter,.47,1.36,.09,.45,.55,.06,face);
    block(counter,.47,1.62,.14,.22,.08,.1,trim);
    this.ticketLight=block(counter,.47,1.35,.14,.28,.15,.04,'#efac3e');
    this.vendor=rig(this.copy(host),1.04);
    this.vendor.model.position.set(-.14,0,-.52);
    this.vendor.model.rotation.y=.48;
    counter.add(this.vendor.model);
    this.seals=[-1,0,1].map(i=>block(counter,i*.31,.56,.51,.19,.21,.08,'#ffc34c'));
  }

  drawCounter(state,stacks,now) {
    const {x,z}=counters[state.shopId];
    const menu=specials[state.shopId];
    const flavours=menuFor(state);
    this.pump.visible=flavours.length>0;
    this.counter.visible=!!state.kitchen.job || flavours.length>0 || state.paid>=menu[0].pad && state.firstShift!=='active';
    if (!this.counter.visible) return;
    const bins=state.service.bins;
    let count=0,complete=false;
    for (const r of menu) {
      if (!bins[r.id]) continue;
      complete ||= Object.entries(r.needs).every(([item,n])=>bins[r.id][item]===n);
      for (const [item,n] of Object.entries(bins[r.id])) {
        if (n) stacks[item].push([x-.51+(count%3)*.32,1.07+.19*Math.floor(count/3),z+.24,0,0,.78]);
        if (n) count++;
      }
    }
    const job=state.finish;
    const recipe=job && flavours.find(r=>r.id===job.id);
    this.syrup.visible=Boolean(recipe && job.left && !job.returning);
    if (recipe) {
      const colour={Coffee:'#734528','Raspberry jam':'#cc3254','Sea salt':'#fef5da',Vanilla:'#fff1ae',Chocolate:'#723822',Strawberry:'#ff5261',Banana:'#ffbf22'}[recipe.flavour];
      this.syrup.material=paint(colour);
      this.syrup.scale.y=this.reduced ? .25 : .26+.11*Math.sin(now*9);
      stacks[recipe.base].push([x-.25,1.07,z+.15,0,0,.78]);
      complete ||= !job.left;
    }
    this.ticketLight.material=paint(complete ? '#49ad6a' : count ? '#efac3e' : '#9c7362');
    this.seals.forEach((mesh,i)=>mesh.visible=i<state.service.claimed.length);
    pose(this.vendor,false,complete,now);
  }

  placeStations() {
    for (const station of this.shop.stations) {
      const model = this.place(station.model, station.x, station.z);
      const finish = stationFinishes[station.model];
      if (finish) model.add(this.copy(finish));
      if ((this.shop.id==='bakery'&&station.sells)||station.dispatch||station.sells==='meal'||['oven','sort','wrap','popper','grill'].includes(station.recipe)) {
        model.userData.trim=fittings(model,station);
      }
      this.stationModels.set(station.id, model);
    }
  }

  room() {
    block(this.world, 0, -1.01, 0, 120, .20, 120, '#e6ebd3');
    this.place('bakery_finish_room', 0, 0);
    this.place('bakery_door', .2, 9.35);
    this.place('register', bakery.register.x, bakery.register.z, .27);
    this.place('bin', bakery.bin.x, bakery.bin.z);
    this.sign = new THREE.Group();
    this.sign.position.set(.2, 1.48, -9.13);
    const sign = document.createElement('canvas');
    sign.width = 640; sign.height = 160;
    const context = sign.getContext('2d');
    context.fillStyle = '#664a35';
    context.fillRect(0,0,640,160);
    context.strokeStyle = '#e1ae66';
    context.lineWidth = 9;
    context.strokeRect(8,8,624,144);
    context.font = 'bold 65px Georgia';
    context.fillStyle = '#fff3d6';
    context.textAlign = 'center';
    context.fillText('Mabel’s Bakery',320,106);
    const texture = new THREE.CanvasTexture(sign);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.sign.add(new THREE.Mesh(new THREE.PlaneGeometry(2.0,.43), new THREE.MeshBasicMaterial({map:texture})));
    this.world.add(this.sign);

    for (const spec of bakery.decor) this.planted.set(spec.id,this.place(spec.id,spec.x,spec.z));

    this.displayTreats = ['display_muffin','display_scone','display_cupcake','display_cookie'].map((id,index)=>
      this.place(id,-1.3+index*.40,8.76).translateY(.54));
    this.placeStations();
  }

  dispose() {
    for (const fx of this.spriteEffects) fx.sprite.material.dispose();
    for (const texture of this.effectTextures.values()) texture.dispose();
    for(const slot of ['floor','background']){
      const entry=this.furniture?.get(slot);
      if(entry)releaseFinish(entry.model);
    }
    this.webgl.dispose();
    this.shadowGeometry.dispose();
    this.shadowMaterial.dispose();
    for (const band of this.playerRing.children) {
      band.geometry.dispose();
      band.material.dispose();
    }
    this.payRing.geometry.dispose();
    this.payRing.material.dispose();
    if (this.sign) {
      const face=this.sign.children[0];
      face.geometry.dispose();
      face.material.map.dispose();
      face.material.dispose();
    }
    if (this.signFace) {
      this.signFace.geometry.dispose();
      this.signFace.material.map.dispose();
      this.signFace.material.dispose();
    }
    this.world.traverse(object=>{ if (object.isInstancedMesh) object.dispose(); });
  }

  expansionRoom() {
    const shop=this.shop;
    const diner=shop.id==='diner';
    const backdrop=diner ? '#f0d9cd' : '#dce8ed';
    this.scene.background.set(backdrop);
    this.scene.fog.color.set(backdrop);
    block(this.world,0,-1.01,0,120,.20,120,backdrop);
    this.place(shop.id+'_finish_room',0,0);
    if (diner) this.place('diner_door',.25,9.35);
    this.placeStations();
    for (const spec of shop.decor) this.planted.set(spec,this.place(spec.id,spec.x,spec.z));
    this.place('register',shop.register.x,shop.register.z,.27);
    this.place('bin',shop.bin.x,shop.bin.z);
    this.displayTreats=[];
    if (diner && this.models.sign_petes) {
      const marquee=shop.decor.find(spec=>spec.id==='sign_petes');
      const sign=document.createElement('canvas');
      sign.width=512; sign.height=108;
      const ink=sign.getContext('2d');
      ink.fillStyle='#ffe4a0';
      ink.textAlign='center';
      ink.font='bold 82px Georgia';
      ink.fillText('Pete’s',256,78);
      const texture=new THREE.CanvasTexture(sign);
      texture.colorSpace=THREE.SRGBColorSpace;
      this.signFace=new THREE.Mesh(new THREE.PlaneGeometry(1.72,.36),new THREE.MeshBasicMaterial({map:texture,transparent:true}));
      this.signFace.position.set(0,1.40,.309);
      this.planted.get(marquee).add(this.signFace);
    }
    this.vehicleNames=['pickup','van','tuktuk','buggy','hauler','monster'];
    if (!diner && this.models.depot_truck_pickup) {
      this.trucks=shop.stations.filter(station=>station.dispatch).map(station=>({
        station,
        models:this.vehicleNames.map(name=>{
          const model=this.place('depot_truck_'+name,station.x,station.z+1.46,Math.PI/2);
          const cargo=this.copy('item_wrapped_pallet');
          cargo.position.set(.62,.58,0);
          cargo.visible=false;
          model.add(cargo);
          return {model,cargo};
        }),
      }));
    }
    this.lamps=shop.stations.filter(station=>station.dispatch || station.model==='drive_thru').map(station=>{
      const marker=new THREE.Group();
      const x=station.id==='dock' ? 1.37 : station.dispatch ? .38 : 1.05;
      const y=station.id==='dock' ? 1.24 : station.dispatch ? 1.47 : 1.18;
      const z=station.id==='dock' ? -.292 : .51;
      marker.position.set(x,y,z);
      block(marker,0,0,0,.19,.15,.075,'#e6b861');
      // A bright stripe also identifies the active cue without its color.
      block(marker,0,0,.044,.124,.034,.016,'#fff0c7');
      this.stationModels.get(station.id).add(marker);
      return {id:station.id,marker};
    });
    this.lift=this.models.forklift && !diner ? this.place('forklift',0,0) : null;
  }

  drawTrucks(state,events,now) {
    for (const truck of this.trucks ?? []) {
      const station=state.stations[truck.station.id];
      const dispatched=events.find(event=>event.kind==='truck_dispatch' && event.station===station.id);
      if (dispatched) {
        truck.departedAt=now;
        truck.departing=truck.index;
        this.sprite('truck_dust',station.x-.45,.2,station.z+1.0,now,.75,1.10,.85);
        this.sprite('truck_dust',station.x+.68,.2,station.z+1.0,now,.90,.91,1.20);
      }
      const phase=truck.departedAt===undefined || this.reduced ? Infinity : now-truck.departedAt;
      const variety=state.paid>=19 ? 6 : state.paid>=15 ? 4 : 2;
      truck.index=phase<1.25 && truck.departing!==undefined ? truck.departing : (state.dispatches+Number(station.id==='dock2'))%variety;
      for (const [index,{model,cargo}] of truck.models.entries()) {
        model.visible=index===truck.index && activeStation(state,station);
        cargo.visible=model.visible && phase<1.25;
        const slide=phase<1.25 ? phase*3.3 : phase<2.6 ? (2.6-phase)*3.05 : 0;
        model.position.set(station.x,.06,station.z+1.30+slide);
      }
    }
  }

  sprite(name,x,y,z,now,duration,size,drift) {
    const file='webp/fx/'+name+'.webp';
    if (this.reduced || !this.manifest.webp[file]) return;
    if (!this.effectTextures.has(name)) {
      const texture=new THREE.TextureLoader().load(asset(file));
      texture.colorSpace=THREE.SRGBColorSpace;
      this.effectTextures.set(name,texture);
    }
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
      map:this.effectTextures.get(name),transparent:true,depthWrite:false,
    }));
    this.world.add(sprite);
    this.spriteEffects.push({sprite,x,y,z,started:now,duration,size,drift});
  }

  updateSprites(now) {
    this.spriteEffects=this.spriteEffects.filter(fx=>{
      const t=(now-fx.started)/fx.duration;
      if (this.reduced || t>=1) {
        fx.sprite.removeFromParent();
        fx.sprite.material.dispose();
        return false;
      }
      fx.sprite.position.set(fx.x+t*fx.drift,fx.y+Math.sin(Math.PI*t)*.7,fx.z+t*.85);
      fx.sprite.scale.setScalar(fx.size*(.54+t*.75));
      fx.sprite.material.opacity=Math.min(1,(1-t)*2);
      return true;
    });
  }

  dress(state) {
    for (const slot of ['hat','back','hand']) {
      const id=state.outfit?.[slot];
      const existing=this.wearables.get(slot);
      if (existing?.id===id) continue;
      existing?.model.removeFromParent();
      this.wearables.delete(slot);
      if (!this.models[id]) continue;
      const model=this.copy(id);
      model.scale.setScalar(slot==='hat' ? .76 : .86);
      if (slot==='hand') model.position.y=-.15;
      if (slot==='hat') model.position.y=-.045;
      this.manager.model.getObjectByName(slot).add(model);
      this.wearables.set(slot,{id,model});
    }
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return false;
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      this.webgl.setSize(width, height, false);
    }
    const ratio = width / height;
    const halfX = Math.max(this.cameraWidth / 2, 7.4 * ratio);
    const halfY = halfX / ratio;
    this.camera.left = -halfX;
    this.camera.right = halfX;
    this.camera.top = halfY;
    this.camera.bottom = -halfY;
    this.camera.near = .1;
    this.camera.far = 100;
    this.camera.position.set(8.05, 24, 20.4);
    this.camera.lookAt(0, 0, -.1);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    return true;
  }

  worldDirection(x, y) {
    const yaw = Math.atan2(this.camera.position.x, this.camera.position.z);
    return { x: x*Math.cos(yaw) + y*Math.sin(yaw), z: y*Math.cos(yaw) - x*Math.sin(yaw) };
  }

  screen(world, y = 0) {
    const pos = dot.set(world.x, y, world.z).project(this.camera);
    return { x: (pos.x*.5+.5)*this.width, y: (.5-pos.y*.5)*this.height };
  }

  shadow(id, model) {
    if (!this.circles.has(id)) {
      const circle = new THREE.Mesh(this.shadowGeometry, this.shadowMaterial);
      this.world.add(circle);
      this.circles.set(id, circle);
    }
    this.circles.get(id).position.set(model.position.x, .02, model.position.z);
    this.circles.get(id).visible=model.visible;
  }

  drawActor(id, toy, actor, now) {
    toy.model.position.set(actor.x, actor.moving ? Math.abs(Math.sin(now*13))*.035 : 0, actor.z);
    const angle=Math.atan2(Math.sin(actor.heading-toy.model.rotation.y),Math.cos(actor.heading-toy.model.rotation.y));
    const smoothing=this.reduced ? 1 : 1-Math.exp(-this.visualDelta*26);
    toy.model.rotation.y+=angle*smoothing;
    toy.sway=(toy.sway ?? 0)+(actor.moving ? angle*.22 : -(toy.sway ?? 0))*smoothing;
    toy.sway*=Math.exp(-this.visualDelta*10);
    pose(toy, actor.moving, actor.count > 0, now, typeof id === 'number' ? id : 0);
    this.shadow(id, toy.model);
  }

  arc(event, now) {
    if (!event.station || !event.item || this.reduced) return;
    const machine = this.stationModels.get(event.station);
    if (!machine || !this.items[event.item] || shopUsesLift(this.shop,event.item)) return;
    const anchorName = event.kind === 'pickup' ? 'out_slot' : 'in_slot';
    const start = (machine.getObjectByName(anchorName) ?? machine).getWorldPosition(new THREE.Vector3());
    const hand = this.manager.hand.getWorldPosition(new THREE.Vector3());
    hand.y += Math.min(event.count, 15)*.085;
    this.effects.push({
      start: event.kind === 'pickup' ? start : hand,
      end: event.kind === 'pickup' ? hand : start,
      item: event.item, since: now, duration:event.kind==='pickup' ? .19 : .23,
    });
  }

  update(state, now, events) {
    this.visualDelta=Math.min(.05,Math.max(.001,now-(this.lastVisual ?? now-.016)));
    this.lastVisual=now;
    this.nextWidth = state.player.count >= 15 && !this.reduced ? 18.1 : 16.9;
    this.cameraWidth += (this.nextWidth - this.cameraWidth) * .09;
    if (!this.resize()) return;
    updateStyle(this,state);
    const stacks = Object.fromEntries(Object.keys(this.items).map(item=>[item,[]]));
    const stack = (toy, actor, count = actor.count, scale = 1) => {
      if (!count || !this.items[actor.item]) return;
      const hand = toy.hand.getWorldPosition(new THREE.Vector3());
      const gap = this.manifest.models['item_'+actor.item.replace('sorted_','box_')]?.stackH ?? .14;
      for (let i = 0; i < count; i += 1) {
        const swing=this.reduced ? 0 : Math.min(.19,i*.015)*(toy.sway ?? 0)*3 +
          (actor.moving ? Math.sin(now*7-i*.4)*Math.min(.047,i*.003) : 0);
        stacks[actor.item].push([hand.x+swing+(actor.offset ?? 0), hand.y+gap*scale*i, hand.z, actor.heading + swing, swing*.6, scale]);
      }
    };

    if (this.toaster) {
      this.toaster.visible=state.paid>=2;
      this.toastLight.material=paint(state.toaster.queue ? '#ff8536' : '#fff2d2');
      for (let i=0;i<state.toaster.stock;i++) stacks.toast.push([toastStand.x-.61+.38*(i%2),1.08,toastStand.z-.19+.38*Math.floor(i/2),0]);
    }
    this.drawCounter(state,stacks,now);
    updateAnnex(this,state,now);
    this.dress(state);
    this.drawTrucks(state,events,now);
    if (this.lift) this.lift.visible=false;
    const steeringLift=shopUsesLift(this.shop,state.player.item);
    if (this.lift && steeringLift) {
      this.lift.visible=true;
      this.lift.position.set(state.player.x,0,state.player.z);
      this.lift.rotation.y=state.player.heading-Math.PI/2;
    }
    this.drawActor('manager', this.manager, state.player, now);
    this.apron.visible=!!state.outfit?.apron;
    this.apron.children[0].material=paint(({whites:'#fff8eb',cafe_apron:'#176457'})[state.outfit?.apron]||'#c03455');
    this.playerRing.visible=this.showRing;
    this.playerRing.position.set(state.player.x,.045,state.player.z);
    this.playerRing.rotation.y=state.player.heading;
    const band=this.playerRing.children[1];
    if (band.userData.auto!==state.auto) {
      band.userData.auto=state.auto;
      const indices=this.playerRing.children[0].geometry.index.array;
      band.geometry.setIndex(new THREE.BufferAttribute(state.auto ? indices.filter((_,i)=>i%24<12) : indices,1));
    }
    this.shadow('mabel', this.owner.model);
    pose(this.owner, false, false, now);
    for (const worker of state.helpers) {
      const model = worker.model ?? (worker.role==='bake' ? 'helper_baker' : 'helper_stocker');
      if (!this.helpers.has(worker.id)) this.helpers.set(worker.id,rig(this.place(model,0,0),1.08));
      const toy=this.helpers.get(worker.id);
      toy.model.scale.setScalar(state.junior ? .88 : 1.08);
      toy.model.visible=true;
      this.drawActor(worker.id,toy,worker,now);
      stack(toy,worker,worker.count,.85);
    }
    for (const [id,toy] of this.helpers) if (!state.helpers.some(worker=>worker.id===id)) {
      toy.model.visible=false;
      if (this.circles.has(id)) this.circles.get(id).visible=false;
    }
    if (state.paid >= this.shop.cashierPad && !this.cashier) {
      this.cashier = rig(this.place('helper_cashier', this.shop.register.x, this.shop.register.z+1.0, Math.PI), 1.05);
      this.shadow('cashier', this.cashier.model);
    }
    if (this.cashier) this.cashier.model.visible=state.paid>=this.shop.cashierPad;
    if (this.lift?.visible && steeringLift) {
      const position=this.lift.getObjectByName('hand').getWorldPosition(new THREE.Vector3());
      const piles=Math.min(2,state.player.count);
      for (let i=0;i<piles;i+=1) stacks[state.player.item].push([position.x,position.y+i*.45,position.z,state.player.heading]);
    } else stack(this.manager,state.player);
    if (state.player.pouch) stack(this.manager,{...state.player,...state.player.pouch,offset:.46},state.player.pouch.count,.86);
    const activeIds = new Set(state.shoppers.map(person => person.id));
    for (const [id, toy] of this.shoppers) {
      if (activeIds.has(id)) continue;
      toy.model.removeFromParent();
      this.circles.get(id).removeFromParent();
      this.circles.delete(id);
      this.shoppers.delete(id);
    }
    for (const person of state.shoppers) {
      if (!this.shoppers.has(person.id)) {
        const shopper=rig(this.place(person.model,0,0),1.09);
        if (person.special==='driveThru') {
          block(shopper.model,0,.66,-.31,.49,.51,.25,'#289480');
          block(shopper.model,0,.73,-.45,.49,.08,.04,'#ffda86');
        } else if (person.special==='critic') {
          block(shopper.model,-.18,.75,.28,.19,.2,.06,'#ffbd38').rotation.z=.78;
        }
        if(person.guest==='family'){
          const child=this.copy('shopper_kid');
          child.scale.setScalar(.65);child.position.x=.52;shopper.model.add(child);
        }
        if(person.guest==='commuter')block(shopper.model,.32,.4,.11,.22,.35,.32,'#30556d');
        if(person.guest==='foodie')block(shopper.model,0,.68,.34,.34,.23,.13,'#433332');
        this.shoppers.set(person.id,shopper);
      }
      const toy = this.shoppers.get(person.id);
      this.drawActor(person.id, toy, person, now);
      if(person.photo>state.elapsed)toy.leftArm.rotation.x=-1.6;
      if(person.phase==='cafe'&&!person.moving)toy.leftLeg.rotation.x=toy.rightLeg.rotation.x=-1.35;
      stack(toy, person, person.count, .72);
      if (person.extra) stack(toy,{...person,...person.extra,offset:.32},1,.72);
    }
    if (this.shadowPad !== state.paid) {
      this.shadowPad = state.paid;
      const positions = [this.shop.register, this.shop.bin, ...this.shop.stations.filter(station => activeStation(state, station))];
      this.stationShadows.set(positions.map(station => {
        const width = this.manifest.models[station.model]?.cells?.[0] ?? 1.3;
        return [station.x, .012, station.z, 0, 0, width * 1.25];
      }));
    }
    for (const {id,marker} of this.lamps ?? []) marker.visible=state.stations[id].stock>0;
    for (const station of Object.values(state.stations)) {
      const shell = this.stationModels.get(station.id);
      shell.visible = activeStation(state, station);
      if (!shell.visible) continue;
      shell.userData.trim?.forEach((band,i)=>band.visible=i<station.level);
      const contents=station.sells || station.dispatch ?
        Array.from({length:station.stock},()=>station.sells ?? 'wrapped_pallet') : station.ready;
      const port=shell.getObjectByName('out_slot')?.getWorldPosition(new THREE.Vector3());
      if (station.recipe==='pallet' && !station.ready.length) {
        const input=Object.entries(station.inputs).flatMap(([item,count])=>Array(Math.min(count,3)).fill(item));
        for (const [index,item] of input.slice(0,3).entries()) {
          stacks[item].push([station.x-.36+.35*index,.30,station.z,0,0,1.41]);
        }
      }
      for (const [i,item] of contents.entries()) {
        if (!stacks[item]) continue;
        const x=station.dispatch ? station.x-.37+.37*(i%3) : station.model==='counter_diner' ? station.x-.83+.45*(i%4) : station.sells ? station.x-.58+.39*(i%4) : (port?.x ?? station.x);
        const y=station.dispatch ? .24 : station.model==='counter_diner' ? .93+.14*Math.floor(i/4) : station.sells ? .19+.34*Math.floor(i/4) : (port?.y ?? .5)+i*.09;
        const z=station.dispatch ? station.z+.05 : station.sells ? station.z+.13 : (port?.z ?? station.z);
        stacks[item].push([x,y,z,i*.13]);
      }
    }
    for (const spec of this.shop.decor) this.planted.get(this.shop.id==='bakery' ? spec.id : spec).visible=(!spec.pad || state.paid>=spec.pad) && (!spec.until || state.paid<spec.until);
    for (const treat of this.displayTreats) treat.visible=state.paid>=18;
    for (const event of events) {
      this.arc(event, now);
      if (event.kind==='pad_build' && event.pad===this.shop.pads.length) {
        this.celebratedAt=now;
        for (let i=0;i<18;i+=1) {
          this.sprite('confetti_'+(i%6+1),(i%6-2.5)*.64,1.7+(i%3)*.62,
            (Math.floor(i/6)-1)*.74,now,1.22+(i%5)*.15,.29,Math.sin(i)*1.08);
        }
      }
    }
    if (this.badge) {
      const age=now-(this.celebratedAt ?? -10);
      this.badge.visible=age<2.8 && !this.reduced;
      if (this.badge.visible) {
        this.badge.position.set(0,2.1+Math.min(1,age*.9),0);
        this.badge.scale.setScalar(Math.min(1.8,age*5));
        this.badge.rotation.y=Math.sin(age*3)*.27;
      }
    }
    this.updateSprites(now);
    this.effects = this.effects.filter(fx => now-fx.since < fx.duration);
    for (const fx of this.effects) {
      const t = (now-fx.since)/fx.duration;
      const pos = new THREE.Vector3().lerpVectors(fx.start, fx.end, t);
      stacks[fx.item].push([pos.x, pos.y+Math.sin(Math.PI*t)*.49, pos.z, t*Math.PI]);
    }
    for (const [item, locations] of Object.entries(stacks)) this.items[item].set(locations);
    const cash=state.tills.flatMap((value,lane)=>{
      const at=lane ? this.shop.cash2 : this.shop.cash;
      return Array.from({length:Math.min(20,Math.ceil(value/2))},(_,i)=>[
        at.x+.21*(i%4),.024+.027*Math.floor(i/4),at.z+.17*(i%3),i*.11,0,1.55,
      ]);
    });
    this.notes.set(cash);
    if (this.sign) this.sign.visible = state.paid >= 19;
    const pad = order(state.paid,state);
    this.pad.visible = Boolean(pad);
    if (pad) {
      this.pad.position.set(pad.x, 0, pad.z);
      const progress = Math.min(1, state.padSpend / pad.cost);
      const vertices = this.payRing.geometry.index.count;
      this.payRing.geometry.setDrawRange(0, Math.max(3, Math.floor(vertices*progress/6)*6));
      this.payRing.position.y = .14;
    }
    this.webgl.render(this.scene, this.camera);
  }
}

export { approach };

// Keep the extension and serving props in the venue scene. Reuse shared paint and geometry.
function buildAnnex(view) {
  const id=view.shop.id;
  const group=new THREE.Group(),base=new THREE.Group();
  view.world.add(group,base);
  const teal='#156863',oak='#925235',gold='#ffb942',cream='#fff2cf',red='#d84950',ink='#293d51';
  const b=(...args)=>block(group,...args);
  const mug=(parent,x,y,z)=>{
    const cup=new THREE.Group();
    cup.position.set(x,y,z);parent.add(cup);
    block(cup,0,.13,0,.25,.26,.25,cream);
    block(cup,.15,.15,0,.1,.12,.08,cream);
    block(cup,0,.27,0,.2,.02,.2,oak);
    return cup;
  };
  const cups=[],pair=[];
  if(id==='bakery'){
    group.position.set(3.4,0,8.2);
    b(0,.34,0,.2,.68,.2,oak);
    b(0,.71,0,1.52,.12,1.05,cream);
    b(0,1.49,-.4,.08,2.4,.08,oak);
    for(let i=-3;i<=3;i++)b(i*.32,2.68-.07*Math.abs(i),-.32,.34,.13,1.7,i%2?red:cream).rotation.z=-i*.08;
    for(const x of [-1,1]){
      b(x,.23,0,.56,.46,.56,teal);
      mug(group,x*.45,.8,.2);
      const guest=rig(view.copy(x<0?'shopper_gran':'shopper_jogger'));
      guest.model.position.set(x,.32,0);guest.model.rotation.y=-x*Math.PI/2;
      guest.leftLeg.rotation.x=guest.rightLeg.rotation.x=-1.45;
      guest.leftArm.rotation.x=guest.rightArm.rotation.x=-1;
      view.world.add(guest.model);pair.push(guest);
    }
    base.position.set(-5.6,0,1.52);
    block(base,0,.48,0,1.42,.96,.81,teal);
    block(base,0,.98,0,1.52,.12,.93,cream);
    block(base,0,1.35,-.25,1.18,.6,.27,ink);
    block(base,0,1.65,-.08,1.27,.28,.59,red);
    for(const x of [-.44,0,.44])cups.push(mug(base,x,1.04,.18));
  }else if(id==='diner'){
    group.position.set(6.35,0,2.52);
    b(0,.03,0,1.46,.05,2.22,teal);
    for(const z of [-.6,.6]){
      b(0,.29,z,.28,.56,.56,ink);b(.15,.29,z,.04,.26,.26,cream);
    }
    b(0,.55,0,.41,.23,1.43,red);
    b(0,.83,-.4,.46,.51,.52,red);b(0,1.12,-.47,.81,.09,.12,ink);
    b(0,1,.55,.71,.64,.68,gold);b(0,1.28,.55,.74,.09,.7,cream);
    base.position.set(5.98,0,4.35);
    block(base,0,1.92,0,1.5,.14,1.78,red);
    for(const z of [-.63,0,.63])block(base,0,1.87,z,1.58,.17,.22,cream);
    const courier=rig(view.copy('shopper_jogger'));
    block(courier.model,0,.65,-.34,.5,.55,.26,gold);
    courier.model.position.set(-.94,0,-.64);
    base.add(courier.model);pair.push(courier);
  }else{
    group.position.set(6.35,0,3.07);
    for(let i=-2;i<=2;i++)b(0,.06,i*.46,1.22,.1,.41,i%2?gold:ink);
    for(const x of [-.61,.61])b(x,.29,0,.1,.58,2.39,teal);
    base.position.set(6.17,0,5.14);
    block(base,0,1.56,0,.14,2.8,.11,ink);
    block(base,0,2.5,0,1.38,.98,.18,teal);
    for(const y of [2.2,2.5,2.8])block(base,0,y,.11,.96,.095,.04,cream);
  }
  const tray=new THREE.Group();
  view.counter.add(tray);tray.position.set(-.26,1.05,.25);
  block(tray,0,.02,0,.6,.055,.45,cream);
  const filling=block(tray,0,.13,0,.47,.18,.36,gold);
  const topping=block(tray,0,.24,0,.41,.06,.3,red);
  const garnish=block(tray,.15,.32,.07,.1,.14,.12,teal);
  const coffee=mug(tray,0,.06,0);
  const crest=new THREE.Group();
  view.world.add(crest);
  crest.position.set(3.6,2,-9);
  block(crest,0,0,0,1.45,1.45,.14,teal).rotation.z=.785;
  for(const angle of [0,.785])block(crest,0,0,.1,.85,.85,.12,gold).rotation.z=angle;
  block(crest,0,0,.2,.45,.45,.15,cream).rotation.z=.785;
  // A cosmetic staff nook at the rear wall, outside the walk targets.
  const nook=new THREE.Group(),statue=new THREE.Group();
  view.world.add(nook,statue);
  nook.position.set(5.45,0,-8.88);
  block(nook,0,.32,0,1.7,.64,.52,oak);
  block(nook,0,.73,0,1.8,.2,.65,cream);
  block(nook,0,1.28,-.28,1.73,1,.13,teal);
  for(const x of [-.48,.48]){
    mug(nook,x,.84,.14);
    block(nook,x,.22,.76,.52,.44,.45,red);
  }
  statue.position.set(-5.96,0,7.85);
  block(statue,0,.45,0,.88,.9,.88,ink);
  block(statue,0,.97,0,1,.14,1,gold);
  block(statue,0,1.23,0,.36,.52,.36,gold);
  block(statue,0,1.7,0,.82,.54,.74,gold);
  for(const x of [-.48,.48])block(statue,x,1.8,0,.2,.32,.16,gold);
  block(statue,0,2,0,.96,.13,.86,cream);
  return {base,group,cups,pair,tray,filling,topping,garnish,coffee,crest,nook,statue};
}
function updateAnnex(view,s,now) {
  const k=s.kitchen,id=s.shopId;
  const v=view.annex??=buildAnnex(view);
  v.group.visible=k.expanded;
  v.crest.visible=!!k.signature;
  v.nook.visible=!!k.nook;
  v.statue.visible=!!k.statue;
  if(v.statue.visible&&!view.reduced)v.statue.rotation.y=.16*Math.sin(now);
  v.base.visible=s.paid>=({bakery:16,diner:11,depot:12})[id];
  for(let i=0;i<v.cups.length;i++)v.cups[i].visible=i<k.cups;
  for(let i=0;i<v.pair.length;i++){
    const guest=v.pair[i];
    if(id==='bakery'){
      guest.model.visible=k.scene>0&&k.last==='tea';
      guest.model.position.x=(k.expanded?3.4:6.6)+(i?1:-1)*.87;
      guest.model.position.z=k.expanded?8.2:7.8;
      if(!view.reduced)guest.leftArm.rotation.x=-1+.25*Math.sin(now*3+i);
    }else guest.model.visible=k.job?.id==='duo'||(k.scene>0&&k.last==='duo');
  }
  const job=k.job;
  v.tray.visible=!!job;
  if(!job)return;
  v.coffee.visible=job.id==='latte'||job.id==='tea';
  v.filling.visible=v.topping.visible=!v.coffee.visible;
  v.topping.material=paint(({glaze:'#713b30',banana:'#e9bf4b',layer:'#c73b65',berry:'#ef7b99',market:'#438757',express:'#237e9f'})[job.id]||'#bd5031');
  v.garnish.visible=(k.book[job.id]||0)>=10;
  v.tray.position.y=1.05+(job.left&&!view.reduced?.04*Math.sin(now*7):0);
  view.ticketLight.material=paint(job.left?'#ffca43':'#49ad6a');
  view.syrup.visible=!!job.left && id!=='depot';
  view.syrup.material=v.topping.material;
}
