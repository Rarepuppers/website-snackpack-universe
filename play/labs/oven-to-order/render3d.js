import * as THREE from './vendor/three.module.min.js';
import { readGLB } from './glb.js';
import { approach, bakery } from './data/shops.js';
import { activeStation, order } from './engine.js';

import { asset } from './resources.js';
const vertexPaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .79 });
const tan = '#eccca5';
const brown = '#896347';
const green = '#729277';
const CREAM_TINT = '#fff0d5';
const dot = new THREE.Vector3();
const palette = new Map();
const cube = new THREE.BoxGeometry();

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

export class BakeryView {
  constructor(canvas, manifest, models, { pixelRatio, manager = 'char_manager' } = {}) {
    this.canvas = canvas;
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
    this.items = Object.fromEntries(Object.keys(manifest.models).filter(id => id.startsWith('item_') && !id.endsWith('_b')).map(id => id.slice(5)).map(name => [
      name, instances(this.world, this.copy('item_'+name), 120),
    ]));
    this.effects = [];
    this.circles = new Map();
    this.shadowGeometry = new THREE.CircleGeometry(.46, 16);
    this.shadowGeometry.rotateX(-Math.PI / 2);
    this.shadowMaterial = new THREE.MeshBasicMaterial({ color: '#734e34', opacity: .16, transparent: true, depthWrite: false });
    this.room();

    this.manager = rig(this.copy(manager), 1.18);
    this.owner = rig(this.copy('char_mabel'), 1.13);
    this.owner.model.position.set(-3.2, 0, 6.1);
    this.owner.model.rotation.y = 1.04;
    this.world.add(this.manager.model, this.owner.model);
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
    return this.models[id].clone();
  }

  place(id, x, z, yaw = 0) {
    const model = this.copy(id);
    model.position.set(x, 0, z);
    model.rotation.y = yaw;
    this.world.add(model);
    return model;
  }

