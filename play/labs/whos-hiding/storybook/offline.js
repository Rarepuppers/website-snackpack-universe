// Scope stays under /storybook/ so the trial cannot intercept the 3D campaign.
const name='whoshiding-storybook-harvest-v1';
const pages=['./','./index.html','./storybook.css','./storybook.js','./targets.js','./harvest-fair.webp',
  '../engine.js','../ui-kit.css','../assets/fonts/fraunces-cac1056b.woff2','../assets/fonts/dmsans-ed656a5d.woff2'];
const url=path=>new URL(path,self.location.href).href;
const allowed=new Set(pages.map(url));

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(name).then(cache=>cache.addAll(pages.map(url))).then(()=>self.skipWaiting()));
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
  if (!allowed.has(resource.href)) return;
  event.respondWith(caches.open(name).then(cache=>cache.match(resource.href))
    .then(cached=>cached??fetch(event.request)));
});
