/* Browse dev/gallery.html through an HTTP server, or render all three proof sheets:
 * PLAYWRIGHT_HOME=/path/to/website-checkout node play/labs/tabletop-hole/dev/gallery.mjs /path/to/proof/a
 */
if (typeof window === "undefined") await captureProofs();
else await renderGallery();

async function renderGallery() {
  const THREE = await import("../vendor/three.module.min.js");
  const { View } = await import("../render3d.js");
  const { GLTFLoader } = await import("../vendor/loaders/GLTFLoader.js");
  const manifest = await fetch("../models.json").then(response => response.json());
  const query = new URLSearchParams(location.search);
  const diorama = query.has("diorama");
  const townProof = query.has("town");
  const skinProof = query.has("skins");
  const group = query.get("group");
  if (group || townProof) document.querySelector("header p").textContent = "Tabletop Hole / Bakery Hills / Batch B";
  if (skinProof) document.querySelector("header p").textContent = "Tabletop Hole / Launch identity / Batch D";
  const canvas = Object.assign(document.createElement("canvas"), { width: 540, height: 430 });
  // Give the proof-only crumbs the same fitting and baking path used by the shipped crumb.
  const variants = ["crumb_b", "crumb_c"];
  const originalFetch = window.fetch;
  for (const type of variants) window.TabletopHole.PROPS[type] = window.TabletopHole.PROPS.crumb;
  window.fetch = (resource, options) => {
    if (String(resource) !== new URL("../models.json", import.meta.url).href) return originalFetch(resource, options);
    const models = { ...manifest.models };
    for (const type of variants) models[type] = { file: manifest.proof[type], groundY: 0 };
    return Promise.resolve(Response.json({ models }));
  };
  const view = new View(canvas, "mid");
  window.fetch = originalFetch;
  await view.modelsReady;

  const { scene, renderer, sun } = view;
  scene.background.set("#e2bf8f");
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshLambertMaterial({ color: "#e2bf8f" }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  function prop(type, x, z, rotation = 0, tint = "#ffffff") {
    const geometry = view.models[type];
    if (!geometry) throw new Error(`The game loader did not load ${type}`);
    const object = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
      vertexColors: true, color: tint,
    }));
    object.position.set(x, 0, z);
    object.rotation.y = rotation;
    object.castShadow = true;
    scene.add(object);
    return object;
  }

  if (skinProof) {
    document.querySelector("h1").textContent = "Googly rim in game light";
    const grid = document.querySelector("section");
    grid.classList.add("skin-proof");
    scene.fog = null;
    ground.geometry.dispose();
    ground.geometry = new THREE.RingGeometry(1,16,64);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1,.82,.5,48,1,true),
      new THREE.MeshLambertMaterial({color:"#1d120b",side:THREE.BackSide}));
    wall.position.y = -.25;
    const pit = new THREE.Mesh(new THREE.CircleGeometry(.83,48),
      new THREE.MeshBasicMaterial({color:"#120a07",side:THREE.DoubleSide}));
    pit.rotation.x = -Math.PI/2;
    pit.position.y = -.495;
    scene.add(wall,pit);
    const camera = new THREE.OrthographicCamera(-1.45,1.45,1.45,-1.45,.1,50);
    camera.position.set(.48,3.2,1.50);
    camera.lookAt(0,.055,0);
    renderer.setPixelRatio(1);
    renderer.setSize(252,252,false);
    const loader = new GLTFLoader();
    for (const [id,entry] of Object.entries(manifest.skins)) {
      const { scene: model } = await loader.loadAsync(new URL(`../${entry.model}`,import.meta.url).href);
      for (const node of ["eye_l","eye_r","brow_l","brow_r","lip"]) {
        if (!model.getObjectByName(node)) throw new Error(`${id} is missing its ${node} node`);
      }
      scene.add(model);
      renderer.render(scene,camera);
      const card = document.createElement("article");
      const label = id === "golden" ? "Golden Vortex" : id[0].toUpperCase()+id.slice(1);
      const title = Object.assign(document.createElement("h2"),{textContent:label});
      const previews = Object.assign(document.createElement("div"),{className:"skin-samples"});
      for (const [src,name,size] of [
        [canvas.toDataURL(),"GLB",184],
        [new URL(`../${entry.icon}`,import.meta.url).href,"Icon",64],
      ]) {
        const figure = document.createElement("figure");
        const image = Object.assign(document.createElement("img"),{src,width:size,height:size,alt:`${label} ${name}`});
        await image.decode();
        figure.append(image,Object.assign(document.createElement("figcaption"),{textContent:name}));
        previews.append(figure);
      }
      card.append(title,previews);
      grid.append(card);
      scene.remove(model);
    }
    document.querySelector("#note").textContent = "Each GLB uses a 1-unit opening and separate eyes, brows and lip.";
  } else if (townProof) {
    const { loadWorld, placeMiniature } = await import("./world1-proof.mjs");
    const assets = await loadWorld(manifest);
    document.querySelector("h1").textContent = "Bakery Hills in miniature";
    document.querySelector("section").remove();
    canvas.id = "scene";
    document.querySelector("main").insertBefore(canvas, document.querySelector("#note"));
    const width = canvas.clientWidth;
    const height = Math.round(width*.82);
    renderer.setPixelRatio(1);
    renderer.setSize(width,height,false);
    renderer.shadowMap.enabled = true;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-30,right:30,bottom:-30,top:30,far:120});
    sun.shadow.camera.updateProjectionMatrix();
    sun.position.set(-21,48,23);
    scene.remove(ground);
    scene.background.set("#e9e1ce");
    scene.fog = null;
    placeMiniature(scene,assets);
    const TH = window.TabletopHole;
    const level = TH.LEVELS[2];
    for (const [type,x,z,yaw] of level.town.pieces) {
      prop(type,x,z,-yaw,type === "cottage" ? "#fff4e0" : undefined);
    }
    for (const [type,x,z,yaw] of level.pieces) {
      const object = prop(type,x*.35-7, z*.35+1.55,-yaw,type === "mug" ? "#a8d8f0" : undefined);
      object.scale.setScalar(.35);
      object.position.y = .59;
    }
    const camera = new THREE.PerspectiveCamera(42,width/height,.1,190);
    camera.position.set(0,61,25.62);
    camera.lookAt(0,0,-3.66);
    renderer.render(scene,camera);
    document.querySelector("#note").textContent =
      "The cutaway bakery, counter, pond and wooden tableau seen from the prototype’s camera pitch.";
    const legend = document.createElement("section");
    legend.setAttribute("aria-label","Driver figurines");
    for (const [id,name] of [
      ["figurine_corgi","Corgi-on-the-Cob"], ["figurine_barkbq","Bark-B-Q"],
      ["figurine_waffle","Belgian Waffle"], ["figurine_booklava","Booklava"],
    ]) {
      const plate = Object.assign(document.createElement("figure"),{ className:"figurine" });
      const preview = document.createElement("canvas");
      preview.width = 520;
      preview.height = 360;
      const itemScene = new THREE.Scene();
      itemScene.background = new THREE.Color("#e2bf8f");
      itemScene.add(new THREE.HemisphereLight("#fff6e8","#b08a5a",1.6));
      const key = new THREE.DirectionalLight("#fff2dc",1.9);
      key.position.set(-4,10,6);
      itemScene.add(key,assets[id]);
      const portrait = new THREE.OrthographicCamera(-1.10,1.10,.76,-.76,.1,40);
      portrait.position.set(1.4,1.55,3);
      portrait.lookAt(0,.58,0);
      const sample = new THREE.WebGLRenderer({ canvas:preview, antialias:true });
      sample.setSize(520,360,false);
      sample.render(itemScene,portrait);
      plate.append(Object.assign(document.createElement("img"),{ alt:name, src:preview.toDataURL() }),
        Object.assign(document.createElement("figcaption"),{textContent:name}));
      sample.dispose();
      sample.forceContextLoss();
      legend.append(plate);
    }
    document.querySelector("main").append(legend);
  } else if (diorama) {
    document.querySelector("h1").textContent = "Mabel Crumb’s bakery";
    document.querySelector("section").remove();
    canvas.id = "scene";
    document.querySelector("main").insertBefore(canvas, document.querySelector("#note"));
    renderer.setPixelRatio(1);
    const width = canvas.clientWidth;
    const height = Math.round(width*.81);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, bottom: -17, top: 17, far: 65 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.position.set(-8, 19, 8);
    ground.geometry.dispose();
    ground.geometry = new THREE.PlaneGeometry(9, 14);
    const backdrop = await new GLTFLoader().loadAsync(new URL(`../${manifest.proof.counter_bakery}`, import.meta.url).href);
    backdrop.scene.traverse(object => {
      if (object.isMesh) object.castShadow = object.receiveShadow = true;
    });
    scene.add(backdrop.scene);
    scene.background.set("#f4e2ca");
    scene.fog = null;
    for (let i = -3; i <= 3; i++) {
      const seam = new THREE.Mesh(new THREE.PlaneGeometry(.019, 14), new THREE.MeshLambertMaterial({ color: "#cf9f6a" }));
      seam.rotation.x = -Math.PI / 2;
      seam.position.set(i*1.22+.38, .002, 0);
      seam.receiveShadow = true;
      scene.add(seam);
    }
    for (const [type, x, z, yaw, tint] of [
      ["toaster", 1.65,-5.21,.12],["mug",-2.25,-4.16,-.25,"#a8d8f0"],["mug",2.95,-3.19,.48,"#f7a8c4"],
      ["soda",-2.65,-1.51,.08],["soda",-3.26,-1.67,-.09],
      ["cookie",-1.51,.23,.4],["cookie",-.87,.48,1.1],["cookie",-1.65,.92,-1.1],["cookie",1.84,-3.07,.7],
      ["strawberry",1.46,-2.97,-.81],["strawberry",1.68,-2.77,.6],["strawberry",1.38,-2.60,.4],
      ["strawberry",-2.06,1.73,1.6],["strawberry",-2.31,1.82,.8],["strawberry",-2.11,2.10,2],
    ]) prop(type,x,z,yaw,tint);
    for (let i = 0; i < 24; i++) {
      prop(["crumb", ...variants][i%3], -.55+.095*i+.22*Math.cos(i*2.4), .83+.18*i+.26*Math.sin(i*1.6), i*2.4);
    }
    const camera = new THREE.PerspectiveCamera(42, width/height, .1, 100);
    const cameraHeight = 25;
    camera.position.set(1.32, cameraHeight, .65+cameraHeight*.42);
    camera.lookAt(1.32, 0, .65-cameraHeight*.06);
    renderer.render(scene, camera);
    document.querySelector("#note").textContent = "Camera pitch matches the prototype. The maple play surface is 9 × 14 units.";
  } else {
    renderer.setPixelRatio(1);
    const camera = new THREE.OrthographicCamera();
    camera.position.set(0, 10, 4.2);
    camera.lookAt(0, 0, -.60);
    const TH = window.TabletopHole;
    const labels = [
      ["crumb", "Crumb", 125], ["crumb_b", "Crumb B", 125], ["crumb_c", "Crumb C", 220],
      ["strawberry", "Strawberry", 220], ["cookie", "Chocolate-chip cookie", 390],
      ["soda", "Fizzy red soda", 390], ["mug", "Diner mug", 515, true], ["toaster", "Two-slot toaster", 965, true],
    ];
    const groups = {
      bakes: "crumb crumb_b crumb_c sprinkle chip blueberry sugar raspberry strawberry egg macaron cookie cupcake scone donut muffin croissant golden",
      counter: "soda jam cream mug butter teapot loaf cake bowl pin toaster",
      village: "flowers barrel crate lamp hay bench bush fence oak cottage windmill tuktuk",
    };
    const gameHeight = view.cameraHeight(TH.tierRadius(group === "village" ? 11 : group === "counter" ? 4 : 0));
    const pxPerUnit = 860 / (Math.hypot(gameHeight, gameHeight*.42) * 2 * Math.tan(54*Math.PI/360));
    if (group) {
      if (!groups[group]) throw new Error(`Unknown proof group ${group}`);
      document.querySelector("h1").textContent = {
        bakes:"Bakes, berries and crumbs", counter:"Mabel’s counter props", village:"Bakery Hills town props",
      }[group];
      labels.length = 0;
      for (const id of groups[group].split(" ")) {
        const radius = view.models[id].boundingSphere.radius;
        const wide = radius*pxPerUnit*8 > 530;
        const frame = Math.max(107,Math.ceil(radius*pxPerUnit*8+22));
        labels.push([id,TH.PROPS[id].name + ({ crumb_b:" B",crumb_c:" C" }[id] || ""),frame,wide]);
      }
    }
    for (const [type, name, height, wide] of labels) {
      const tints = { mug:"#a8d8f0", macaron:"#f7a8c4", cupcake:"#fff3c4", bowl:"#7fb6e8",
        teapot:"#f29bb8", cottage:"#fff4e0", flowers:"#ff6f91", sprinkle:"#8be07a" };
      const object = prop(type,0,0,-.16,tints[type]);
      const card = document.createElement("article");
      if (wide) card.classList.add("wide");
      const title = Object.assign(document.createElement("h2"), { textContent: name });
      const previews = Object.assign(document.createElement("div"), { className: "previews" });
      card.append(title, previews);
      document.querySelector("section").append(card);
      for (const [zoom, label] of [[1, "Game size"], [4, "4× detail"]]) {
        const figure = document.createElement("figure");
        previews.append(figure);
        const pixels = figure.clientWidth;
        renderer.setSize(pixels, height, false);
        const width = pixels / (zoom*pxPerUnit);
        const visibleHeight = height / (zoom*pxPerUnit);
        Object.assign(camera, { left: -width/2, right: width/2, top: visibleHeight/2, bottom: -visibleHeight/2, near: .01, far: 60 });
        const center = object.geometry.boundingSphere.center.y;
        camera.position.set(0, 10+center, 4.8);
        camera.lookAt(0, center, 0);
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        const image = Object.assign(document.createElement("img"), { src: canvas.toDataURL(), alt: `${name} at ${label.toLowerCase()}` });
        figure.append(image, Object.assign(document.createElement("figcaption"), { textContent: label }));
      }
      scene.remove(object);
      object.material.dispose();
    }
    document.querySelector("#note").textContent = "Geometry and lighting come from the game. Tintable pieces show a sample colour.";
  }
  document.documentElement.dataset.ready = "true";
}