  room() {
    block(this.world, 0, -.55, 0, 14.4, .85, 20.4, '#c49469');
    block(this.world, 0, -.91, 0, 15, .24, 20.9, '#a77558');
    block(this.world, 0, -1.10, 0, 120, .10, 120, '#e6ebd3');

    const tiles = { bakery_floor: [], bakery_floor_b: [] };
    for (let x = -7; x < 7; x += 1) {
      for (let z = -10; z < 10; z += 1) {
        const type = (x + z) % 2 === 0 ? 'bakery_floor' : 'bakery_floor_b';
        tiles[type].push([x+.5, 0, z+.5]);
      }
    }
    for (const [name, placements] of Object.entries(tiles)) instances(this.world, this.copy(name), placements.length).set(placements);
    const wall = Array.from({ length: 12 }, (_, index) => [index-5.5, 0, -9.8]);
    instances(this.world, this.copy('bakery_wall'), wall.length).set(wall);
    this.place('bakery_corner', 6.5, -9.8);
    this.place('bakery_window', -6.5, -9.8);
    for (const z of [-8.7, -7.7, -6.7, -5.7, -4.7]) this.place('bakery_window', -6.92, z, Math.PI / 2);
    this.place('bakery_door', .2, 9.35);
    this.place('register', bakery.register.x, bakery.register.z, .27);
    this.place('bin', bakery.bin.x, bakery.bin.z);
    block(this.world, -.25, .013, 7.53, 4.3, .025, 1.35, '#b2c096');
    block(this.world, -.25, .023, 7.53, 3.93, .025, 1.04, '#ced9a8');
    block(this.world, 2.6, .294, -8.72, 5.6, .58, .81, tan);
    block(this.world, 2.6, .65, -8.72, 5.8, .13, .91, brown);
    for (const x of [.3, 2.6, 4.9]) {
      block(this.world, x, .49, -8.26, 1.48, .59, .07, '#be9e72');
      block(this.world, x, .60, -8.20, .28, .045, .10, CREAM_TINT);
    }
    block(this.world, -5.13, .33, .36, 1.23, .66, 2.1, '#d7b08a');
    block(this.world, -5.13, .71, .36, 1.34, .14, 2.22, '#966a48');
    block(this.world, -5.13, .82, .68, .72, .08, .81, '#e8c995');
    block(this.world, -5.20, .98, -.36, .47, .44, .42, '#c68464');
    block(this.world, -5.62, .053, .7, 1.75, .07, 3.1, '#a6b5a3');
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

    for (const [x, z] of [[-5.9, 7.55], [5.75, 6.8], [6.1, -8.6], [-5.6, -8.7]]) {
      block(this.world, x, .28, z, .59, .56, .59, '#c08166');
      block(this.world, x, .56, z, .65, .12, .64, '#dc9a77');
      for (const [dx, dz, h, yaw] of [[0, 0, .78, -.16], [.17, .10, .58, .44], [-.15, -.11, .6, -.45]]) {
        const leaves = block(this.world, x+dx, .54+h*.45, z+dz, .31, h, .26, green);
        leaves.rotation.z = yaw;
      }
    }
    block(this.world,-4.50,-.17,-10.75,5.0,.24,2.75,'#c6ad90');
    for (const spec of bakery.decor) this.planted.set(spec.id,this.place(spec.id,spec.x,spec.z));

    this.displayTreats = ['display_muffin','display_scone','display_cupcake','display_cookie'].map((id,index)=>
      this.place(id,-1.3+index*.40,8.76).translateY(.54));
    for (const station of bakery.stations) {
      const model = this.place(station.model, station.x, station.z);
      this.stationModels.set(station.id, model);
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
    toy.model.rotation.y = actor.heading;
    pose(toy, actor.moving, actor.count > 0, now, typeof id === 'number' ? id : 0);
    this.shadow(id, toy.model);
  }

  arc(event, now) {
    if (!event.station || !event.item || this.reduced) return;
    const machine = this.stationModels.get(event.station);
    const anchorName = event.kind === 'pickup' ? 'out_slot' : 'in_slot';
    const start = (machine.getObjectByName(anchorName) ?? machine).getWorldPosition(new THREE.Vector3());
    const hand = this.manager.hand.getWorldPosition(new THREE.Vector3());
    hand.y += Math.min(event.count, 15)*.085;
    this.effects.push({
      start: event.kind === 'pickup' ? start : hand,
      end: event.kind === 'pickup' ? hand : start,
      item: event.item, since: now,
    });
  }

  update(state, now, events) {
    this.nextWidth = state.player.count >= 15 ? 18.1 : 16.9;
    this.cameraWidth += (this.nextWidth - this.cameraWidth) * .09;
    if (!this.resize()) return;
    const stacks = Object.fromEntries(Object.keys(this.items).map(item=>[item,[]]));
    const stack = (toy, actor, count = actor.count, scale = 1) => {
      if (!count || !actor.item) return;
      const hand = toy.hand.getWorldPosition(new THREE.Vector3());
      const gap = this.manifest.models['item_'+actor.item].stackH * scale;
      for (let i = 0; i < count; i += 1) {
        const swing = this.reduced ? 0 : Math.sin(now*5.2-i*.25) * Math.min(.12, i*.0045);
        stacks[actor.item].push([hand.x+swing, hand.y+gap*i, hand.z, actor.heading + swing, swing*.6, scale]);
      }
    };

    this.drawActor('manager', this.manager, state.player, now);
    this.shadow('mabel', this.owner.model);
    pose(this.owner, false, false, now);
    for (const worker of state.helpers) {
      const model = worker.role==='bake' ? 'helper_baker' : 'helper_stocker';
      if (!this.helpers.has(worker.id)) this.helpers.set(worker.id,rig(this.place(model,0,0),1.08));
      const toy=this.helpers.get(worker.id);
      toy.model.visible=true;
      this.drawActor(worker.id,toy,worker,now);
      stack(toy,worker,worker.count,.85);
    }
    for (const [id,toy] of this.helpers) if (!state.helpers.some(worker=>worker.id===id)) {
      toy.model.visible=false;
      if (this.circles.has(id)) this.circles.get(id).visible=false;
    }
    if (state.paid >= 3 && !this.cashier) {
      this.cashier = rig(this.place('helper_cashier', bakery.register.x, bakery.register.z+1.0, Math.PI), 1.05);
      this.shadow('cashier', this.cashier.model);
    }
    if (this.cashier) this.cashier.model.visible=state.paid>=3;
    stack(this.manager, state.player);
    const activeIds = new Set(state.shoppers.map(person => person.id));
    for (const [id, toy] of this.shoppers) {
      if (activeIds.has(id)) continue;
      toy.model.removeFromParent();
      this.circles.get(id).removeFromParent();
      this.circles.delete(id);
      this.shoppers.delete(id);
    }
    for (const person of state.shoppers) {
      if (!this.shoppers.has(person.id)) this.shoppers.set(person.id, rig(this.place(person.model, 0, 0), 1.09));
      const toy = this.shoppers.get(person.id);
      this.drawActor(person.id, toy, person, now);
      stack(toy, person, person.count, .72);
    }
    for (const station of Object.values(state.stations)) {
      const shell = this.stationModels.get(station.id);
      shell.visible = activeStation(state, station);
      if (!shell.visible) continue;
      const contents=station.sells ? Array.from({length:station.stock},()=>station.sells) : station.ready;
      const port=shell.getObjectByName('out_slot')?.getWorldPosition(new THREE.Vector3());
      for (const [i,item] of contents.entries()) {
        if (!stacks[item]) continue;
        const x=station.sells ? station.x-.58+.39*(i%4) : (port?.x ?? station.x);
        const y=station.sells ? .19+.34*Math.floor(i/4) : (port?.y ?? .5)+i*.09;
        const z=station.sells ? station.z+.13 : (port?.z ?? station.z);
        stacks[item].push([x,y,z,i*.13]);
      }
    }
    for (const spec of bakery.decor) this.planted.get(spec.id).visible=(!spec.pad || state.paid>=spec.pad) && (!spec.until || state.paid<spec.until);
    for (const treat of this.displayTreats) treat.visible=state.paid>=18;
    for (const event of events) this.arc(event, now);
    this.effects = this.effects.filter(fx => now-fx.since < .24);
    for (const fx of this.effects) {
      const t = (now-fx.since)/.24;
      const pos = new THREE.Vector3().lerpVectors(fx.start, fx.end, t);
      stacks[fx.item].push([pos.x, pos.y+Math.sin(Math.PI*t)*.49, pos.z, t*Math.PI]);
    }
    for (const [item, locations] of Object.entries(stacks)) this.items[item].set(locations);
    const cash=state.tills.flatMap((value,lane)=>{
      const at=lane ? bakery.cash2 : bakery.cash;
      return Array.from({length:Math.min(20,Math.ceil(value/2))},(_,i)=>[
        at.x+.21*(i%4),.024+.027*Math.floor(i/4),at.z+.17*(i%3),i*.11,0,1.55,
      ]);
    });
    this.notes.set(cash);
    this.sign.visible = state.paid >= 19;
    const pad = order(state.paid);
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
