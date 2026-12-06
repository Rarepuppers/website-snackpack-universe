import * as THREE from '../vendor/three.module.min.js';
import { light, loadModel, pose } from '../render3d.js';

const response = await fetch('../assets/manifest.json');
if (!response.ok) throw new Error('Asset manifest unavailable');
const { models } = await response.json();
const files = await Promise.all(Object.entries(models).map(async ([id, entry]) => [id, await loadModel(entry)]));
const library = Object.fromEntries(files);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe5cc');
light(scene);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
const bed = new THREE.MeshStandardMaterial({ color: '#c2c8ac', roughness: .95 });
const mark = new THREE.MeshBasicMaterial({color:'#1e896c'});
const cube = new THREE.BoxGeometry();
const sheet = new URLSearchParams(location.search).get('sheet') || 'characters';
document.body.dataset.sheet = sheet;

function copy(id,x=0,y=0,z=0) {
  const item = library[id].clone();
  item.position.set(x,y,z);
  return item;
}

function figure(id, carry = 0, walk = false) {
  const group = new THREE.Group();
  const object = copy(id);
  group.add(object);
  const joint = n => object.getObjectByName(n);
  pose({ leftArm:joint('arm_l'), rightArm:joint('arm_r'), leftLeg:joint('leg_l'), rightLeg:joint('leg_r') }, walk, carry > 0, .12);
  const hand = joint('hand').getWorldPosition(new THREE.Vector3());
  if (carry) {
    const base = new THREE.Mesh(cube, bed);
    base.position.set(hand.x,hand.y-.019,hand.z);
    base.scale.set(.37,.028,.27);
    group.add(base);
  }
  for (let i = 0; i < carry; i += 1) group.add(copy('item_bread', hand.x, hand.y+i*.12, hand.z));
  return group;
}

function cameraImage(object, angle, width, height, zoom = 1) {
  const camera = new THREE.OrthographicCamera();
  scene.add(object);
  const bounds = new THREE.Box3().setFromObject(object);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const spacing = zoom * Math.max(.32,size.y, size.x*.84, size.z*.74) * .73;
  camera.left = -spacing*width/height;
  camera.right = -camera.left;
  camera.top = spacing;
  camera.bottom = -spacing;
  camera.near = .1;
  camera.far = 110;
  camera.position.copy(center).add(new THREE.Vector3(...angle).normalize().multiplyScalar(23));
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  renderer.setSize(width,height,false);
  renderer.render(scene,camera);
  const url = renderer.domElement.toDataURL();
  object.removeFromParent();
  return url;
}

function composite(shots, columns, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = columns*width;
  canvas.height = Math.ceil(shots.length/columns)*height;
  const ctx = canvas.getContext('2d');
  return Promise.all(shots.map(url => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  }))).then(images => {
    images.forEach((img,i) => ctx.drawImage(img,i%columns*width,Math.floor(i/columns)*height));
    return canvas.toDataURL();
  });
}

function card(title, detail, url) {
  const node = document.createElement('article');
  const image = document.createElement('img');
  image.src = url;
  image.alt = title;
  const heading = document.createElement('h2');
  heading.textContent = title;
  const note = document.createElement('p');
  note.textContent = detail;
  node.append(image,heading,note);
  document.querySelector('#cards').append(node);
}

const phase3Sections={
  diner:id=>models[id].milestone===3 && !isDepot(id),
  depot:id=>models[id].milestone===3 && isDepot(id),
  wardrobe:id=>models[id].milestone===4,
};
function isDepot(id) {
  return /^(?:depot_|driver_|item_(?:box_|pallet_|wrapped_)|inbound_bay|sort_table|pallet_station|wrap_machine|forklift|dock_bay|dispatch_board)/.test(id);
}

const front = [0,.13,5];
const turn = [4,1.55,5];
const game = [3,7,6];

async function characterCard(id, title) {
  const detail = models[id].tris.toLocaleString() + ' triangles · front, three-quarter and game camera';
  const shots = [front,turn,game].map(angle => cameraImage(figure(id),angle,110,153));
  shots.push(...[front,turn,game].map(angle => cameraImage(figure(id,0,true),angle,110,153,1.63)));
  card(title,detail,await composite(shots,3,110,153));
}

const rigs = [
  ['char_manager','A · Sunny apron'],
  ['char_manager_alt1','B · Tall chef hat'],
  ['char_manager_alt2','C · Swept fringe'],
  ['shopper_postie','The postie'],
  ['shopper_gran','The shopper with a basket'],
  ['shopper_kid','The shopper in a raincoat'],
  ['char_mabel','Mabel Crumb'],
  ['helper_cashier','Cashier'],['helper_stocker','Stocker'],['helper_baker','Baker'],
  ['shopper_jogger','Jogger'],['shopper_painter','Painter'],['shopper_chef','Chef'],
  ['shopper_explorer','Explorer'],['shopper_mrs_claus','Mrs Claus'],
];

