const assetRoot = new URL('../assets/', import.meta.url);

import { readGLB } from '../glb.js';
import { loadCatalogue } from '../catalogue.js';
import { createGame, drop } from '../engine.js';

const poses = ['Rest', 'Turned 90°', 'Tipped'];
const sizes = [[3, 3, 1], [4, 4, 1], [6, 4, 2]];
const placements = {
  3: [['banana', 0, 0], ['sandwich', 0, 1], ['cheese', 2, 1], ['onigiri', 1, 2]],
  4: [['croissant', 0, 0], ['onigiri', 3, 0], ['onigiri_b', 3, 1], ['sandwich', 1, 2],
    ['cheese', 0, 3], ['banana', 1, 3]],
  6: [['croissant', 0, 0], ['banana', 3, 0], ['juice', 4, 1], ['sandwich', 1, 1],
    ['cheese', 0, 2], ['cheese_b', 1, 2], ['onigiri', 3, 2], ['onigiri_b', 5, 3],
    ['onigiri_b', 4, 0, 1]],
};
const displayNames = {
  onigiri: 'Onigiri · Sesame', onigiri_b: 'Onigiri · Plain', cheese: 'Cheese · Yellow',
  cheese_b: 'Cheese · Orange', sandwich: 'Sandwich', banana: 'Banana',
  croissant: 'Croissant', juice: 'Juice carton', muffin: 'Blueberry muffin · Lavender case',
  muffin_b: 'Blueberry muffin · Kraft case', yoghurt: 'Yoghurt pot', apple: 'Apple · Red',
  apple_b: 'Apple · Green', carrots: 'Carrot sticks', granola: 'Granola bar', grapes: 'Grapes',
  wrap: 'Wrap', cookiebox: 'Cookie box', sushi: 'Maki tray', pretzel: 'Pretzel braid',
};

const m3Models = {
  eggs: 'Egg carton', cupcakes: 'Cupcake carrier', milk: 'Upright milk carton', melon: 'Watermelon',
  jam: 'Berry jam', butter: 'Butter in folded paper', wedge: 'Alpine cheese wedge', soda: 'Soda can',
  pickles: 'Pickle jar', lettuce: 'Head of lettuce', carrotbag: 'Carrot sack',
  leftovers: 'Ceramic leftovers tub', ketchup: 'Ketchup bottle', cereal: 'Cereal carton',
  c_bread: 'Baker’s bread crate', c_eggs: 'Fresh egg crate', c_icecream: 'Ice-cream tub',
  c_honey: 'Honey jar', c_chilli: 'Chilli sack', c_cheese: 'Cheese wheel', c_popcorn: 'Popcorn carton',
  c_lantern: 'Lantern box', c_milk: 'Bottled milk crate', c_melon: 'Depot watermelon',
};
const worldTitles = { 1: 'Morning Bento', 2: 'Fridge and Pantry', 3: 'Depot Dispatch' };

const m3Fixtures = {
  fridge: {
    name: 'Mint fridge', size: [5,4,3], items: [
      ['eggs',0,0],['milk',4,0],['jam',3,0],['melon',0,2],
      ['butter',2,2],['soda',4,2],['ketchup',3,1],
    ],
  },
  pantry: {
    name: 'Pull-out pantry drawer', size:[4,4,1], items: [
      ['carrotbag',0,0],['wedge',0,1],['butter',2,1],['lettuce',2,2],
    ],
  },
  crate: {
    name: 'Dry crate · Wheat', size:[5,4,2], items: [
      ['c_bread',0,0],['c_popcorn',2,0],['c_honey',3,0],
      ['c_lantern',3,1],['parcel_212',0,2],['parcel_221',2,2],
    ],
  },
  crate_cold: {
    name: 'Cold crate · Snowflake', size:[5,4,2], items: [
      ['c_milk',0,0],['c_icecream',1,0],['c_cheese',2,1],
    ],
  },
  crate_fresh: {
    name: 'Fresh crate · Leaf', size:[5,4,2], items: [
      ['c_eggs',0,0],['c_melon',2,1],
    ],
  },
  sidetable: {
    name: 'Side-table cutting board', size:[4,3,1], items: [
      ['parcel_111',0,0],['c_chilli',1,0],['c_bread',0,1],
    ],
  },
};

