import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const playwright = createRequire(resolve(process.env.PLAYWRIGHT_HOME ?? '.', 'package.json'))('playwright');
const root = new URL('../', import.meta.url);
const types = { '.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary' };
const server = createServer(async (req,res) => {
  const path = new URL('.'+new URL(req.url,'http://localhost').pathname, root);
  if (!path.href.startsWith(root.href)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(path);
    res.writeHead(200,{'Content-Type':types[extname(fileURLToPath(path))] ?? 'application/octet-stream'}).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
const output = resolve(process.argv[2] ?? '.');
await new Promise((done,failed) => server.listen(0,'127.0.0.1',done).once('error',failed));
let browser;
try {
  browser = await playwright.chromium.launch({ args: ['--use-gl=angle','--use-angle=metal'] });
  const page = await browser.newPage({viewport:{width:1120,height:900}});
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  for (const name of process.argv.includes('--phase3') ? ['diner','depot','wardrobe'] : ['characters','mabel','items','machines','kit']) {
    await page.goto('http://127.0.0.1:'+server.address().port+'/dev/gallery.html?sheet='+name);
    try {
      await page.locator('body[data-ready=true]').waitFor({ timeout: 45000 });
    } catch (error) {
      throw new Error(errors.join('\n') || error.message);
    }
    await page.evaluate(() => Promise.all([...document.images].map(image => image.decode())));
    await page.screenshot({path: resolve(output,'sheet_'+name+'.png'),fullPage:true});
  }
} finally {
  await browser?.close();
  await new Promise(done => server.close(done));
}
