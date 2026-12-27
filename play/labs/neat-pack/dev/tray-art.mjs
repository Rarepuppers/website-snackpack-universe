// Run from the website checkout with Playwright installed. The original
// models remain the masters. Only the transparent sheet ships on the device.
import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { readFileSync,writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { cafeProps } from '../cafe.js';
import { travel } from '../travel.js';

const root = fileURLToPath(new URL('../',import.meta.url));
const assets = resolve(root,'assets');
const path = resolve(assets,'manifest.json');
const manifest = JSON.parse(readFileSync(path));
const files = [
  ...Object.values(manifest.models).flatMap(({file,variants})=>[file,...(variants ?? [])]),
  ...Object.values(manifest.secrets.items).map(({file})=>file),
  ...Object.keys({...travel,...cafeProps}).map(prop=>'travel:'+prop),
];
assert.equal(new Set(files).size,files.length);
const hash = createHash('sha256');
for (const file of files) {
  hash.update(file);
  if (!file.startsWith('travel:')) hash.update(readFileSync(resolve(assets,file)));
}
hash.update(readFileSync(resolve(root,'travel-models.js'),'utf8').replaceAll('\r\n','\n'));
const sheet = {file:'webp/packing-tray.webp',columns:9,source:hash.digest('hex'),files};
const dest = resolve(assets,sheet.file);
if (process.argv.includes('--check')) {
  assert.deepEqual(manifest.tray,sheet,'Regenerate the packing tray from the current models');
  const bytes = readFileSync(dest);
  assert.equal(bytes.subarray(8,12).toString(),'WEBP');
  assert.equal(bytes.subarray(12,16).toString(),'VP8X');
  assert.equal(bytes.readUIntLE(24,3)+1,sheet.columns*120);
  assert.equal(bytes.readUIntLE(27,3)+1,Math.ceil(files.length/sheet.columns)*80);
  console.log('PASS · tray art matches '+files.length+' models and variants');
  process.exit(0);
}

const require = createRequire(process.env.PLAYWRIGHT_HOME ? resolve(process.env.PLAYWRIGHT_HOME,'package.json') : import.meta.url);
const {chromium} = require('playwright');
const server = createServer((request,response)=>{
  const name = new URL(request.url,'http://localhost').pathname;
  if (name==='/') return response.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html>');
  const file = resolve(root,'.'+name);
  if (!file.startsWith(root) || !/\.(js|glb)$/.test(file)) return response.writeHead(404).end();
  try {
    const body = readFileSync(file);
    response.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript':'model/gltf-binary'}).end(body);
  } catch { response.writeHead(404).end(); }
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port);
  const data = await page.evaluate(async ({files,columns})=>{
    const THREE = await import('./vendor/three.module.min.js');
    const {PackingView} = await import('./render3d.js');
    const loader = Object.assign(Object.create(PackingView.prototype),{assetCache:new Map()});
    const renderer = new THREE.WebGLRenderer({antialias:true,alpha:true});
    renderer.setSize(120,80);
    renderer.setClearColor(0,0);
    const sheet = document.createElement('canvas');
    sheet.width = columns*120;
    sheet.height = Math.ceil(files.length/columns)*80;
    const ctx = sheet.getContext('2d');
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight('#fff1d5',2.1);
    sun.position.set(-4,8,-2);
    scene.add(sun,new THREE.HemisphereLight('#fff4de','#d7b38d',2.15));
    for (const [i,file] of files.entries()) {
      const object = await loader.getAsset(file);
      if (!object) throw Error('Missing model '+file);
      const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,40);
      camera.position.set(4,6,6);
      camera.lookAt(0,0,0);
      camera.updateMatrixWorld();
      // Fit the actual silhouette in camera space. Elbows and long snacks
      // otherwise get clipped at the top corners of the tiny thumbnail.
      const projected = object.clone();
      projected.applyMatrix4(camera.matrixWorldInverse);
      const bounds = new THREE.Box3().setFromObject(projected,true);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const half = Math.max(size.y/2,size.x/3)*1.11;
      camera.left = center.x-1.5*half;
      camera.right = center.x+1.5*half;
      camera.top = center.y+half;
      camera.bottom = center.y-half;
      camera.updateProjectionMatrix();
      scene.add(object);
      renderer.render(scene,camera);
      ctx.drawImage(renderer.domElement,i%columns*120,Math.floor(i/columns)*80);
      scene.remove(object);
    }
    return sheet.toDataURL('image/webp',.94);
  },sheet);
  assert.ok(data.startsWith('data:image/webp;base64,'));
  writeFileSync(dest,Buffer.from(data.split(',')[1],'base64'));
  manifest.tray = sheet;
  writeFileSync(path,JSON.stringify(manifest,null,2)+'\n');
  console.log('Rendered '+files.length+' tray pictures.');
} finally {
  await browser?.close();
  server.close();
}
