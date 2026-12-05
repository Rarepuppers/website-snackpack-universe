// PLAYWRIGHT_HOME=/path/to/website-checkout node dev/render-face-previews.mjs
import { createServer } from "node:http";
import { readFile,writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const game = fileURLToPath(new URL("../",import.meta.url));
const require = createRequire(path.resolve(process.env.PLAYWRIGHT_HOME || game,"package.json"));
const { chromium } = require("playwright");
const server = createServer(async (req,res) => {
  const file = path.resolve(game,"." + new URL(req.url,"http://localhost").pathname);
  try {
    if (file === path.join(game,"preview")) return res.end("<!doctype html><title>Mascot face previews</title>");
    if (!file.startsWith(game) || !file.endsWith(".js")) throw new Error("Unexpected preview asset");
    res.setHeader("Content-Type","text/javascript");
    res.end(await readFile(file));
  } catch {
    res.statusCode = 404;
    res.end();
  }
});
await new Promise((resolve,reject) => server.once("error",reject).listen(0,"127.0.0.1",resolve));
let browser;
try {
  browser = await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/preview`);
  const previews = await page.evaluate(async () => {
    const THREE = await import("/vendor/three.module.min.js");
    const { MascotFace } = await import("/mascot-face.js");
    const { FACES } = await import("/faces.js");
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f3e5d3");
    scene.add(new THREE.HemisphereLight("#fff6e8","#b08a5a",1.6));
    const light = new THREE.DirectionalLight("#fff2dc",1.9);
    light.position.set(-4,10,6);
    scene.add(light);
    const camera = new THREE.PerspectiveCamera(32,1,.1,20);
    camera.position.set(0,2.62,1.55);
    camera.lookAt(0,.11,-.61);
    const renderer = new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(144,144);
    const mask = new THREE.Mesh(new THREE.CircleGeometry(1.04,48),new THREE.MeshBasicMaterial({color:"#261914"}));
    mask.rotation.x = -Math.PI / 2;
    scene.add(mask);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.01,.115,12,48),new THREE.MeshLambertMaterial({color:"#b97848"}));
    rim.rotation.x = -Math.PI / 2;
    scene.add(rim);
    const rig = new MascotFace();
    scene.add(rig.root);
    return Object.fromEntries(Object.keys(FACES).map(id => {
      rig.set(id,true);
      for (let i=0; i<16; i++) rig.update(.62,0,1/60,false);
      if (id === "bobble") rig.update(0,0,1/60,false);
      renderer.render(scene,camera);
      return [id,renderer.domElement.toDataURL("image/webp",.88).split(",")[1]];
    }));
  });
  for (const [id,base64] of Object.entries(previews)) {
    await writeFile(path.join(game,`assets/ui/face_${id}.webp`),Buffer.from(base64,"base64"));
  }
} finally {
  await browser?.close();
  server.close();
}
