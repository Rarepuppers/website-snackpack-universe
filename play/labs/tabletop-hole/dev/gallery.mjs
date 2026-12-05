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
  const diorama = new URLSearchParams(location.search).has("diorama");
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

  if (diorama) {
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
    const labels = [
      ["crumb", "Crumb", 125], ["crumb_b", "Crumb B", 125], ["crumb_c", "Crumb C", 220],
      ["strawberry", "Strawberry", 220], ["cookie", "Chocolate-chip cookie", 390],
      ["soda", "Fizzy red soda", 390], ["mug", "Diner mug", 515, true], ["toaster", "Two-slot toaster", 965, true],
    ];
    const gameHeight = view.cameraHeight(window.TabletopHole.tierRadius(0));
    const pxPerUnit = 860 / (Math.hypot(gameHeight, gameHeight*.42) * 2 * Math.tan(54*Math.PI/360));
    for (const [type, name, height, wide] of labels) {
      const object = prop(type, 0, 0, -.16, type === "mug" ? "#a8d8f0" : undefined);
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
    document.querySelector("#note").textContent = "Prop geometry and lighting come from the game. The mug uses a sample glaze tint.";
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
  await mkdir(out, { recursive: true });
  const types = { ".html":"text/html", ".js":"text/javascript", ".mjs":"text/javascript", ".json":"application/json",
    ".css":"text/css", ".glb":"model/gltf-binary", ".png":"image/png", ".woff2":"font/woff2" };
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
    for (const [query, name] of [["", "sheet_props.png"], ["?diorama", "sheet_diorama.png"]]) {
      const page = await open(`dev/gallery.html${query}`, { width: 1520, height: 1200 });
      await page.waitForSelector("html[data-ready=true]");
      await page.screenshot({ path: path.join(out,name), fullPage:true });
      await page.close();
    }
    const phone = await open("index.html?level=1&bot=expert&gfx=high",{width:412,height:860});
    await phone.waitForFunction(() => window.__th?.game);
    const loaded = await phone.evaluate(async () => {
      await window.__th.view.modelsReady;
      return Object.keys(window.__th.view.models).sort();
    });
    assert.deepEqual(loaded, ["cookie","cottage","crumb","mug","oak","soda","strawberry","toaster","tuktuk","windmill"]);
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
