/** Create a self-contained HTML review build that opens directly from disk. */
import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root));
const dataUrl = (type, contents) => 'data:'+type+';base64,'+Buffer.from(contents).toString('base64');
const modules = ['app.js','engine.js','render3d.js','glb.js','resources.js','panels.js','save.js','data/shops.js','data/diner.js','data/depot.js','data/rewards.js','dev/bot.js','vendor/three.module.min.js'];
const imports = {};
for (const file of modules) {
  const source = read(file).toString().replace(/((?:from|import)\s*)(['"])(\.\.?\/[^'"]+)\2/g,
    (_match, lead, quote, relative) => lead+quote+'@oven/'+posix.join(posix.dirname(file),relative)+quote);
  imports['@oven/'+file] = dataUrl('text/javascript',source);
}

const manifest = JSON.parse(read('assets/manifest.json'));
const types = { json: 'application/json', glb: 'model/gltf-binary', ogg: 'audio/ogg', webp: 'image/webp', m4a: 'audio/mp4' };
const files = ['manifest.json', ...Object.values(manifest.models).map(entry => entry.file),
  ...Object.values(manifest.audio), ...Object.values(manifest.aac), ...Object.keys(manifest.webp), ...Object.values(manifest.portraits)];
const assets = Object.fromEntries([...new Set(files)].map(file => [file,dataUrl(types[file.split('.').pop()],read('assets/'+file))]));
const page = read('index.html').toString()
  .replace('<link rel="stylesheet" href="./assets/ui-tokens.css">', '<style>'+read('assets/ui-tokens.css')+'</style>')
  .replace('<link rel="stylesheet" href="./style.css">', '<style>'+read('style.css')+'</style>')
  .replace('src="./assets/webp/owners/mabel.webp"','src="'+assets['webp/owners/mabel.webp']+'"')
  .replace('<script type="module" src="./app.js"></script>',
    '<script>globalThis.OVEN_REVIEW_SHOPS='+process.argv.includes('--review-shops')+';globalThis.OVEN_ASSETS='+JSON.stringify(assets)+'</script>\n'+
    '<script type="importmap">'+JSON.stringify({ imports })+'</script>\n'+
    '<script type="module">import "@oven/app.js";</script>');
if (!process.argv[2]) throw new Error('Expected an output HTML path');
writeFileSync(process.argv[2], page);
