// This scope serves Storybook only. The larger panorama is cached on its first visit.
const name='whoshiding-storybook-places-v3';
const files=['./','./index.html','./storybook.css?v=3','./storybook.js?v=3','./layout.js?v=3',
  './targets.js?v=3','./chapters.js?v=3','./honey-harbour.js?v=3','./bakery-hills-grand.js?v=3',
  './harvest-fair.webp','./honey-harbour.webp','../engine.js','../ui-kit.css',
  '../assets/fonts/fraunces-cac1056b.woff2','../assets/fonts/dmsans-ed656a5d.woff2'];
const url=path=>new URL(path,self.location.href).href;
const entries=new Map(['honey-harbour','bakery-hills-grand'].map(page=>[url('./'+page),url('./'+page+'.html')]));
const grandArt=['./bakery-hills-grand-overview.webp','./bakery-hills-grand.webp'].map(url);
const allowed=new Set([...files.map(url),...entries.values(),...grandArt]);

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
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(key=>key.startsWith('whoshiding-storybook-')&&key!==name)
    .map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});

async function artResponse(cache,key) {
  const cached=await cache.match(key);
  if (cached) return cached;
  const response=await fetch(key);
  if (response.ok) await cache.put(key,response.clone());
  return response;
}

self.addEventListener('message',event=>{
  const source=event.source?.url;
  if (event.data!=='cache-grand-art' || !source || !/\/bakery-hills-grand(?:\.html)?$/.test(new URL(source).pathname)) return;
  event.waitUntil(caches.open(name).then(cache=>Promise.all(grandArt.map(key=>artResponse(cache,key)))));
});
self.addEventListener('fetch',event=>{
  if (event.request.method!=='GET') return;
  const resource=new URL(event.request.url);
  if (event.request.mode==='navigate') resource.search='';
  const key=entries.get(resource.href)??resource.href;
  if (!allowed.has(key)) return;
  event.respondWith(caches.open(name).then(async cache=>{
    if (grandArt.includes(key)) return artResponse(cache,key);
    return await cache.match(key)??fetch(event.request);
  }));
});
