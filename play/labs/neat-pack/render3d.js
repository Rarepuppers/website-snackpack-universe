import { tabletop } from './tabletop.js';
import { travelModel } from './travel-models.js';
import { cafeProps } from './cafe.js';
import { travel } from './travel.js';
import * as THREE from './vendor/three.module.min.js';
import { readGLB } from './glb.js';
import { recolourBento } from './theme-asset.js';

const assets = new URL('./assets/', import.meta.url);
const axisToScene = [0, 2, 1]; // X, Z, Y to Three's X, Y, Z
const lighting = { warm: '#fff1d5', fill: '#fff4de', bounce: '#d7b38d' };
const rooms = {
  1:{ key:'bakery_table', counter:'#e2bf8f' },
  2:{ key:'farmhouse_kitchen', counter:'#d8d5bd', worktop:[10.58,9.97] },
  3:{ key:'depot', counter:'#aa8d73', worktop:[10.58,10.27] },
};
const food = {
  sandwich: '#d1974e', rice: '#fff3dc', cheese: '#f7b73d', banana: '#f6c84f',
  juice: '#dd8b74', grapes: '#9970a3', apple: '#d36753', croissant: '#c78248',
  fried_egg: '#fff6dc', doughnut: '#ecb19e',
};
const ghostColors = { fit: '#447446', blocked: '#a34239', rule: '#87591e', origin: '#675347' };
const variantPilotBoards = {
  sandwich: ['club-01', 'club-06'],
  parcel_111: ['w3-05', 'w3-09'],
};

async function glbMesh(file) {
  const response = await fetch(new URL(file, assets));
  if (!response.ok) throw new Error(`${file} (${response.status})`);
  const { json, accessor } = readGLB(await response.arrayBuffer());
  const group = new THREE.Group();
  for (const node of json.nodes) {
    if (node.mesh === undefined) continue;
    for (const primitive of json.meshes[node.mesh].primitives) {
      const geometry = new THREE.BufferGeometry();
      for (const [key, field] of [['POSITION','position'], ['NORMAL','normal'], ['COLOR_0','color']]) {
        const attribute = accessor(primitive.attributes[key]);
        geometry.setAttribute(field, new THREE.BufferAttribute(attribute.data, attribute.size, attribute.normalized));
      }
      geometry.setIndex(new THREE.BufferAttribute(accessor(primitive.indices).data, 1));
      const pbr = json.materials[primitive.material]?.pbrMetallicRoughness;
      group.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: pbr?.roughnessFactor ?? .64,
      })));
    }
  }
  return group;
}

function turnMatrix({ axes, minimum }) {
  const matrix = new THREE.Matrix4();
  const e = matrix.elements;
  for (const destination of axisToScene) for (const source of axisToScene) e[source * 4 + destination] = 0;
  for (const [axis, [source, sign]] of axes.entries()) {
    e[axisToScene[source] * 4 + axisToScene[axis]] = sign;
    e[12 + axisToScene[axis]] = -minimum[axis];
  }
  return matrix;
}

