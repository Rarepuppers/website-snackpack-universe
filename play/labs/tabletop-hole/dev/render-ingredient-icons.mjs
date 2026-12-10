// PLAYWRIGHT_HOME=/path/to/website-checkout node dev/render-ingredient-icons.mjs
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../",import.meta.url));
const require = createRequire(path.resolve(process.env.PLAYWRIGHT_HOME || root,"package.json"));
const { chromium } = require("playwright");
// Every item any order asks for.
const TH = require(path.join(root,"engine.js"));
const items = [...new Set([...TH.LEVELS,...Object.values(TH.PAID_LEVELS).flat(),...Object.values(TH.WORLD_TESTS)].flatMap(level => Object.keys(level.order || {})))];
const browser = await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
  const page = await browser.newPage();
  await page.route("https://tabletop.test/**",async route => {
    const relative = new URL(route.request().url()).pathname.slice(1);
    if (!relative) return route.fulfill({contentType:"text/html",body:"<!doctype html><title>Ingredient icons</title>"});
    if (!relative.startsWith("vendor/") && !relative.startsWith("assets/models/")) return route.abort();
    const body = await readFile(path.join(root,relative));
    return route.fulfill({body,contentType:relative.endsWith(".js") ? "text/javascript" : "model/gltf-binary"});
  });
  await page.goto("https://tabletop.test/");
  const icons = await page.evaluate(async items => {
    const THREE = await import("/vendor/three.module.min.js");
    const { GLTFLoader } = await import("/vendor/loaders/GLTFLoader.js");
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#fff6e8","#b08a5a",1.6));
    const light = new THREE.DirectionalLight("#fff2dc",1.9);
    light.position.set(-4,10,6);
    scene.add(light);
    const camera = new THREE.OrthographicCamera(-.65,.65,.65,-.65,.1,20);
    camera.position.set(.5,2.1,1.6);
    camera.lookAt(0,0,0);
    const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(72,72);
    const loader = new GLTFLoader();
    const icons = {};
    for (const item of items) {
      const {scene:model} = await loader.loadAsync(`/assets/models/${item}.glb`);
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const centre = bounds.getCenter(new THREE.Vector3());
      model.scale.setScalar(1/Math.max(size.x,size.y,size.z));
      model.position.copy(centre).multiplyScalar(-model.scale.x);
      scene.add(model);
      renderer.render(scene,camera);
      icons[item] = renderer.domElement.toDataURL("image/webp",.92).split(",")[1];
      scene.remove(model);
    }
    renderer.dispose();
    return icons;
  },items);
  for (const [id,image] of Object.entries(icons)) {
    await writeFile(path.join(root,`assets/ui/ingredient_${id}.webp`),Buffer.from(image,"base64"));
  }
} finally {
  await browser.close();
}