if (sheet === 'characters' || sheet === 'mabel') {
  document.querySelector('#title').textContent = sheet === 'mabel' ? 'Mabel Crumb' : 'Bakery cast';
  document.querySelector('#intro').textContent = sheet === 'mabel'
    ? 'First 3D figure · canonical cream apron, silver curls and gold earrings'
    : 'Three manager concepts and the Bakery shoppers · enlarged rest pose and smaller walk pose';
  for (const [id,title] of sheet === 'mabel' ? rigs.filter(([id])=>id==='char_mabel') : rigs) await characterCard(id,title);
  if (sheet === 'characters') for (const count of [1,8,20]) {
    card('Carry pose · '+count, 'Code-driven arms and a stack on the hand anchor',
      cameraImage(figure('char_manager',count,true),game,320,220));
  }
  if (sheet === 'mabel') {
    card('Three-quarter close-up', 'Front-facing game rig', cameraImage(figure('char_mabel'),turn,320,300));
    card('In motion', 'Walk pose shown from the game camera', cameraImage(figure('char_mabel',0,true),game,320,300));
  }
} else if (sheet === 'items') {
  document.querySelector('#title').textContent = 'Carry items';
  document.querySelector('#intro').textContent = 'Single item at two scales, then a ten-item stack';
  for (const [id] of Object.entries(models).filter(([,entry])=>entry.group==='item')) {
    const title=id.replace(/^item_/,'').replaceAll('_',' ');
    const group = new THREE.Group();
    for (let i = 0; i < 10; i += 1) group.add(copy(id,0,i*models[id].stackH,0));
    const shots = [cameraImage(copy(id),turn,100,203),cameraImage(copy(id),game,100,203,1.9),cameraImage(group,game,130,203)];
    card(title, models[id].tris + ' triangles · ' + models[id].stackH + ' m stack spacing', await composite(shots,3,130,205));
  }
} else if (sheet === 'machines') {
  document.querySelector('#title').textContent = 'Bakery machines and props';
  document.querySelector('#intro').textContent = 'One-metre cells · mint dots mark interaction anchors';
  for (const [id,entry] of Object.entries(models).filter(([,entry]) => entry.group === 'prop')) {
    const group = new THREE.Group();
    const model = copy(id);
    group.add(model);
    const [x,z] = entry.cells ?? [.45,.45];
    const floor = new THREE.Mesh(new THREE.BoxGeometry(x,.02,z), bed);
    floor.position.y = -.012;
    group.add(floor, new THREE.LineSegments(new THREE.EdgesGeometry(floor.geometry),new THREE.LineBasicMaterial({color:'#8a6b4a'})));
    for (const id of entry.anchors ?? []) {
      const point = model.getObjectByName(id).getWorldPosition(new THREE.Vector3());
      const anchor = new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),mark);
      anchor.position.copy(point);
      group.add(anchor);
    }
    card(id.replaceAll('_',' '), entry.tris.toLocaleString() + ' triangles · ' +
      ((entry.anchors ?? []).join(', ') || 'floor origin'),
    cameraImage(group,game,320,200));
  }
} else if (phase3Sections[sheet]) {
  document.querySelector('#title').textContent={diner:'Pete’s Popcorn Diner',depot:'Snack Haul Depot',wardrobe:'Wardrobe and rewards'}[sheet];
  document.querySelector('#intro').textContent='Runtime models from Oven to Order’s camera';
  for (const id of Object.keys(models).filter(phase3Sections[sheet])) {
    const entry=models[id];
    if (entry.group==='rig') {
      await characterCard(id,id.replaceAll('_',' '));
      continue;
    }
    let model=copy(id);
    if (sheet==='wardrobe' && id!=='arcade_cabinet' && id!=='star_badge') {
      const manager=figure('char_manager');
      const slot=/toque|hat|beanie|crown/.test(id) ? 'hat' : /tray/.test(id) ? 'hand' : 'back';
      manager.getObjectByName(slot).add(model);
      model.scale.setScalar(.84);
      model=manager;
    }
    card(id.replaceAll('_',' '),entry.tris.toLocaleString()+' triangles',cameraImage(model,game,320,200));
  }
} else {
  document.querySelector('#title').textContent = 'Mabel’s Bakery room kit';
  document.querySelector('#intro').textContent = 'Eight by ten metres · tiles, walls, corner, window and door';
  const room = new THREE.Group();
  for (let z = -5; z < 5; z += 1) for (let x = -4; x < 4; x += 1) room.add(copy((x+z)%2 ? 'bakery_floor' : 'bakery_floor_b',x+.5,0,z+.5));
  for (let x = -4; x < 4; x += 1) room.add(copy(x === -4 ? 'bakery_corner' : x === 0 ? 'bakery_window' : x === 2 ? 'bakery_door' : 'bakery_wall',x+.5,0,-4.92));
  room.add(copy('crate_flour',-2.7,0,-2.3),copy('mixer',-.8,0,-2.5),copy('oven',2.05,0,-2.4),copy('shelf_bread',2,0,.8),copy('register',-1.9,0,2.4),copy('bin',2.7,0,3.2),copy('pad',.30,0,1.15));
  const manager = figure('char_manager',8,true);
  manager.position.set(-.9,0,-.3);
  room.add(manager,copy('pastry_bench',.9,0,-3.4),copy('cake_mixer',-2.1,0,-3.6),copy('cake_case',2.3,0,2.35));
  card('Room assembly', 'M1 machines at their production footprints', cameraImage(room,game,1040,640));
}
document.body.dataset.ready = 'true';