async function captureProofs() {
  const { createRequire } = await import("node:module");
  const { readFile, mkdir } = await import("node:fs/promises");
  const { createServer } = await import("node:http");
  const path = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const assert = (await import("node:assert/strict")).default;
  const site = fileURLToPath(new URL("../../../../", import.meta.url));
  const require = createRequire(path.join(process.env.PLAYWRIGHT_HOME || site, "package.json"));
  const { chromium } = require("playwright");
  const out = path.resolve(process.argv[2] || "proof");
  const batchB = process.argv.includes("--batch-b");
  const batchD = process.argv.includes("--batch-d");
  const batchE = process.argv.includes("--batch-e");
  await mkdir(out, { recursive: true });
  const types = { ".html":"text/html", ".js":"text/javascript", ".mjs":"text/javascript", ".json":"application/json",
    ".css":"text/css", ".glb":"model/gltf-binary", ".png":"image/png", ".woff2":"font/woff2", ".ogg":"audio/ogg" };
  const server = createServer(async (request, response) => {
    try {
      const local = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
      const file = path.resolve(site, `.${local}`);
      if (!file.startsWith(path.resolve(site) + path.sep)) throw new Error("Outside the checkout");
      const body = await readFile(file);
      response.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0,"127.0.0.1",resolve));
  const base = `http://127.0.0.1:${server.address().port}/play/labs/tabletop-hole`;
  let browser;
  const errors = [];
  try {
    browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
    const open = async (file, viewport) => {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => {
        if (message.type() === "error" || /^model(s.json)? /.test(message.text())) errors.push(message.text());
      });
      await page.route(/cloudflareinsights|fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ status: 200, body: "" }));
      await page.goto(`${base}/${file}`);
      return page;
    };
    if (batchE) {
      const page = await open("dev/audio-preview.html",{width:780,height:900});
      await page.waitForSelector('[data-audio="bakery_hills"]');
      const clips = await page.evaluate(async () => {
        const manifest = await fetch("../models.json").then(res => res.json());
        const audioContext = new OfflineAudioContext(2,1,44100);
        const clips = [];
        for (const [group,files] of Object.entries(manifest.audio)) {
          for (const [id,file] of Object.entries(files)) {
            const bytes = await fetch(new URL(`../${file}`,location.href)).then(res => res.arrayBuffer());
            const decoded = await audioContext.decodeAudioData(bytes);
            clips.push({group,id,channels:decoded.numberOfChannels,seconds:decoded.duration,rate:decoded.sampleRate});
          }
        }
        return clips;
      });
      assert.equal(clips.length,19);
      assert.ok(clips.every(clip => clip.rate === 44100 && (clip.group === "music" ?
        clip.channels === 2 && clip.seconds >= 60 && clip.seconds <= 90 :
        clip.channels === 1 && clip.seconds > 0 && clip.seconds < 1.5)));
      await page.click('[data-audio="bakery_hills"]');
      await page.waitForFunction(() => {
        const audio = document.querySelector("audio");
        return audio.loop && !audio.paused && audio.currentTime > .12;
      });
      await page.click('[data-audio="swallow_small"]');
      await page.waitForFunction(() => {
        const audio = document.querySelector("audio");
        return !audio.loop && !audio.paused && audio.currentTime > .035;
      });
      await page.close();
      assert.deepEqual(errors,[]);
      console.log("Batch E browser proof: decoded 17 mono cues and 2 stereo loops; playback and loop toggle passed.");
      return;
    }
    const gallerySheets = batchD ? [["?skins","sheet_skins_game.png"]] : batchB ? [
      ["?group=bakes","sheet_bakes.png"],["?group=counter","sheet_counter.png"],
      ["?group=village","sheet_town_props.png"],["?town","sheet_town_diorama.png"],
    ] : [["", "sheet_props.png"], ["?diorama", "sheet_diorama.png"]];
    for (const [query, name] of gallerySheets) {
      const page = await open(`dev/gallery.html${query}`, { width: 1520, height: 1200 });
      await page.waitForSelector("html[data-ready=true]").catch(error => {
        throw new Error(`Gallery ${query || "default"}: ${errors.join(" | ") || error.message}`,{cause:error});
      });
      await page.screenshot({ path: path.join(out,name), fullPage:true });
      await page.close();
    }
    if (batchD) {
      assert.deepEqual(errors,[]);
      console.log(`Batch D skin proof: ${out}`);
      return;
    }
    if (batchB) {
      await captureWorld();
      assert.deepEqual(errors, []);
      console.log(`Batch B proof sheets: ${out}`);
      return;
    }
    async function captureWorld() {
      for (const [level,tier,file] of [
        [1,3,"level_1_breakfast.png"],[2,4,"level_2_wedding.png"],
        [3,7,"level_3_reveal.png"],[3,12,"level_3_town.png"],
      ]) {
        const phone = await open(`index.html?level=${level}&all=1&gfx=high`,{width:412,height:860});
        await phone.waitForFunction(() => window.__th?.game);
        const count = await phone.evaluate(async () => {
          await window.__th.view.modelsReady;
          const { installPreview } = await import("./dev/world1-proof.mjs");
          return installPreview();
        });
        assert.equal(count,39);
        await phone.click("#go");
        const state = await phone.evaluate(({ tier, level }) => {
          const { TH,game } = window.__th;
          const rand = TH.rng(7);
          const memory = {};
          while (game.status === "playing" && (game.hole.tier+1 < tier || (level === 3 && game.stage === 0))) {
            game.step(TH.botInput(game,"expert",rand,memory));
          }
          return { time:game.time,tier:game.hole.tier+1,stage:game.stage };
        },{tier,level});
        assert.ok(state.tier >= tier && (level < 3 || state.stage > 0), JSON.stringify(state));
        await phone.waitForTimeout(1200);
        await phone.screenshot({path:path.join(out,file),animations:"disabled"});
        console.log(`${file}: ${count} models, ${JSON.stringify(state)}`);
        await phone.close();
      }
    }
    const phone = await open("index.html?level=1&bot=expert&gfx=high",{width:412,height:860});
    await phone.waitForFunction(() => window.__th?.game);
    const loaded = await phone.evaluate(async () => {
      await window.__th.view.modelsReady;
      return Object.keys(window.__th.view.models).sort();
    });
    const expected = Object.keys(JSON.parse(await readFile(path.join(site,"play/labs/tabletop-hole/models.json"))).models).sort();
    assert.deepEqual(loaded, expected);
    const firstState = await phone.evaluate(() => ({ time:window.__th.game.time,tier:window.__th.game.hole.tier+1 }));
    assert.ok(firstState.time < 3 && firstState.tier === 1, JSON.stringify(firstState));
    const start = await phone.screenshot({ animations:"disabled" });
    await phone.waitForFunction(() => window.__th.game.time >= 30, { }, { timeout: 75000 });
    const laterState = await phone.evaluate(() => ({ time:window.__th.game.time,tier:window.__th.game.hole.tier+1 }));
    assert.ok(laterState.time < 31 && laterState.tier > 1, JSON.stringify(laterState));
    const later = await phone.screenshot({ animations:"disabled" });
    await phone.close();
    const sheet = await browser.newPage({ viewport:{width:936,height:1040} });
    await sheet.setContent(`<!doctype html><meta charset="utf-8"><style>
      *{box-sizing:border-box} body{margin:0;padding:30px 36px;background:#fff8ee;color:#392619;font:16px system-ui}
      p{margin:0;color:#765944;letter-spacing:.12em;text-transform:uppercase;font-size:13px}
      h1{font:700 40px Georgia;margin:6px 0 17px} section{display:flex;gap:28px}
      figure{margin:0} figcaption{padding:10px 0;color:#765944} img{display:block;border-radius:9px}
      </style><p>Tabletop Hole / Bakery Hills / Batch A</p><h1>Breakfast Rush in play</h1><section>
      ${[[start,`Opening · Size ${firstState.tier}`],[later,`30 seconds · Size ${laterState.tier}`]].map(([image,label]) =>
        `<figure><img width="412" height="860" src="data:image/png;base64,${image.toString("base64")}"><figcaption>${label}</figcaption></figure>`).join("")}
      </section>`);
    await sheet.screenshot({ path:path.join(out,"sheet_game.png") });
    assert.deepEqual(errors, []);
    console.log(`Proof sheets: ${out}\nLive loader: ${loaded.join(", ")}\nProof game states: ${JSON.stringify([firstState,laterState])}`);
  } finally {
    await browser?.close();
    server.close();
  }
}