function showLaunchIdentity({ approvedConcept, finals, iconConcepts }) {
  const section = document.querySelector('#launch-identity');
  for (const other of document.querySelectorAll('main > section')) other.hidden = other !== section;
  for (const link of document.querySelectorAll('nav a[data-section]')) link.hidden = true;
  document.querySelector('nav a[href="?world=5"]').setAttribute('aria-current', 'page');
  const approved = iconConcepts.find(({ id }) => id === approvedConcept);
  section.querySelector('h2').textContent = approved ? `${approved.title} · Launch art` : 'App icon concepts';
  const artItems = [
    ['launcher_icon', 'Google Play icon', 512, 512],
    ['launcher_adaptive', 'Android adaptive icon', 432, 432],
    ['launcher_monochrome', 'Android themed icon', 432, 432],
    ['feature_graphic', 'Feature graphic with title', 1024, 500],
    ['feature_graphic_notext', 'Feature graphic without text', 1024, 500],
  ];
  for (const [id, title, width, height] of artItems) {
    if (!finals?.[id]) continue;
    const target = section.querySelector(width === height ? '.final-icons' : '.feature-graphics');
    target.hidden = false;
    const figure = document.createElement('figure');
    const caption = document.createElement('figcaption');
    caption.textContent = title;
    const link = document.createElement('a');
    link.href = new URL(finals[id], assetRoot).href;
    const image = document.createElement('img');
    image.src = link.href;
    image.alt = title;
    image.width = width;
    image.height = height;
    if (id === 'launcher_monochrome') image.className = 'themed-icon';
    link.append(image);
    figure.append(link, caption);
    target.append(figure);
  }
  const grid = section.querySelector('.icon-concepts');
  for (const [index, { id, title, description, file }] of iconConcepts.entries()) {
    const card = document.createElement('article');
    const heading = document.createElement('h3');
    heading.textContent = `${'ABC'[index]} · ${title}${id === approvedConcept ? ' (approved)' : ''}`;
    const summary = document.createElement('p');
    summary.textContent = description;
    const url = new URL(file, assetRoot).href;
    const fullSize = document.createElement('a');
    fullSize.href = url;
    const art = document.createElement('img');
    art.className = 'icon-concept-art';
    art.src = url;
    art.alt = `Full-size ${title} launch icon concept`;
    art.width = art.height = 1024;
    fullSize.append(art);
    card.append(heading, summary, fullSize);
    for (const [device, style] of [['iOS', 'ios'], ['Android', 'android']]) {
      const previews = document.createElement('div');
      previews.className = `icon-previews ${style}`;
      const label = document.createElement('p');
      label.textContent = device;
      previews.append(label);
      for (const size of [180, 96, 48]) {
        const figure = document.createElement('figure');
        const thumbnail = document.createElement('img');
        thumbnail.src = url;
        thumbnail.alt = '';
        thumbnail.width = thumbnail.height = size;
        const caption = document.createElement('figcaption');
        caption.textContent = `${size} px`;
        figure.append(thumbnail, caption);
        previews.append(figure);
      }
      card.append(previews);
    }
    grid.append(card);
  }
  document.documentElement.dataset.ready = 'true';
}

