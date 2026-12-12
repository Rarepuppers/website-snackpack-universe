// Scope stays under /storybook/ so the trial cannot intercept the 3D campaign.
const name='whoshiding-storybook-places-v2';
const pages=['./','./index.html','./storybook.css?v=2','./storybook.js?v=2','./layout.js','./targets.js?v=2','./chapters.js','./honey-harbour.js','./harvest-fair.webp','./honey-harbour.webp',
  '../engine.js','../ui-kit.css','../assets/fonts/fraunces-cac1056b.woff2','../assets/fonts/dmsans-ed656a5d.woff2'];
const url=path=>new URL(path,self.location.href).href;
const harbour=url('./honey-harbour.html');
const harbourAlias=url('./honey-harbour');
const allowed=new Set([...pages.map(url),harbour]);

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(name).then(async cache=>{
    const page=await fetch(harbour);
    if (!page.ok) throw new Error('The harbour page could not be cached.');
    const html=await page.text();
    await Promise.all([
      cache.addAll(pages.map(url)),
      cache.put(harbour,new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}})),
    ]);
  }).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(key=>key.startsWith('whoshiding-storybook-')&&key!==name)
    .map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  if (event.request.method!=='GET') return;
  const resource=new URL(event.request.url);
  if (event.request.mode==='navigate') resource.search='';
  const key=resource.href===harbourAlias?harbour:resource.href;
  if (!allowed.has(key)) return;
  event.respondWith(caches.open(name).then(cache=>cache.match(key))
    .then(cached=>cached??fetch(event.request)));
});
