// Cache the Storybook pages together and each Grand Hunt's art when visited.
const name='whoshiding-storybook-places-v16';
const artCache='whoshiding-storybook-grand-art';
const grandSlugs=['bakery-hills-grand','honey-harbour-grand'];
const files=['../playtime.js','./','./index.html','./storybook.css?v=16','./storybook.js?v=16','./fair.js','./fair-view.js','./fair.css','../world-map.css','../world-map.js','../assets/world-map.webp','./layout.js?v=16','./festival.js?v=10','./adventure.js?v=10',
  './targets.js?v=10','./chapters.js?v=16','./honey-harbour.js?v=10',...grandSlugs.map(slug=>'./'+slug+'.js?v=10'),
  './harvest-fair.webp','./honey-harbour.webp','../engine.js?v=10','../ui-kit.css',
  '../assets/fonts/fraunces-cac1056b.woff2','../assets/fonts/dmsans-ed656a5d.woff2'];
const url=path=>new URL(path,self.location.href).href;
const entries=new Map(['honey-harbour',...grandSlugs,'festival','festival-detective','whos-at-the-fair'].map(page=>[url('./'+page),url('./'+page+'.html')]));
const artByChapter=new Map(grandSlugs.map(slug=>[slug,['./'+slug+'-overview.webp','./'+slug+'.webp'].map(url)]));
const festivalArt=['./festival-overview.webp','./festival.webp'].map(url);
for (const slug of ['festival','festival-detective']) artByChapter.set(slug,festivalArt);
const fairFiles=['overview','1a','2a','3a','4a','1b','2b','3b','4b','gold',
  ...Array.from({length:20},(_,i)=>i<8?['a','b','found','card'].map(pose=>(i+1)+'-'+pose):[String(i+1)]).flat()];
artByChapter.set('whos-at-the-fair',fairFiles.map(file=>url('./fair-'+file+'.webp')));
const grandArt=new Set([...artByChapter.values()].flat());
const pages=new Set([...files.map(url),...entries.values()]);

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(name).then(async cache=>{
    await Promise.all([cache.addAll(files.map(url)),...[...entries.values()].map(async key=>{
      const page=await fetch(key);
      if (!page.ok) throw new Error('A Storybook page could not be cached.');
      await cache.put(key,new Response(await page.text(),{headers:{'Content-Type':'text/html; charset=utf-8'}}));
    })]);
  }).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const art=await caches.open(artCache);
    const previous=(await caches.keys()).filter(key=>key.startsWith('whoshiding-storybook-places-')&&key!==name);
    // Refresh only panoramas this player has already visited. Retain the
    // previous offline copy if the update is interrupted or storage is full.
    const refreshed=new Set([...festivalArt,...grandSlugs.flatMap(slug=>artByChapter.get(slug))]);
    for (const key of refreshed) {
      const image=await caches.match(key);
      if (!image) continue;
      if (!await art.match(key)) await art.put(key,image);
      try {
        const update=await fetch(key,{cache:'reload'});
        if (update.ok && update.headers.get('content-type')?.startsWith('image/'))
          await art.put(key,update);
      } catch { /* The previous painting still matches the target polygons. */ }
    }
    await Promise.all(previous.map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

const downloads=new Map();
async function artResponse(key) {
  const cache=await caches.open(artCache);
  const cached=await cache.match(key);
  if (cached) return cached;
  if (!downloads.has(key)) {
    const download=fetch(key).then(async response=>{
      if (response.ok) await cache.put(key,response.clone());
      return response;
    }).finally(()=>downloads.delete(key));
    downloads.set(key,download);
  }
  return (await downloads.get(key)).clone();
}

self.addEventListener('message',event=>{
  if (event.data!=='cache-grand-art' || !event.source?.url) return;
  const source=new URL(event.source.url);
  const slug=source.pathname.split('/').pop().replace(/\.html$/,'');
  const art=artByChapter.get(slug)??artByChapter.get(source.searchParams.get('place'));
  if (art) event.waitUntil(Promise.all(art.map(artResponse)));
});
self.addEventListener('fetch',event=>{
  if (event.request.method!=='GET') return;
  const resource=new URL(event.request.url);
  if (event.request.mode==='navigate') resource.search='';
  const key=entries.get(resource.href)??resource.href;
  if (grandArt.has(key)) event.respondWith(artResponse(key));
  else if (pages.has(key)) event.respondWith(caches.open(name).then(async cache=>
    await cache.match(key)??fetch(event.request)));
});