async function gallery() {
  const response = await fetch(new URL('manifest.json', assetRoot));
  if (!response.ok) throw new Error(`Manifest HTTP ${response.status}`);
  const manifest = await response.json();
  const params = new URLSearchParams(location.search);
  if (params.get('world') === '5') {
    showLaunchIdentity(manifest.launchIdentity);
    return;
  }
  document.querySelector('#launch-identity').hidden = true;
  const THREE = await import('../vendor/three.module.min.js');
  const catalogue = await loadCatalogue();
  const models = Object.fromEntries(Object.entries(manifest.models).flatMap(([id, definition]) => {
    const entry = { ...definition, world: catalogue[id].world };
    return [[id, entry], ...entry.variants.map((file) =>
      [file.split('/').at(-1).replace('.glb', ''), { ...entry, file }])];
  }));
  const kits = { ...manifest.containers,
    crate_cold: manifest.containers.crate?.colourways?.cold,
    crate_fresh: manifest.containers.crate?.colourways?.fresh };
  const requestedWorld = Number(params.get('world') || 1);
  const world = [1,2,3,4].includes(requestedWorld) ? requestedWorld : 1;
  const cache = new Map();
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(1);
  renderer.setClearColor('#f7e7cf');

  async function load(file) {
    if (!cache.has(file)) cache.set(file, (async () => {
      const result = await fetch(new URL(file, assetRoot));
      if (!result.ok) throw new Error(`${file}: HTTP ${result.status}`);
      const { json, accessor } = readGLB(await result.arrayBuffer());
      const group = new THREE.Group();
      for (const node of json.nodes) {
        if (node.mesh === undefined) continue;
        for (const primitive of json.meshes[node.mesh].primitives) {
          const geometry = new THREE.BufferGeometry();
          for (const [key, name] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['COLOR_0', 'color']]) {
            const { data, size, normalized } = accessor(primitive.attributes[key]);
            geometry.setAttribute(name, new THREE.BufferAttribute(data, size, normalized));
          }
          geometry.setIndex(new THREE.BufferAttribute(accessor(primitive.indices).data, 1));
          const pbr = json.materials[primitive.material]?.pbrMetallicRoughness;
          group.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
            vertexColors: true, roughness: pbr?.roughnessFactor ?? .58, metalness: 0,
          })));
        }
      }
      return group;
    })());
    return (await cache.get(file)).clone();
  }

  async function bento([width, depth, height], id = 'bento') {
    const group = new THREE.Group();
    const { parts, layout, endMark } = kits[id];
    const prototypes = Object.fromEntries(await Promise.all(Object.entries(parts)
      .map(async ([part, file]) => [part, await load(file)])));
    function add(part, x, y, z, turn = 0) {
      const piece = prototypes[part].clone();
      piece.position.set(x, y, z);
      piece.rotation.y = turn * Math.PI / 2;
      group.add(piece);
    }
    for (let x = 0; x < width; x++) {
      for (let z = 0; z < depth; z++) add('floor', x, 0, z);
    }
    if (layout === 'floor_only') return group;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        add('wall', x, y, 0);
        if (layout !== 'back_and_sides') add('wall', x + 1, y, depth, 2);
      }
      for (let z = 0; z < depth; z++) {
        add('wall', 0, y, z + 1, 1);
        add('wall', width, y, z, -1);
      }
      add('corner', 0, y, 0);
      add('corner', 0, y, depth, 1);
      add('corner', width, y, depth, 2);
      add('corner', width, y, 0, -1);
    }
    if (endMark) {
      prototypes.endMark = await load(endMark);
      add('endMark',width/2-.5,height-1,0);
      add('endMark',width/2+.5,height-1,depth,2);
    }
    return group;
  }

  async function packed(size, container = 'bento') {
    const box = await bento(size, container);
    for (const [id, x, z, y = 0] of placements[size[0]]) {
      const object = await load(models[id].file);
      object.position.set(x, y, z);
      box.add(object);
    }
    return box;
  }

  function cellOutline(entry) {
    const [w, d, h] = entry.cells;
    const cells = entry.shape ?? Array.from({ length: w * d * h }, (_, i) =>
      [i % w, Math.floor(i / w) % d, Math.floor(i / (w * d))]);
    const projected = new Set(cells.map(([x, z]) => `${x},${z}`));
    const lines = [];
    for (const key of projected) {
      const [x, z] = key.split(',').map(Number);
      lines.push(x, -.006, z, x + 1, -.006, z, x + 1, -.006, z, x + 1, -.006, z + 1,
        x + 1, -.006, z + 1, x, -.006, z + 1, x, -.006, z + 1, x, -.006, z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#956d4d' }));
  }

  function snapshot(model, width, height, scale, target, transparent = false, angle = [5,10,5]) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#fff4de', '#d7b38d', 2.05));
    const key = new THREE.DirectionalLight('#fff1d5', 2.25);
    key.position.set(-3, 8, -2);
    scene.add(key, model);
    const camera = new THREE.OrthographicCamera(-width / scale / 2, width / scale / 2,
      height / scale / 2, -height / scale / 2, .05, 100);
    camera.position.set(target.x + angle[0], target.y + angle[1], target.z + angle[2]);
    camera.lookAt(target);
    renderer.setClearColor('#f7e7cf', transparent ? 0 : 1);
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
    return canvas;
  }

  function label(tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  }

  async function showProps() {
    const section = document.querySelector('#props');
    section.querySelector('h2').textContent = `${worldTitles[world]} props`;
    for (const [id, item] of Object.entries(models)) {
      if (item.world !== world) continue;
      const row = label('article', '');
      const name = displayNames[id] ?? m3Models[id] ?? `Dry parcel · ${item.cells.join(' × ')}`;
      row.append(label('h2', name));
      const stats = label('p', `${item.cells.join(' × ')} cells · ${item.material}${item.tags.length ? ' · ' + item.tags.join(', ') : ''}`);
      stats.className = 'meta';
      row.append(stats);
      const grid = label('div', '');
      grid.className = 'views';
      const [w, d, h] = item.cells;
      for (let pose = 0; pose < poses.length; pose++) {
        const model = await load(item.file);
        let outline = cellOutline(item);
        if (pose === 2) {
          model.rotation.z = Math.PI / 2;
          model.position.x = h;
          outline = cellOutline({ cells: [h, d, w] });
        }
        const group = new THREE.Group();
        group.add(model, outline);
        if (pose === 1) group.rotation.y = Math.PI / 2;
        const focus = new THREE.Vector3((pose === 2 ? h : w) / 2, (pose === 2 ? w : h) / 2, d / 2);
        focus.applyEuler(group.rotation);
        const figure = label('figure', '');
        figure.append(label('figcaption', pose === 2 && item.tags.includes('upright')
          ? 'Tipped · inspection only' : poses[pose]));
        const small = snapshot(group, 340, 248, 70, focus);
        small.className = 'phone-size';
        figure.append(small, snapshot(group, world === 1 ? 695 : 810, world === 1 ? 674 : 910, 210, focus));
        grid.append(figure);
      }
      row.append(grid);
      section.append(row);
    }
  }

  async function showBentos() {
    const section = document.querySelector('#containers');
    for (const size of sizes) {
      const row = label('article', '');
      row.append(label('h2', size.join(' × ')));
      const grid = label('div', '');
      grid.className = 'views';
      for (const full of [false, true]) {
        const figure = label('figure', '');
        figure.append(label('figcaption', full ? 'Packed' : 'Empty'));
        const model = full ? await packed(size) : await bento(size);
        if (!full && size[0] === 3) {
          const pot = await load(manifest.containers.bento.parts.blocked);
          pot.position.set(1, 0, 1);
          model.add(pot);
          figure.firstChild.textContent = 'Empty · sauce-pot blocker';
        }
        if (!full && size[0] === 4) {
          const divider = await load(manifest.containers.bento.parts.divider);
          divider.position.set(1, 0, 2);
          model.add(divider);
          figure.firstChild.textContent = 'Empty · inner divider';
        }
        figure.append(snapshot(model, 670, 530, size[0] > 4 ? 68 : 82, new THREE.Vector3(size[0] / 2, .68, size[1] / 2)));
        grid.append(figure);
      }
      row.append(grid);
      section.append(row);
    }
    const lid = await load(manifest.containers.bento.parts.lid);
    lid.scale.set(4.16, 1, 4.16);
    lid.position.set(-.08, 1, -.08);
    const closed = await bento([4, 4, 1]);
    closed.add(lid);
    const figure = label('figure', '');
    figure.append(label('figcaption', 'Closed · scaled lacquer lid'),
      snapshot(closed, 670, 530, 82, new THREE.Vector3(2, .6, 2)));
    section.append(figure);
    const colours = label('article', '');
    colours.append(label('h2', 'Sage bento and sky-blue lunch tin'));
    const colourGrid = label('div', '');
    colourGrid.className = 'views';
    for (const [id, name] of [['bento_small', 'Sage bento · Leaf divider'], ['lunchbox', 'Sky tin · Carry handle']]) {
      if (!manifest.containers[id]) continue;
      const view = label('figure', '');
      view.append(label('figcaption', name));
      const layout = await bento([3, 3, 1], id);
      if (id === 'bento_small') {
        const leaf = await load(manifest.containers.bento.dividerVariants.leaf);
        leaf.position.set(1, 0, 1);
        layout.add(leaf);
      } else {
        const lid = await load(manifest.containers[id].parts.lid);
        lid.scale.set(3.16, 1, 3.16);
        lid.position.set(-.08, 1, -.08);
        layout.add(lid);
      }
      view.append(snapshot(layout, 670, 530, 99, new THREE.Vector3(1.5, .6, 1.5)));
      colourGrid.append(view);
    }
    if (colourGrid.childElementCount) {
      colours.append(colourGrid);
      section.append(colours);
    }
  }

  async function showSet() {
    const model = await load(manifest.sets.bakery_table);
    const box = await packed(sizes[1]);
    box.position.set(2, 0, 2);
    model.add(box);
    document.querySelector('#bakery').append(snapshot(model, 1400, 1050, 68, new THREE.Vector3(4, .75, 3.2)));
  }

  async function stockedFixture(id) {
    const { size, items } = m3Fixtures[id];
    const box = await bento(size,id);
    const state = createGame({ container:{size}, items:items.map(([prop]) => prop) },catalogue);
    for (const [index,[prop,x,z]] of items.entries()) {
      const category = kits[id].category;
      if (category && !catalogue[prop].tags.includes(category)) {
        throw new Error(`${prop} is not ${category} cargo`);
      }
      if (!drop(state,index,x,z)) throw new Error(`${id} proof fixture collides at ${prop}`);
      const item = await load(models[prop].file);
      item.position.set(x,state.placements.get(index).y,z);
      box.add(item);
    }
    return box;
  }

  async function showM3Kits() {
    const section = document.querySelector('#kits');
    for (const [id, { name, size }] of Object.entries(m3Fixtures)) {
      if (!kits[id]) continue;
      const row = label('article','');
      row.append(label('h2',name));
      const grid = label('div','');
      grid.className = 'views';
      const empty = await load(kits[id].example);
      const biggest = await bento(kits[id].maxSize,id);
      const packed = await stockedFixture(id);
      if (id === 'fridge') {
        const bracket = await load(kits[id].parts.blocked);
        bracket.position.set(2,0,2);
        empty.add(bracket);
      } else if (id === 'pantry') {
        const divider = await load(kits[id].parts.divider);
        divider.position.set(1,0,2);
        empty.add(divider);
      }
      const proof = [
        [empty,kits[id].exampleSize,'Kit example'],
        [packed,size,'Packed'],
        [biggest,kits[id].maxSize,'Largest assembly'],
      ];
      for (const [model, [w,d,h], caption] of proof) {
        const figure = label('figure','');
        figure.append(label('figcaption',`${caption} · ${w} × ${d} × ${h}`),
          snapshot(model,535,476,Math.min(80,485/((w+d)*.75),430/((w+d)*.60+h*.62)),
            new THREE.Vector3(w/2,h*.51,d/2),false,[5,11,7]));
        grid.append(figure);
      }
      const hardware = new THREE.Group();
      for (const [part,x] of [['lid',0],['blocked',1.2],['divider',2.4]]) {
        const object = await load(kits[id].parts[part]);
        object.position.set(x,0,0);
        hardware.add(object);
      }
      if (kits[id].endMark) {
        const wall = await load(kits[id].parts.wall);
        const mark = await load(kits[id].endMark);
        const plaque = new THREE.Group();
        plaque.add(wall,mark);
        plaque.rotation.y = Math.PI;
        plaque.position.set(4.58,0,.04);
        hardware.add(plaque);
      }
      const hardwareView = label('figure','');
      hardwareView.append(label('figcaption', kits[id].endMark
        ? 'Lid, stop, divider and category stamp' : 'Lid, shelf stop and divider'),
      snapshot(hardware,535,476,kits[id].endMark ? 89 : 115,
        new THREE.Vector3(kits[id].endMark ? 2.32 : 1.7,.40,.37),false,[2,7,8]));
      grid.append(hardwareView);
      row.append(grid);
      section.append(row);
    }
  }

  async function showRooms() {
    const section = document.querySelector('#rooms');
    const scenes = [
      ['farmhouse_kitchen','fridge','Farmer Dot’s farmhouse', [3.8,1.13,2.18],[4.55,13.65,8.4]],
      ['depot','crate','Captain Comb’s loading bay', [2.5,.63,3.26],[4.3,14.0,8.8]],
    ];
    for (const [set,kit,name,focus,angle] of scenes) {
      if (!manifest.sets[set]) continue;
      const scene = await load(manifest.sets[set]);
      const box = await stockedFixture(kit);
      box.position.set(1.45,0,1.36);
      scene.add(box);
      const figure = label('figure','');
      figure.append(label('figcaption',name),snapshot(scene,1420,1040,65,
        new THREE.Vector3(...focus),false,angle));
      section.append(figure);
    }
  }

  async function showHosts() {
    const section = document.querySelector('#hosts');
    const row = label('article','');
    row.className = 'views';
    for (const [id,name,role] of [
      ['farmer_dot','Farmer Dot','Dairy Dunes farmer'],
      ['captain_comb','Captain Comb','Snack Haul harbour master'],
    ]) {
      if (!manifest.hosts[id]) continue;
      const figure = label('figure','');
      const portrait = document.createElement('img');
      portrait.src = new URL(manifest.hosts[id],assetRoot);
      portrait.width = portrait.height = 320;
      portrait.alt = `${name}, ${role}`;
      await portrait.decode();
      figure.append(label('figcaption',`${name} · ${role}`),portrait);
      row.append(figure);
    }
    section.append(row);
  }

  const drivers = {
    corgi_on_the_cob: 'Corgi-on-the-Cob', belgian_waffle: 'Belgian Waffle',
    bark_b_q: 'Bark-B-Q', booklava: 'Booklava',
  };

  async function showFigures() {
    const section = document.querySelector('#figures');
    const row = label('article', '');
    row.className = 'views';
    for (const [id, file] of Object.entries(manifest.figurines ?? {})) {
      const figure = label('figure', '');
      figure.append(label('figcaption', drivers[id]));
      const model = await load(file);
      // Faces are built toward +Z, near the front of the table.
      model.rotation.y = Math.PI / 7;
      figure.append(snapshot(model, 333, 373, 133, new THREE.Vector3(0, 1, 0)));
      row.append(figure);
    }
    section.append(row);
    const portrait = label('figure', '');
    portrait.append(label('figcaption', 'Mabel Crumb · Shared Bakery Hills portrait'));
    const image = document.createElement('img');
    image.src = new URL(manifest.hosts.mabel, assetRoot);
    image.width = image.height = 270;
    image.alt = 'Mabel Crumb in three-quarter view';
    await image.decode();
    portrait.append(image);
    section.append(portrait);
  }

  async function showDesign() {
    const section = document.querySelector('#design');
    const V = (...coords) => new THREE.Vector3(...coords);
    function output(id, model, width, height, scale, target, transparent = false, angle) {
      const canvas = snapshot(model, width, height, scale, target, transparent, angle);
      canvas.id = id;
      section.append(canvas);
    }
    const closed = await bento([4, 4, 1]);
    const lid = await load(manifest.containers.bento.parts.lid);
    lid.scale.set(4.16,1,4.16);
    lid.position.set(-.08,1,-.08);
    closed.add(lid);
    output('closed-bento', closed, 740, 475, 114, V(2,.52,2), true);

    const demo = {
      fit: { floor: '#b9d3a8', ink: '#4a8249', x: 0, z: 2 },
      blocked: { floor: '#f4ac9b', ink: '#9d4337', x: 0, z: 1, height: .99 },
      rule: { floor: '#f8dfa1', ink: '#8b581c', x: 0, z: 0 },
    };
    function tileMarker(style, x, z) {
      const group = new THREE.Group();
      group.position.set(x + .5, .102 + (style.height ?? 0), z + .5);
      function paint(geometry, position, color, angle = 0) {
        const mark = new THREE.Mesh(geometry,
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .89 }));
        mark.position.set(...position);
        mark.rotation.y = angle;
        group.add(mark);
      }
      paint(new THREE.BoxGeometry(.94,.009,.94), [0,0,0],style.floor);
      if (style === demo.fit) {
        for (const a of [-.30,-.10,.10,.30]) {
          for (const b of [-.30,-.10,.10,.30]) {
            paint(new THREE.CylinderGeometry(.033,.033,.005,8),[a,.008,b],style.ink);
          }
        }
      } else if (style === demo.blocked) {
        for (let i = -4; i <= 4; i++) {
          const shift = i * .10;
          paint(new THREE.BoxGeometry(Math.SQRT2*(.89-Math.abs(2*shift)),.003,.026),
            [shift,.008,-shift],style.ink,-Math.PI/4);
        }
      } else {
        for (const a of [-.33,-.11,.11,.33]) {
          for (const b of [-.24,0,.24]) {
            paint(new THREE.BoxGeometry(.128,.003,.028),[a,.008,b],style.ink);
          }
        }
      }
      return group;
    }
    for (const state of ['ready', 'empty', 'daily', 'complete', ...Object.keys(demo)]) {
      const room = await load(manifest.sets.bakery_table);
      const bentoModel = await bento([4, state === 'daily' ? 4 : 3, 1]);
      const arrangement = [['onigiri',3,0],['onigiri_b',3,1],['sandwich',0,1],['cheese',2,1]];
      if (state === 'complete') arrangement.push(['banana',0,2], ['cheese_b',2,0], ['onigiri',3,2]);
      if (['ready','complete'].includes(state) || Object.hasOwn(demo, state)) {
        for (const [id,x,z] of arrangement) {
          const object = await load(models[id].file);
          object.position.set(x,0,z);
          bentoModel.add(object);
        }
      }
      if (Object.hasOwn(demo,state)) {
        const style = demo[state];
        for (let i = 0; i < 3; i++) bentoModel.add(tileMarker(style,style.x+i,style.z));
        const held = await load(models.banana.file);
        held.position.set(style.x - .14, 2.4, style.z - .25);
        bentoModel.add(held);
      }
      bentoModel.position.set(2, 0, 2);
      room.add(bentoModel);
      output(`level-${state}`, room, 840, 940, 97, V(4,.56,3.52));
    }

    for (const id of ['croissant','banana','onigiri','cheese_b','muffin','apple_b']) {
      const object = await load(models[id].file);
      const [w,d,h] = models[id].cells;
      output(`tray-${id}`, object, 340, 240, Math.min(147, 270/Math.max(w, d)),
        V(w/2,h/2,d/2), true);
    }

    // The screen composition uses these proof-only boards. The M4 playable
    // shelf has its own later asset contract.
    const shelf = new THREE.Group();
    const board = (size, at, color) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size),
        new THREE.MeshStandardMaterial({ color, roughness: .78 }));
      mesh.position.set(...at);
      shelf.add(mesh);
    };
    board([7.8,.22,1.8],[0,.18,0],'#bd8a57');
    board([7.8,.10,1.72],[0,.33,0],'#e4bc8c');
    board([7.8,.20,1.37],[0,2.50,-.22],'#be8b5c');
    board([7.8,.09,1.30],[0,2.62,-.22],'#e4bc8c');
    board([8.20,4.84,.16],[0,2.35,-.91],'#e7cda9');
    for (let index=0; index<8; index++) {
      board([.042,4.80,.06],[-3.5+index,2.35,-.81],'#dcc199');
    }
    for (const [index,file] of Object.values(manifest.figurines).entries()) {
      const figure = await load(file);
      figure.position.set(-2.73+index*1.82,.36,.05);
      figure.rotation.y = .65;
      shelf.add(figure);
    }
    for (const [index,id] of ['bento','bento_small','lunchbox'].entries()) {
      const box = await bento([3,3,1],id);
      const cap = await load(manifest.containers[id].parts.lid);
      cap.scale.set(3.16,1,3.16);
      cap.position.set(-.08,1,-.08);
      box.add(cap);
      box.scale.setScalar(.52);
      box.position.set(-3.54+index*2.68,2.68,-.48);
      shelf.add(box);
    }
    output('home-shelf', shelf, 870, 640, 93, V(0,2.32,0), true, [2.8,4.3,12]);
  }

  async function showShelf() {
    const section = document.querySelector('#cozy-shelf');
    const shelfData = manifest.shelf;
    if (!shelfData) return;
    const preview = label('article','');
    preview.className = 'views';
    const empty = await load(manifest.sets.shelf);
    const filled = empty.clone();
    const add = async (file,location,turn) => {
      const model = await load(file);
      model.position.set(...location);
      model.rotation.y = turn;
      filled.add(model);
    };
    const trophies = Object.values(shelfData.trophies);
    for (const [i, entry] of trophies.entries()) await add(entry.file,shelfData.slots.trophies[i],.10);
    for (const [i, file] of Object.values(manifest.figurines).entries()) {
      await add(file,shelfData.slots.figurines[i],.20);
    }
    for (const [model,name] of [[empty,'Empty shelf · 16 mounts'],[filled,'Filled shelf · 12 trophies and four drivers']]) {
      const figure = label('figure','');
      figure.append(label('figcaption',name),snapshot(model,965,777,63,
        new THREE.Vector3(0,3.5,.05),false,[3.3,5.4,15]));
      preview.append(figure);
    }
    section.append(preview);
    const row = label('article','');
    row.className = 'views';
    for (const [index,entry] of trophies.entries()) {
      const model = await load(entry.file);
      const figure = label('figure','');
      figure.append(label('figcaption',`${String(index+1).padStart(2,'0')} · ${entry.name}`),
        snapshot(model,288,275,226,new THREE.Vector3(0,.38,0),false,[3.5,5,8]));
      row.append(figure);
    }
    section.append(row);
  }

  async function showSecrets() {
    const section = document.querySelector('#secrets');
    if (!manifest.secrets) return;
    const entries = [...Object.values(manifest.secrets.items),
      { ...manifest.secrets.box,name:'The Secret Box' }];
    for (const entry of entries) {
      const row = label('article','');
      row.append(label('h2',entry.name));
      row.append(label('p',entry.world ? `World ${entry.world} · One-cell keepsake` : 'Two-cell gift box'));
      const views = label('div','');
      views.className = 'views';
      const [w,d,h] = entry.cells;
      for (const [i,name] of poses.entries()) {
        const piece = await load(entry.file);
        const group = new THREE.Group();
        group.add(piece);
        if (i===1) group.rotation.y=Math.PI/2;
        if (i===2) {
          piece.rotation.z=Math.PI/2;
          piece.position.x=h;
        }
        group.add(cellOutline({ cells:i===2 ? [h,d,w] : entry.cells }));
        const center = new THREE.Vector3(w/2,h/2,d/2).applyEuler(group.rotation);
        const figure=label('figure','');
        figure.append(label('figcaption',name),
          snapshot(group,490,425,entry.world ? 200 : 115,center,false,[4,8,6]));
        views.append(figure);
      }
      row.append(views);
      section.append(row);
    }
  }

  function recolourBento(model, palette) {
    const remap = palette.vertexColors.remap;
    const choices = palette.vertexColors.containerSwatches.bento.map((id) => {
      const source = new THREE.Color(id);
      return { source, target:new THREE.Color(remap[id]), norm:source.r**2+source.g**2+source.b**2 };
    });
    model.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.geometry = mesh.geometry.clone();
      const colors = mesh.geometry.getAttribute('color');
      const result = new Float32Array(colors.count*colors.itemSize);
      for (let i=0; i<colors.count; i++) {
        const rgb = [colors.getX(i),colors.getY(i),colors.getZ(i)];
        let best, distance=Infinity, shade=1;
        for (const {source,target,norm} of choices) {
          const level = Math.max(.385,Math.min(1.006,(rgb[0]*source.r+rgb[1]*source.g+rgb[2]*source.b)/norm));
          const error=(rgb[0]-source.r*level)**2+(rgb[1]-source.g*level)**2+(rgb[2]-source.b*level)**2;
          if (error < distance) { best=target; distance=error; shade=level; }
        }
        const n=i*colors.itemSize;
        result.set(distance < .012 ? [best.r*shade,best.g*shade,best.b*shade] : rgb,n);
        if (colors.itemSize===4) result[n+3]=colors.getW(i);
      }
      mesh.geometry.setAttribute('color',new THREE.BufferAttribute(result,colors.itemSize));
    });
  }

  async function showThemes() {
    const section=document.querySelector('#themes');
    for (const file of Object.values(manifest.themes ?? {})) {
      const response=await fetch(new URL(file,assetRoot));
      if (!response.ok) throw new Error(`Theme palette HTTP ${response.status}`);
      const theme=await response.json();
      const row=label('article','');
      row.append(label('h2',theme.name),label('p',`Unlocks at ${theme.unlockStars} stars`));
      const room=await load(theme.set);
      const box=await bento(sizes[1]);
      recolourBento(box,theme);
      for (const [id,x,z] of placements[4]) {
        const prop=await load(models[id].file);
        prop.position.set(x,0,z);
        box.add(prop);
      }
      box.position.set(2,0,2);
      room.add(box);
      row.append(snapshot(room,950,579,67,new THREE.Vector3(4,1,3.25),false,[4.7,10,6.15]));
      const tokens=label('div','');
      tokens.className='theme-tokens';
      for (const [token,name] of [['--np-paper','Panel'],['--np-gold','Button'],['--np-cell','Tray cell']]) {
        const swatch=label('span',name);
        const isButton=token==='--np-gold';
        swatch.style.backgroundColor=theme.ui[token];
        swatch.style.color=theme.ui[isButton ? '--np-button-ink' : '--np-ink'];
        swatch.style.borderColor=theme.ui['--np-line'];
        tokens.append(swatch);
      }
      row.append(tokens);
      section.append(row);
    }
  }

  const fullLoops = ['music_world1','music_world2','music_world3','music_menu'];
  const m4Cues = new Set([...fullLoops,'star_1','star_2','star_3','secret_found','unlock']);
  const cueTitles = {
    music_world1:'Morning on the Maple Counter', music_world2:'Dairy Dunes Window',
    music_world3:'Last Crate at the Depot', music_menu:'My Cozy Shelf',
    star_1:'One star', star_2:'Two stars', star_3:'Three stars', secret_found:'Secret found', unlock:'Unlock',
  };
  function showAudio(sectionId = 'audio') {
    const section = document.querySelector(`#${sectionId}`);
    for (const [name, files] of Object.entries(manifest.audio)) {
      if (m4Cues.has(name) !== (sectionId === 'music')) continue;
      const row = label('div', '');
      row.className = 'sound-row';
      row.append(label('h2', cueTitles[name] ?? name.replaceAll('_', ' ')));
      for (const file of [files].flat()) {
        const player = document.createElement('audio');
        player.src = new URL(file, assetRoot);
        player.controls = true;
        player.preload = 'none';
        player.loop = fullLoops.includes(name);
        player.setAttribute('aria-label', file.split('/').at(-1));
        row.append(player);
      }
      section.append(row);
    }
  }

  const sheet = params.get('sheet');
  const sections = { props: showProps, containers: showBentos, bakery: showSet,
    figures: showFigures, audio: showAudio, design: showDesign,
    kits: showM3Kits, rooms: showRooms, hosts: showHosts, 'cozy-shelf':showShelf,
    secrets:showSecrets, themes:showThemes, music:() => showAudio('music') };
  const worlds = world === 4 ? ['cozy-shelf','secrets','themes','music'] :
    world === 1 ? ['props','containers','bakery','figures','audio'] : ['props','kits','rooms','hosts'];
  for (const link of document.querySelectorAll('nav a[data-section]')) {
    link.hidden = !worlds.includes(link.dataset.section);
  }
  for (const [id, render] of Object.entries(sections)) {
    if (sheet === id || (!sheet && worlds.includes(id))) await render();
    else document.querySelector(`#${id}`).hidden = true;
  }
  if (sheet) document.querySelector('nav').hidden = true;
  document.documentElement.dataset.ready = 'true';
}

