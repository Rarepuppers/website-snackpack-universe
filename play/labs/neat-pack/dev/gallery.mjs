const assetRoot = new URL('../assets/', import.meta.url);

export function readGLB(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 ||
      view.getUint32(8, true) !== buffer.byteLength ||
      view.getUint32(16, true) !== 0x4e4f534a) throw new Error('Invalid glTF 2.0 GLB header');
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
  const binHeader = 20 + jsonLength;
  if (view.getUint32(binHeader + 4, true) !== 0x004e4942 ||
      binHeader + 8 + view.getUint32(binHeader, true) !== buffer.byteLength) {
    throw new Error('Expected one embedded binary GLB chunk');
  }
  const components = {
    5121: [Uint8Array, 255], 5123: [Uint16Array, 65535],
    5125: [Uint32Array, 4294967295], 5126: [Float32Array, 1],
  };
  function accessor(id) {
    const a = json.accessors[id];
    const packed = json.bufferViews[a.bufferView];
    const [ArrayType, limit] = components[a.componentType];
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    if (!size || a.sparse || packed.buffer !== 0 ||
        (packed.byteStride && packed.byteStride !== size * ArrayType.BYTES_PER_ELEMENT)) {
      throw new Error('Expected a tightly packed dense accessor');
    }
    const data = new ArrayType(buffer, binHeader + 8 + (packed.byteOffset ?? 0) + (a.byteOffset ?? 0),
      a.count * size);
    return { data, size, limit, normalized: !!a.normalized };
  }
  return { json, accessor };
}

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

async function gallery() {
  const THREE = await import('../vendor/three.module.min.js');
  const response = await fetch(new URL('manifest.json', assetRoot));
  if (!response.ok) throw new Error(`Manifest HTTP ${response.status}`);
  const manifest = await response.json();
  const models = Object.fromEntries(Object.entries(manifest.models).flatMap(([id, entry]) => [
    [id, entry], ...entry.variants.map((file) => [file.split('/').at(-1).replace('.glb', ''), { ...entry, file }]),
  ]));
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
    const { parts } = manifest.containers[id];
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
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        add('wall', x, y, 0);
        add('wall', x + 1, y, depth, 2);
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
    for (const [id, item] of Object.entries(models)) {
      const row = label('article', '');
      row.append(label('h2', displayNames[id]));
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
        figure.append(small, snapshot(group, 695, 674, 210, focus));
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

  function showAudio() {
    const section = document.querySelector('#audio');
    for (const [name, files] of Object.entries(manifest.audio)) {
      const row = label('div', '');
      row.className = 'sound-row';
      row.append(label('h2', name.replaceAll('_', ' ')));
      for (const file of [files].flat()) {
        const player = document.createElement('audio');
        player.src = new URL(file, assetRoot);
        player.controls = true;
        player.preload = 'none';
        player.setAttribute('aria-label', file.split('/').at(-1));
        row.append(player);
      }
      section.append(row);
    }
  }

  const sheet = new URLSearchParams(location.search).get('sheet');
  const sections = { props: showProps, containers: showBentos, bakery: showSet,
    figures: showFigures, audio: showAudio, design: showDesign };
  if (!sheet) delete sections.design;
  for (const [id, render] of Object.entries(sections)) {
    if (!sheet || sheet === id) await render();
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

async function writeSheets(destination, design) {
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
    json: 'application/json', glb: 'model/gltf-binary', css: 'text/css', woff2: 'font/woff2' };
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
    const jobs = design ? [['design', null, 1024]] : [
      ['props', 'sheet_props.png', 2250],
      ['containers', 'sheet_container.png', 1500],
      ['figures', 'sheet_figurines.png', 1520],
      ['bakery', 'sheet_set.png', 1520],
    ];
    for (const [sheet, file, width] of jobs) {
      const page = await browser.newPage({ viewport: { width, height: 980 } });
      await page.goto(`http://127.0.0.1:${server.address().port}/play/labs/neat-pack/dev/gallery.html?sheet=${sheet}`);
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
      (process.argv[3] && process.argv[3] !== '--design')) {
    throw new Error('Usage: node gallery.mjs OUTPUT_DIRECTORY [--design]');
  }
  await writeSheets(process.argv[2], process.argv[3] === '--design');
}