function ghostMaterial(kind) {
  const bitmap = document.createElement('canvas');
  bitmap.width = bitmap.height = 48;
  const context = bitmap.getContext('2d');
  const ink = ghostColors[kind];
  if (kind === 'origin') {
    context.setLineDash([5, 4]);
  } else {
    context.fillStyle = { fit: '#d1e8b6', blocked: '#f3b2a5', rule: '#f8dea2' }[kind];
    context.fillRect(0, 0, 48, 48);
  }
  context.fillStyle = context.strokeStyle = ink;
  context.lineWidth = 2;
  context.strokeRect(1, 1, 46, 46);
  if (kind === 'fit') {
    for (const a of [10, 24, 38]) for (const b of [10, 24, 38]) {
      context.beginPath();
      context.arc(a, b, 2.7, 0, Math.PI * 2);
      context.fill();
    }
  } else if (kind === 'blocked') {
    context.save();
    context.beginPath();
    context.rect(2, 2, 44, 44);
    context.clip();
    for (let n = -48; n <= 48; n += 8) {
      context.beginPath();
      context.moveTo(n, 48);
      context.lineTo(n + 48, 0);
      context.stroke();
    }
    context.restore();
  } else if (kind === 'rule') {
    for (const a of [6, 19, 32]) for (const b of [12, 24, 36]) context.fillRect(a, b, 8, 2);
  }
  const map = new THREE.CanvasTexture(bitmap);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, opacity: kind === 'origin' ? .45 : .93,
    side: THREE.DoubleSide, depthWrite: false, polygonOffset: true,
    polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

function footprint(cells) {
  const columns = new Map();
  for (const cell of cells) {
    const [x,z,y] = cell;
    const key = `${x},${z}`;
    if (!columns.has(key) || columns.get(key)[2] > y) columns.set(key,cell);
  }
  return columns.values();
}

export class PackingView {
  constructor(canvas, manifest, bays) {
    this.bays = bays;
    this.canvas = canvas;
    this.manifest = manifest;
    this.webgl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    this.webgl.outputColorSpace = THREE.SRGBColorSpace;
    this.lowMemory = navigator.deviceMemory > 0 ? navigator.deviceMemory <= 4 :
      navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4;
    this.batches = [];
    this.webgl.setPixelRatio(Math.min(this.lowMemory ? 1.5 : 2, devicePixelRatio || 1));
    canvas.addEventListener('webglcontextrestored', () => this.draw());
    this.previewTiles = [];
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f4dfc4');
    this.camera = new THREE.OrthographicCamera(-4,4,4,-4,.1,90);
    this.scene.add(new THREE.HemisphereLight(lighting.fill, lighting.bounce, 1.65));
    const sun = new THREE.DirectionalLight(lighting.warm, 1.65);
    sun.position.set(-4, 9, -2);
    this.scene.add(sun);
    this.surface = new THREE.Group();
    this.placed = new THREE.Group();
    this.moveOrigin = new THREE.Group();
    this.ghost = new THREE.Group();
    this.held = new THREE.Group();
    this.lid = new THREE.Group();
    this.scene.add(this.surface, this.placed, this.moveOrigin, this.ghost, this.held, this.lid);
    this.raycaster = new THREE.Raycaster();
    this.dropPlane = new THREE.Plane(new THREE.Vector3(0,1,0));
    this.point = new THREE.Vector3();
    this.pointer = new THREE.Vector2();
    this.assetCache = new Map();
    this.thumbnailCache = new Map();
    this.themedCache = new Map();
    this.turn = 0;
    this.moving = null;
    this.ghostMaterials = Object.fromEntries(Object.keys(ghostColors).map((kind) => [kind, ghostMaterial(kind)]));
    this.ghostPlane = new THREE.PlaneGeometry(.91,.91);
    this.ghostPlane.rotateX(-Math.PI/2);
    this.cube = new THREE.BoxGeometry(1,1,1);
    this.tabletop = tabletop();
    this.paint = new Map();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
  }

  material(color) {
    if (!this.paint.has(color)) this.paint.set(color, new THREE.MeshStandardMaterial({ color, roughness: .72 }));
    return this.paint.get(color);
  }

  box(group, at, size, color) {
    const mesh = new THREE.Mesh(this.cube, this.material(color));
    mesh.position.set(...at);
    mesh.scale.set(...size);
    group.add(mesh);
    return mesh;
  }

  getAsset(file) {
    if (!file) return Promise.resolve(null);
    if (!this.assetCache.has(file)) this.assetCache.set(file,
      file.startsWith('travel:') ? Promise.resolve(travelModel(file.slice(7))) : glbMesh(file).catch(() => null));
    return this.assetCache.get(file);
  }

  itemFile(id) {
    const { prop } = this.state.items[id];
    if (Object.hasOwn(travel,prop) || Object.hasOwn(cafeProps,prop)) return 'travel:'+prop;
    const definition = this.manifest.models?.[prop];
    if (!definition) return null;
    const variants = definition.variants ?? [];
    if (!variants.length) return definition.file;
    const { level } = this.state;
    const pilot = variantPilotBoards[prop];
    if (pilot && !pilot.includes(level.id)) return definition.file;
    const tutorial = level.world === 1 && level.n >= 1 && level.n <= 5 && /^w1-/.test(level.id);
    const seed = `${level.id}/${prop}`;
    let hash = 0;
    for (const character of seed) hash = (Math.imul(31, hash) + character.charCodeAt(0)) >>> 0;
    const start = pilot ? 1 : tutorial ? 0 : hash % (variants.length + 1);
    const copiesBefore = this.state.items.slice(0,id).filter((entry) => entry.prop===prop).length;
    const variant = (start + copiesBefore) % (variants.length + 1);
    return variant ? variants[variant - 1] : definition.file;
  }

  thumbnail(id) { return this.assetThumbnail(this.itemFile(id)); }

  assetThumbnail(file) {
    if (!this.thumbnailCache.has(file)) {
      const thumbnail = this.getAsset(file).then((asset) => {
        if (!asset) return null;
        if (!this.thumbnailRenderer) {
          this.thumbnailRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
          this.thumbnailRenderer.setSize(104, 72);
          this.thumbnailRenderer.setClearColor(0, 0);
        }
        const renderer = this.thumbnailRenderer;
        const scene = new THREE.Scene();
        const object = asset.clone();
        scene.add(object, new THREE.HemisphereLight(lighting.fill, lighting.bounce, 2.15));
        const lamp = new THREE.DirectionalLight(lighting.warm, 2.1);
        lamp.position.set(-4, 8, -2);
        scene.add(lamp);
        const bounds = new THREE.Box3().setFromObject(object);
        const center = bounds.getCenter(new THREE.Vector3());
        const size = bounds.getSize(new THREE.Vector3());
        const half = Math.max(.94, Math.max(size.x,size.y,size.z)*.53);
        const camera = new THREE.OrthographicCamera(-half*104/72,half*104/72,half,-half,.1,40);
        camera.position.copy(center).add(new THREE.Vector3(4,6,6));
        camera.lookAt(center);
        renderer.render(scene,camera);
        return renderer.domElement.toDataURL();
      }).catch(() => null);
      this.thumbnailCache.set(file, thumbnail);
    }
    return this.thumbnailCache.get(file);
  }

  containerAsset(file) {
    if (!file || !this.theme) return this.getAsset(file);
    const palette = this.theme;
    const kit = this.state.level.container.id;
    if (!palette.vertexColors.containerSwatches[kit]) return this.getAsset(file);
    const key = `${palette.id}/${kit}/${file}`;
    if (!this.themedCache.has(key)) this.themedCache.set(key,this.getAsset(file).then((asset) => {
      if (!asset) return null;
      const model = asset.clone();
      recolourBento(model,palette,kit);
      return model;
    }));
    return this.themedCache.get(key);
  }

  setLevel(state, theme = null) {
    this.state = state;
    this.theme = state.level.world===1 ? theme : null;
    this.peeking = false;
    this.moving = null;
    this.camera.zoom = 1;
    this.shift = new THREE.Vector2();
    this.showObstruction(null);
    this.turn = 0;
    this.canvas.setAttribute('aria-label', 'Packing board, view 1 of 4');
    this.placed.clear();
    this.moveOrigin.clear();
    this.ghost.clear();
    this.held.clear();
    this.lid.clear();
    for (const batch of this.batches) batch.dispose();
    this.batches.length = 0;
    this.surface.clear();
    this.containerVisual = new THREE.Group();
    this.containerVisual.name = 'Packing container';
    this.rim = new THREE.Group();
    this.containerVisual.add(this.rim);
    this.surface.add(this.containerVisual);
    this.placed.position.set(0,0,0);
    this.lid.position.set(0,0,0);
    const [w,d] = state.size;
    // Cap only the 3D buffer. The tray, type and touch coordinates stay in CSS pixels.
    const cap = this.lowMemory || w*d >= 36 ? 1.5 : 2;
    const ratio = Math.min(cap, devicePixelRatio || 1);
    if (this.webgl.getPixelRatio() !== ratio) this.webgl.setPixelRatio(ratio);
    const scenery = new THREE.Group();
    this.surface.add(scenery);
    const {key,counter,worktop} = rooms[state.level.world] ?? rooms[1];
    this.box(scenery,[w/2,-.23,d/2],[w+14,.32,d+14],
      this.theme?.vertexColors.remap['#E2BF8F'] ?? counter);
    if (worktop) {
      // Keep the original rounded wood apron around the refinished surface.
      this.box(scenery,[w/2,-.059,d/2-.78],[worktop[0],.056,worktop[1]],counter);
    }
    this.containerVisual.add(this.tabletop(state.level,this.lowMemory || state.level.world===3));
    const cleanTable = ['big','away','cafe'].includes(state.level.collection) || state.level.id==='learn-12';
    if (!cleanTable) this.getAsset(this.theme?.set ?? this.manifest.sets?.[key]).then((asset) => {
      if (!asset || this.state !== state) return;
      const room = asset.clone();
      room.position.set(w/2-4,0,d/2-4);
      // Keep the fallback worktop beyond the edge of the authored room.
      scenery.add(room);
      this.draw();
    });
    const accentFile = !cleanTable && !this.theme && this.manifest.accents?.[key];
    if (accentFile) this.getAsset(accentFile).then((asset) => {
      if (!asset || this.state!==state) return;
      const accent = asset.clone();
      // Keep the scenery outside the rear rim even on shallow racks.
      accent.position.set(w*.55,0,-.94);
      scenery.add(accent);
      this.draw();
    });
    const container = state.level.container;
    const kit = this.manifest.containers?.[container.id]?.parts ?? {};
    if (state.level.collection==='away') {
      const leather='#984e35';
      this.box(this.containerVisual,[w/2,.05,-.33],[1.45,.15,.15],leather);
      for (const x of [w/2-.65,w/2+.65]) this.box(this.containerVisual,[x,.05,-.17],[.15,.15,.4],leather);
      for (const x of [.4,w-.4]) if (!state.blocked.some(([a,b])=>a===Math.floor(x) && b===d-1)) this.box(this.rim,[x,.28,d+.085],[.34,.27,.11],'#ebb55c');
      if (this.lining) {
        for(let x=0;x<w;x++) for(let z=0;z<d;z++) {
          if (!state.blocked.some(([a,b])=>a===x && b===z))
            this.box(this.containerVisual,[x+.5,.012,z+.5],[.965,.025,.965],(x+z)%2 ? '#afe0d7' : '#d7f2e6');
        }
      }
    }
    if (container.clipped) {
      this.buildClippedBento(w,d,state.blocked,kit);
      this.resize();
      return;
    }
    this.lidAsset = this.containerAsset(kit.lid);
    const specs = [];
    const zones = state.level.container.zones ?? [{x:0,width:w}];
    const partFor = ({category}) => this.manifest.containers?.crate?.colourways?.[category]?.parts ?? kit;
    const zoneColors = { dry:'#e4b879',cold:'#a6d0e7',fresh:'#b7d99d' };
    for (const zone of zones) {
      const { x: left,width,category } = zone;
      const right = left+width;
      const parts = partFor(zone);
      if (category) {
        const mark = this.manifest.containers?.crate?.colourways?.[category]?.endMark ??
          this.manifest.containers?.crate?.endMark;
        specs.push({ file:mark,at:[left+width/2+.5,0,d],angle:Math.PI,scaleY:.49 });
      }
      const edge = (at, angle, size, center) => {
        const fallback = this.box(this.rim,center,size,'#c3996b');
        specs.push({ file:parts.wall,at,angle,scaleY:.49,fallback,rim:true });
      };
      for (let x=left;x<right;x++) {
        for (let z=0;z<d;z++) {
          const fallback = this.box(this.containerVisual,[x+.5,-.034,z+.5],[.98,.066,.98],
            zoneColors[category] ?? '#fff0d6');
          specs.push({ file:parts.floor,at:[x,0,z],angle:0,scaleY:1,fallback });
        }
        edge([x,0,0],0,[1,.49,.08],[x+.5,.245,-.04]);
        edge([x+1,0,d],Math.PI,[1,.49,.08],[x+.5,.245,d+.04]);
      }
      for (let z=0;z<d;z++) {
        if (!left) edge([left,0,z+1],Math.PI/2,[.08,.49,1],[left-.04,.245,z+.5]);
        if (right===w) edge([right,0,z],-Math.PI/2,[.08,.49,1],[right+.04,.245,z+.5]);
        else this.box(this.containerVisual,[right,.225,z+.5],[.065,.45,1],'#976340');
      }
      for (const [x,z,angle] of [[left,0,0],[left,d,Math.PI/2],[right,d,Math.PI],[right,0,-Math.PI/2]]) {
        if (x===0 || x===w) specs.push({ file:parts.corner,at:[x,0,z],angle,scaleY:.49,rim:true });
      }
    }
    this.buildParts(specs);
    for (const [x,z,y] of state.blocked) {
      const fallback = this.box(this.containerVisual,[x+.5,y+.34,z+.5],[.83,.68,.83],'#986b54');
      this.containerAsset(kit.blocked).then((asset) => {
        if (!asset || this.state !== state) return;
        fallback.removeFromParent();
        const object = asset.clone();
        object.position.set(x,y,z);
        this.containerVisual.add(object);
        this.draw();
      });
    }
    this.resize();
  }

  // One draw per GLB primitive and parent, regardless of the number of cells.
  // Keep the rim separate so its height can animate independently of the floor.
  buildParts(specs) {
    const parent = this.containerVisual;
    const groups = new Map();
    for (const spec of specs) {
      if (!spec.file) continue;
      const key = (spec.rim ? 'rim:' : 'base:') + spec.file;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(spec);
    }
    for (const parts of groups.values()) {
      this.containerAsset(parts[0].file).then(asset => {
        if (!asset || this.containerVisual !== parent) return;
        const target = parts[0].rim ? this.rim : parent;
        const transform = new THREE.Object3D();
        // glbMesh returns a group of untransformed mesh primitives.
        for (const mesh of asset.children) {
          const batch = new THREE.InstancedMesh(mesh.geometry,mesh.material,parts.length);
          parts.forEach(({at,angle,scaleY},i) => {
            transform.position.set(...at);
            transform.rotation.y = angle;
            transform.scale.y = scaleY;
            transform.updateMatrix();
            batch.setMatrixAt(i,transform.matrix);
          });
          this.batches.push(batch);
          target.add(batch);
        }
        for (const part of parts) part.fallback?.removeFromParent();
        this.draw();
      });
    }
  }

  buildClippedBento(width, depth, blocked, kit) {
    const specs = [];
    const cutouts = new Set(blocked.map(([x,z]) => `${x},${z}`));
    const hasFloor = (x,z) => x >= 0 && x < width && z >= 0 && z < depth && !cutouts.has(`${x},${z}`);
    const lid = new THREE.Group();
    const lidColor = this.theme?.vertexColors.remap['#BE5D52'] ?? '#be5d52';
    const edges = [
      { dx:0,dz:-1,at:[0,0],angle:0,size:[1,.49,.08] },
      { dx:1,dz:0,at:[1,0],angle:-Math.PI/2,size:[.08,.49,1] },
      { dx:0,dz:1,at:[1,1],angle:Math.PI,size:[1,.49,.08] },
      { dx:-1,dz:0,at:[0,1],angle:Math.PI/2,size:[.08,.49,1] },
    ];
    for (let z=0;z<depth;z++) {
      for (let x=0;x<width;x++) {
        if (!hasFloor(x,z)) continue;
        const floor = this.box(this.containerVisual,[x+.5,-.034,z+.5],[.98,.066,.98],'#fff0d6');
        specs.push({file:kit.floor,at:[x,0,z],angle:0,scaleY:1,fallback:floor});
        this.box(lid,[x+.5,.08,z+.5],[1,.16,1],lidColor);
        for (const { dx,dz,at,angle,size } of edges) {
          if (hasFloor(x+dx,z+dz)) continue;
          const wall = this.box(this.rim,[x+.5+.5*dx,.245,z+.5+.5*dz],size,'#c3996b');
          specs.push({file:kit.wall,at:[x+at[0],0,z+at[1]],angle,scaleY:.49,fallback:wall,rim:true});
        }
      }
    }
    this.buildParts(specs);
    this.lidAsset = Promise.resolve(lid);
  }

  swivel(direction) {
    this.shift.rotateAround(new THREE.Vector2(),-direction*Math.PI/2);
    this.turn = (this.turn + direction + 4) % 4;
    this.canvas.setAttribute('aria-label', `Packing board, view ${this.turn + 1} of 4`);
    this.resize();
  }

  setScale(value) {
    this.camera.zoom=value;
    if (value===1) this.shift.set(0,0);
    this.resize();
  }

  panBy(dx,dy) {
    const cam=this.camera;
    this.shift.x+=dx*(cam.right-cam.left)/cam.zoom;
    this.shift.y+=dy*(cam.top-cam.bottom)/cam.zoom;
    this.resize();
  }

  zoomBoard(on) {
    this.camera.zoom = on ? 1.08 : 1;
    this.resize();
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!this.state || !width || !height) return;
    const [w,d,h] = this.state.size;
    const aspect = width / height;
    const flat = this.state.level.collection==='big' || this.state.level.id==='learn-12';
    const [across,down]=this.turn%2 ? [d,w] : [w,d];
    const half = flat ? Math.max((across+.65)/aspect,down+1.8)/2 : Math.max((w+d)*.43/aspect, (w+d)*.34 + .36*h);
    const target = new THREE.Vector3(w/2, (h-1)*.20+.16, d/2);
    const offset = (flat ? new THREE.Vector3(0,15,2.6) : new THREE.Vector3(5.4,11.2,5.9))
      .applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.turn * Math.PI/2);
    if (flat) {
      const limitX=Math.max(0,(across+.65)/2-half*aspect/this.camera.zoom);
      const limitY=Math.max(0,(down+1.8)/2-half/this.camera.zoom);
      this.shift.x=THREE.MathUtils.clamp(this.shift.x,-limitX,limitX);
      this.shift.y=THREE.MathUtils.clamp(this.shift.y,-limitY,limitY);
      target.add(new THREE.Vector3(this.shift.x,0,this.shift.y)
        .applyAxisAngle(THREE.Object3D.DEFAULT_UP,this.turn*Math.PI/2));
    }
    this.camera.position.copy(target).add(offset);
    this.camera.lookAt(target);
    this.camera.left = -half*aspect;
    this.camera.right = half*aspect;
    this.camera.top = half;
    this.camera.bottom = -half;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    const zones = this.state.level.container.zones ?? [];
    for (const [i, zone] of zones.entries()) {
      const label = this.bays.children[i];
      if (!label) continue;
      const anchor = new THREE.Vector3(zone.x + zone.width / 2, .5, offset.z > 0 ? 0 : d)
        .project(this.camera);
      label.style.left = `${(anchor.x + 1) * 50}%`;
      label.style.top = `${(1 - anchor.y) * 50}%`;
    }
    const ratio = this.webgl.getPixelRatio();
    if (this.canvas.width!==Math.floor(width*ratio) || this.canvas.height!==Math.floor(height*ratio))
      this.webgl.setSize(width,height,false);
    this.draw();
  }

  sync(state, settleId = null) {
    this.showObstruction(null);
    this.lid.clear();
    this.rim.scale.y = 1;
    for (const group of [this.containerVisual,this.placed,this.lid]) group.position.set(0,0,0);
    const previous = new Map(this.placed.children.map((object) => [object.userData.id,object]));
    for (const [id,object] of previous) {
      if (state.placements.get(id)!==object.userData.placement) {
        object.removeFromParent();
        previous.delete(id);
      }
    }
    for (const [id, placement] of state.placements) {
      if (previous.has(id)) continue;
      const { prop } = state.items[id];
      const instance = new THREE.Group();
      instance.userData.id = id;
      instance.userData.layer = placement.y;
      instance.userData.placement = placement;
      instance.visible = id !== this.moving && (!this.peeking || placement.y === 0);
      instance.position.set(placement.x, placement.y, placement.z);
      this.placed.add(instance);
      const visualHeight = this.manifest.models?.[prop]?.modelHeight ?? 1;
      for (const [x,z,y] of placement.pose.cells) {
        this.box(instance,[x+.5,y+visualHeight/2,z+.5],[.88,.88*visualHeight,.88], food[prop] ?? '#e7b786');
      }
      const file = this.itemFile(id);
      this.getAsset(file).then((asset) => {
        if (!asset || instance.parent !== this.placed) return;
        instance.clear();
        const object = asset.clone();
        object.applyMatrix4(turnMatrix(placement.pose));
        instance.add(object);
        this.draw();
      });
      if (settleId===id) this.settlePlacement(instance);
    }
    this.measureColumns();
    this.draw();
  }

  settlePlacement(instance) {
    const started = performance.now();
    const animate = (time) => {
      if (instance.parent!==this.placed) return;
      const remaining = Math.max(0,1-(time-started)/115);
      instance.scale.y = instance.visible ? 1 + .05*remaining*remaining : 1;
      this.draw();
      if (remaining && instance.visible) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }

  measureColumns() {
    this.columnHeights = new Map();
    const markColumns = (cells, visualHeight = 1) => {
      for (const [x,z,y] of cells) {
        const key = `${x},${z}`;
        this.columnHeights.set(key,Math.max(this.columnHeights.get(key) ?? 0,y+visualHeight));
      }
    };
    if (!this.state.level.container.clipped) markColumns(this.state.blocked);
    for (const [id, placement] of this.state.placements) {
      const { prop } = this.state.items[id];
      if (id !== this.moving) markColumns(placement.cells,this.manifest.models?.[prop]?.modelHeight);
    }
    this.aimHeights = [...new Set([...this.columnHeights.values(),0])].sort((a,b) => b-a);
  }

  setMoving(id) {
    if (this.moving === id) return;
    this.moving = id;
    this.moveOrigin.clear();
    const original = this.state.placements.get(id);
    if (original) {
      for (const [x,z,y] of footprint(original.cells)) {
        const mark = new THREE.Mesh(this.ghostPlane,this.ghostMaterials.origin);
        mark.position.set(x+.5,y+.02,z+.5);
        this.moveOrigin.add(mark);
      }
    }
    this.measureColumns();
    this.peek(this.peeking);
  }

  peek(on) {
    this.peeking = on;
    for (const object of this.placed.children) {
      object.visible = object.userData.id !== this.moving && (!on || object.userData.layer === 0);
    }
    this.draw();
  }

  showObstruction(id) {
    if (id == null && !this.obstruction) return;
    if (this.obstruction) {
      this.obstruction.removeFromParent();
      this.obstruction.geometry.dispose();
      this.obstruction.material.dispose();
      this.obstruction = null;
    }
    const object = this.placed.children.find((entry) => entry.userData.id===id);
    if (object) {
      this.obstruction = new THREE.BoxHelper(object,ghostColors.rule);
      this.obstruction.material.depthTest = false;
      this.obstruction.renderOrder = 3;
      this.scene.add(this.obstruction);
    }
    this.draw();
  }

  showGhost(proposal) {
    // Tray pickup and the first off-board movement often both request a clear.
    // Leave an already empty canvas alone, but still clear depot bay feedback.
    if (!proposal && !this.ghost.children.length && !this.held.children.length &&
        !this.state.level.container.zones?.length) return;
    this.ghost.clear();
    const poseKey = proposal?.kind==='fit' ?
      [proposal.id,proposal.rotation,proposal.tipped].join('/') : null;
    const held = this.held.children[0];
    if (!poseKey || held?.name !== poseKey) this.held.clear();
    const column = proposal?.cells[0]?.[0];
    for (const [i,zone] of (this.state.level.container.zones ?? []).entries()) {
      this.bays.children[i]?.toggleAttribute('data-target',column>=zone.x && column<zone.x+zone.width);
    }
    if (proposal) {
      for (const [x,z,y] of footprint(proposal.cells)) {
        const slot = this.ghost.children.length;
        const g = this.previewTiles[slot] ??= new THREE.Mesh(this.ghostPlane,this.ghostMaterials[proposal.kind]);
        g.material = this.ghostMaterials[proposal.kind];
        const surface = proposal.code==='occupied' || proposal.code==='cutout' ?
          this.columnHeights.get([x,z].join()) ?? 0 : y;
        g.position.set(x+.5, surface+.035, z+.5);
        this.ghost.add(g);
      }
      if (proposal.kind==='fit') {
        const {id,x,y,z,pose} = proposal;
        // A drag changes position much more often than shape or orientation.
        if (this.held.children.length) {
          held.position.set(x,y+.65,z);
          this.draw();
          return;
        }
        const holder = new THREE.Group();
        holder.name = poseKey;
        holder.position.set(x,y+.65,z);
        this.held.add(holder);
        this.getAsset(this.itemFile(id)).then((asset) => {
          if (!asset || holder.parent !== this.held) return;
          const object = asset.clone();
          object.applyMatrix4(turnMatrix(pose));
          holder.add(object);
          this.draw();
        });
      }
    }
    this.draw();
  }

  loadTruck(duration, settled = () => {}) {
    const board = this.state;
    const closing = this.lid.children[0];
    const start = performance.now();
    const move = (now) => {
      if (this.state!==board || this.lid.children[0]!==closing) return;
      const t = duration ? Math.min(1,(now-start)/duration) : 1;
      const distance = t*t*6.8;
      for (const group of [this.containerVisual,this.placed,this.lid]) {
        group.position.set(-distance,.22*t,.6*t);
      }
      this.draw();
      if (t<1) requestAnimationFrame(move);
      else settled();
    };
    move(start);
  }

  closeLid(duration, settled = () => {}) {
    this.lid.clear();
    const holder = new THREE.Group();
    const [w,d] = this.state.size;
    const clipped = this.state.level.container.clipped;
    const packedHeight = Math.max(.49,...this.columnHeights.values());
    this.lid.add(holder);
    this.lidAsset.then((asset) => {
      if (holder.parent !== this.lid) return;
      if (!asset) { settled(); return; }
      const lid = asset.clone();
      if (!clipped) lid.scale.set(w+.16,1,d+.16);
      holder.add(lid);
      const start = performance.now();
      const animate = (now) => {
        if (holder.parent !== this.lid) return;
        const t = duration ? Math.max(0, Math.min(1,(now-start)/duration)) : 1;
        const remaining = (1-t)**2;
        const rimProgress = Math.max(0,(t-.32)/.68);
        this.rim.scale.y = 1+(packedHeight/.49-1)*rimProgress;
        const overhang = clipped ? 0 : -.08;
        holder.position.set(overhang,packedHeight+.015+.75*remaining,overhang-.2*remaining);
        holder.rotation.z = -.08*remaining;
        this.draw();
        if (t<1) requestAnimationFrame(animate);
        else settled();
      };
      animate(start);
    });
  }

  cast(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return false;
    this.pointer.set((clientX-rect.left)/rect.width*2-1, 1-(clientY-rect.top)/rect.height*2);
    this.raycaster.setFromCamera(this.pointer,this.camera);
    return true;
  }

  cellAt(x,y,aboveFinger = false) {
    if (!this.cast(x,y)) return null;
    if (aboveFinger) this.cast(x,y-14);
    // Use the visible top of a stack before falling through to the floor.
    // A touch on the upper layer then targets the column under the finger.
    for (const height of this.aimHeights) {
      this.dropPlane.constant = -height;
      if (!this.raycaster.ray.intersectPlane(this.dropPlane,this.point)) continue;
      const column = [Math.floor(this.point.x),Math.floor(this.point.z)];
      if (!height || this.columnHeights?.get(String(column))===height) return column;
    }
    return null;
  }

  itemAt(x,y) {
    if (!this.cast(x,y)) return null;
    let mesh = this.raycaster.intersectObjects(this.placed.children.filter(({visible}) => visible),true)[0]?.object;
    while (mesh && mesh.parent !== this.placed) mesh = mesh.parent;
    return mesh?.userData.id ?? null;
  }

  draw() {
    this.dirty = true;
    this.scheduleFrame();
  }

  scheduleFrame() {
    if (!this.pending) this.pending = requestAnimationFrame(() => {
      // Resolve only the latest drag sample, before painting this same frame.
      const aim = this.aim;
      this.aim = null;
      try { aim?.(); } finally { this.pending = 0; }
      if (!this.dirty) return;
      this.dirty = false;
      this.webgl.render(this.scene,this.camera);
    });
  }
}
