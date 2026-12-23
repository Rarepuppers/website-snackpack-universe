/** Create a self-contained HTML review build that opens directly from disk. */
import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';

const [output,...args]=process.argv.slice(2);
if (!output) throw new Error('Expected an output HTML path');
const publicEdition=args.includes('--public');
const nativeEdition=args.includes('--native');
if (Number(publicEdition)+Number(nativeEdition)+Number(args.includes('--review-shops'))>1) {
  throw new Error('Choose one game edition');
}

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root));
const dataUrl = (type, contents) => 'data:'+type+';base64,'+Buffer.from(contents).toString('base64');
const modules = ['circuit.js','circuit-ui.js','aisles.js','shift-tools.js','floor.js','kitchen.js','kitchen-ui.js','app.js','workshop.js','shift.js','club-ui.js','finishes.js','service.js','counter.js','engine.js','render3d.js','glb.js','resources.js','panels.js','save.js','data/shops.js','data/diner.js','data/depot.js','data/rewards.js','dev/bot.js','vendor/three.module.min.js'];
const imports = {};
for (const file of modules) {
  let source;
  if(publicEdition && file.startsWith('circuit'))source='export function stopCounter(){} export function atlas(){} export function counter(){}';
  else if (publicEdition && (file==='data/diner.js' || file==='data/depot.js')) {
    const name=posix.basename(file,'.js');
    source=`export const ${name}=null, ${name}Goods={}, ${name}Recipes={};`;
  } else if ((publicEdition || nativeEdition) && file==='dev/bot.js') {
    source='export const createBot=()=>null;';
  } else source=read(file).toString();
  if (publicEdition && file==='data/shops.js') source=source.replace('{bakery,diner,depot}','{bakery}');
  if (publicEdition && file==='data/rewards.js') {
    source=source.split('\n').filter(line=>!line.includes("shop:'diner'") && !line.includes("shop:'depot'")).join('\n');
  }
  source = source.replace(/((?:from|import)\s*)(['"])(\.\.?\/[^'"]+)\2/g,
    (_match, lead, quote, relative) => lead+quote+'@oven/'+posix.join(posix.dirname(file),relative)+quote);
  imports['@oven/'+file] = dataUrl('text/javascript',source);
}

const manifest = JSON.parse(read('assets/manifest.json'));
if (publicEdition) {
  const bakeryExtras=new Set(['basket','flower_crown','wooden_tray','toque','star_badge']);
  manifest.models=Object.fromEntries(Object.entries(manifest.models).filter(([id,entry])=>(entry.milestone ?? 1)<=2 || bakeryExtras.has(id)));
  manifest.webp=Object.fromEntries(Object.entries(manifest.webp).filter(([,entry])=>entry.milestone!==3));
  manifest.portraits={mabel:manifest.portraits.mabel,mabelM2:manifest.portraits.mabelM2,belgianWaffle:manifest.portraits.belgianWaffle};
  const sharedSounds=new Set(['music_bakery','music_menu','shop_complete','star_1','star_2','star_3','helper_hired','rush_hour_bell']);
  const keep=id=>sharedSounds.has(id) || !/^(music_(diner|depot)|unlock|truck_dispatch|honk_|drive_thru_|critic_|assembly_|sort_|wrap_|grill_|fryer_|popper_|forklift_|conveyor_)/.test(id);
  for (const type of ['audio','aac']) manifest[type]=Object.fromEntries(Object.entries(manifest[type]).filter(([id])=>keep(id)));
  for (const file of Object.keys(manifest.webp)) if (/shop_(diner|depot)|truck_dust|crispin-zest|duncan-rusk|tilly-malt|rhoda-rye/.test(file)) delete manifest.webp[file];
}
const types = { json: 'application/json', glb: 'model/gltf-binary', ogg: 'audio/ogg', webp: 'image/webp', m4a: 'audio/mp4', png: 'image/png' };
const tourArt=['dishes',...Array.from({length:6},(_,i)=>'scene-'+i)].map(id=>'webp/tour/'+id+'.webp');
const files = [...(nativeEdition ? ['previews/diner.png',...tourArt] : []), ...Object.values(manifest.models).map(entry => entry.file),
  ...Object.values(manifest.audio), ...Object.values(manifest.aac), ...Object.keys(manifest.webp), ...Object.values(manifest.portraits)];
const assets = Object.fromEntries([...new Set(files)].map(file => [file,dataUrl(types[file.split('.').pop()],read('assets/'+file))]));
assets['manifest.json']=dataUrl(types.json,JSON.stringify(manifest));
const page = read('index.html').toString()
  .replace('<link rel="stylesheet" href="./assets/ui-tokens.css">', '<style>'+read('assets/ui-tokens.css')+'</style>')
  .replace('<link rel="stylesheet" href="./style.css">', '<style>'+read('style.css')+'</style>')
  .replace(/src="\.\/assets\/([^"]+)"/g, (_match,file) => {
    if (!assets[file]) throw new Error('Missing embedded image: '+file);
    return 'src="'+assets[file]+'"';
  })
  .replace('<script type="module" src="./app.js"></script>',
    '<script>globalThis.OVEN_REVIEW_SHOPS='+args.includes('--review-shops')+';globalThis.OVEN_PUBLIC='+publicEdition+';globalThis.OVEN_ASSETS='+JSON.stringify(assets)+'</script>\n'+
    '<script type="importmap">'+JSON.stringify({ imports })+'</script>\n'+
    '<script type="module">import "@oven/app.js";</script>');
writeFileSync(output,page);