if (typeof document !== 'undefined') {
  gallery().catch((error) => {
    document.querySelector('#error').textContent = error.message;
    document.documentElement.dataset.ready = 'error';
    throw error;
  });
}

async function writeSheets(destination, mode) {
  const design = mode === '--design';
  const { createServer } = await import('node:http');
  const { mkdir, mkdtemp, readFile, rm, writeFile } = await import('node:fs/promises');
  const { createRequire } = await import('node:module');
  const { resolve, join, sep } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const { once } = await import('node:events');
  const { tmpdir } = await import('node:os');
  const { execFileSync } = await import('node:child_process');
  const website = fileURLToPath(new URL('../../../../', import.meta.url));
  const require = createRequire(join(process.env.PLAYWRIGHT_HOME ?? website, 'package.json'));
  const { chromium } = require('playwright');
  const types = { html: 'text/html', mjs: 'text/javascript', js: 'text/javascript',
    json: 'application/json', glb: 'model/gltf-binary', css: 'text/css', woff2: 'font/woff2', ogg: 'audio/ogg' };
  const server = createServer(async (request, response) => {
    const path = resolve(website, '.' + new URL(request.url, 'http://localhost').pathname);
    try {
      if (!path.startsWith(website.endsWith(sep) ? website : website + sep)) throw new Error('Outside website');
      const body = await readFile(path);
      response.writeHead(200, { 'Content-Type': types[path.split('.').at(-1)] ?? 'application/octet-stream' });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    await mkdir(destination, { recursive: true });
    browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const jobs = design ? [['design', null, 1024]] : mode === '--m4' ? [
      ['cozy-shelf','sheet_cozy_shelf.png',2050,4],
      ['secrets','sheet_secrets.png',1620,4],
      ['themes','sheet_theme_palettes.png',1050,4],
    ] : mode === '--m3' ? [
      ['props', 'sheet_world2_props.png', 2620, 2],
      ['props', 'sheet_world3_props.png', 2620, 3],
      ['kits', 'sheet_containers.png', 2350, 2],
      ['rooms', 'sheet_sets.png', 1540, 2],
      ['hosts', 'sheet_hosts.png', 820, 2],
    ] : [
      ['props', 'sheet_props.png', 2250],
      ['containers', 'sheet_container.png', 1500],
      ['figures', 'sheet_figurines.png', 1520],
      ['bakery', 'sheet_set.png', 1520],
    ];
    for (const [sheet, file, width, world = 1] of jobs) {
      const page = await browser.newPage({ viewport: { width, height: 980 } });
      await page.goto(`http://127.0.0.1:${server.address().port}/play/labs/neat-pack/dev/gallery.html?sheet=${sheet}&world=${world}`);
      await page.waitForFunction(() => document.documentElement.dataset.ready);
      if (await page.locator('html').getAttribute('data-ready') !== 'true') {
        throw new Error(await page.locator('#error').textContent());
      }
      await page.evaluate(() => document.fonts.ready);
      if (design) {
        for (const canvas of await page.locator('#design canvas').all()) {
          const { id, encoded } = await canvas.evaluate((surface) => ({
            id: surface.id, encoded: surface.toDataURL().split(',')[1],
          }));
          await writeFile(join(destination, `${id}.png`), Buffer.from(encoded, 'base64'));
        }
        await page.close();
        continue;
      }
      const staging = await mkdtemp(join(tmpdir(), 'neat-pack-sheet-'));
      try {
        // Capture one row at a time to avoid Chromium's maximum screenshot height.
        const rows = await page.locator('header, main > section:not([hidden]) > h2, ' +
          'main > section:not([hidden]) > p, article, main > section:not([hidden]) > figure, ' +
          'main > section:not([hidden]) > canvas').all();
        const tiles = [];
        for (const [index, row] of rows.entries()) {
          const tile = join(staging, `${index}.png`);
          await row.screenshot({ path: tile });
          tiles.push(tile);
        }
        execFileSync('magick', [...tiles, '-background', '#fff8ee', '-gravity', 'northwest',
          '-splice', '0x22', '-append', '-gravity', 'center', '-bordercolor', '#fff8ee',
          '-border', '40x24', join(destination, file)]);
      } finally {
        await rm(staging, { recursive: true });
      }
      await page.close();
      console.log(file);
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

if (typeof process !== 'undefined' && process.argv[1] &&
    new URL(import.meta.url).pathname === process.argv[1]) {
  if (process.argv.length < 3 || process.argv.length > 4 ||
      (process.argv[3] && !['--design','--m3','--m4'].includes(process.argv[3]))) {
    throw new Error('Usage: node gallery.mjs OUTPUT_DIRECTORY [--design|--m3|--m4]');
  }
  await writeSheets(process.argv[2], process.argv[3]);
}
