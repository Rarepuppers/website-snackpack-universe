// Run before build-go-links.mjs. Keep working store links in the HTML without JS.
import fs from 'node:fs';
import vm from 'node:vm';
import { buildStudio } from './build-studio.mjs';
import { buildPicks } from './build-app-picks.mjs';
const read = path => fs.readFileSync(path, 'utf8').replaceAll('\r\n','\n');
const groups = JSON.parse(read('data/app-picks.json'));
const genres = JSON.parse(read('data/app-genres.json'));
const activities = JSON.parse(read('data/activity-guides.json'));
const recommendations = JSON.parse(read('data/app-recommendations.json'));
const check = process.argv.includes('--check');
const origin = 'https://www.snackpackuniverse.com';
const counts = JSON.parse(read('data/game-counts.json')).brainGames;
// Games in the app's Arcade that are not also in its main library. A library
// game has a file in game-icons; a finished Arcade picture goes in arcade-icons.
const arcade = {};
vm.runInNewContext(read('play/brain-games/arcade/catalog.js'),arcade);
function arcadeExtras(slug, volume) {
  return arcade.arcadeGames.filter(g=>g.volume===volume && !g.port &&
    !fs.existsSync('apps/'+slug+'/assets/game-icons/'+g.id+'.webp'));
}
counts.vol1Arcade = arcadeExtras('snackpack-brain-games', 1).length;
counts.vol1Total = counts.vol1 + counts.vol1Arcade;
counts.vol2Arcade = arcadeExtras('snackpack-brain-games-vol-2', 2).length;
counts.vol2Total = counts.vol2 + counts.vol2Arcade;
counts.vol3Arcade = arcadeExtras('snackpack-brain-games-vol-3', 3).length;
counts.vol3Total = counts.vol3 + counts.vol3Arcade;
const catalog = JSON.parse(read('data/app-catalog.json').replace(/\{(vol\w+)\}/g, (_, key) => {
  if (!counts[key]) throw Error(key);
  return counts[key];
}));
const apps = catalog.filter(a => !a.comingSoon);
// A plain summary of what each game is, how it plays and what is free.
const about = JSON.parse(read('data/app-about.json').replace(/\{(vol\w+)\}/g, (_, key) => {
  if (!counts[key]) throw Error(key);
  return counts[key];
}));
for (const app of apps) if (['Games','Brain Games'].includes(app.category) && !about[app.slug]) throw Error('Missing about text for '+app.slug);
const upcoming = catalog.filter(a => a.comingSoon);
const esc = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
for (const app of apps) {
  const entry = recommendations[app.slug];
  if (!entry?.[0] || !entry[1]?.startsWith('for ')) throw Error('Missing recommendation for '+app.slug);
}
const pickBadge = a => `<span class="pick-badge">${esc(recommendations[a.slug][0])}</span>`;
const recommend = a => esc('We recommend '+a.name+' '+recommendations[a.slug][1]);
const img = a => '/apps/' + a.slug + '/' + a.image;
const playUrl = a => 'https://play.google.com/store/apps/details?id=com.snackpackuniverse.' + a.play;
const bySlug = slug => catalog.find(a => a.slug === slug);
const categories = [...new Set(apps.map(a => a.category))];
for (const field of ['slug','apple','play']) {
  const values = catalog.map(a => a[field]).filter(Boolean);
  if (new Set(values).size !== values.length) throw Error('Duplicate ' + field);
}
for (const slug of fs.readdirSync('apps')) {
  const file = 'apps/'+slug+'/index.html';
  if (!fs.existsSync(file) || bySlug(slug)) continue;
  // Unlisted review pages stay out of the directory until they become indexable.
  if (!/<meta[^>]+name="robots"[^>]+noindex/i.test(read(file))) throw Error('Missing app '+slug);
}
function insert(html, tag, content) {
  const start = '<!-- '+tag+' -->', end = '<!-- /'+tag+' -->';
  if (!html.includes(start) || !html.includes(end)) throw Error('Missing '+tag);
  return html.slice(0,html.indexOf(start)) + [start,content,end].join('\n') + html.slice(html.indexOf(end)+end.length);
}
// Keep canonical listing URLs in schema and QR codes. Only HTML links carry
// campaign parameters. Never add a search string or visitor identifier.
function tagStoreAnchors(file, html) {
  const location = file === 'index.html' ? 'home' : file === 'apps/index.html' ? 'directory' : 'product';
  return html.replace(/<a [^>]*href="([^"]+)"[^>]*>/g, (anchor, href) => {
    const apple = href.match(/^https:\/\/apps\.apple\.com\/.*\/id(\d+)(?:\?|$)/);
    const play = href.match(/^\/go\/(?:home|app-index|app-page)\/[^/]+\/([a-z0-9]+)\/$/);
    if (!apple && !play) return anchor;
    const app = apps.find(a => apple ? a.apple?.endsWith('/id'+apple[1]) : a.play === play[1]);
    if (!app) throw Error('Unrecognised store destination in '+file+': '+href);
    if (apple && (!href.includes('?') || href.includes('ct=web-'))) {
      const campaign = 'web-'+location+'-'+app.slug;
      const tagged = href.split('?')[0]+'?pt=129847440&amp;ct='+campaign.slice(0,40)+'&amp;mt=8';
      anchor = anchor.replace('href="'+href+'"','href="'+tagged+'"');
    }
    if (!anchor.includes('data-platform='))
      anchor = anchor.replace('<a ', '<a data-platform="'+(apple?'apple':'play')+'" data-app="'+app.slug+'" ');
    return anchor;
  });
}
function save(file,html) {
  html = tagStoreAnchors(file,html);
  if (fs.existsSync(file) && read(file) === html) return;
  if (check) { console.error('Stale: '+file); process.exitCode = 1; }
  else fs.writeFileSync(file,html);
}
function badge(a,store,where,style = where==='home'?'home-ios-store':'shop-button') {
  const apple = store === 'apple';
  const surface = {directory:'app-index/apps-index',home:'home/home',product:'app-page/'+a.slug}[where];
  const href = apple ? a.apple : '/go/'+surface+'/'+a.play+'/';
  const label = apple ? 'Download '+a.name+' on the App Store' : 'Get '+a.name+' on Google Play';
  const sponsor = where==='product' && ['snack-haul','tabletop-hole'].includes(a.slug) ?
    ' data-sponsor-store="'+(apple?'app-store':'google-play')+'"' : '';
  return `<a class="${style}" data-platform="${store}" data-app="${a.slug}" href="${href}"${sponsor} aria-label="${esc(label)}"><img src="/assets/${apple?'app-store-badge.svg':'google-play-badge.png'}" width="${apple?120:646}" height="${apple?40:250}" alt="${apple?'Download on the App Store':'Get it on Google Play'}"></a>`;
}
const buttons = (a,where) => `<div class="shop-buttons">${['apple','play'].filter(key=>a[key]).map(key=>badge(a,key,where,'shop-button')).join('\n')}</div>`;
const promise = `<section class="shell studio-promise">
  <h2>The SnackPack promise</h2>
  <p><strong>No ads, even in the free version.</strong> No banner ads or videos to watch between levels. Keep enjoying the free activities for as long as you like. One optional purchase per app unlocks more and supports our independent studio. No subscriptions.</p>
</section>`;
const cards = [...apps, ...upcoming].map((a,i)=>`<article class="shop-card"${a.comingSoon?' data-upcoming':''} data-category="${a.category}" aria-labelledby="title-${a.slug}">
  <a class="shop-detail" href="/apps/${a.slug}/">
    <img src="${img(a)}" alt="" ${i<3?'':'loading="lazy" '}decoding="async">
    ${a.comingSoon?'':pickBadge(a)}<h2 id="title-${a.slug}">${esc(a.name)}</h2>
    <p class="shop-terms" data-search="${esc([...(genres[a.slug]?.slice(0,2) || []),a.art?.blender && 'Blender',a.art?.game3d && '3D'].filter(Boolean).join(' '))}">${esc(a.caption)}</p>
    <p>${esc(a.pitch)}</p>
  </a>
  <div class="shop-terms">${a.comingSoon?'Coming soon':'Free to start · No ads'}</div>
${a.comingSoon?'':'  '+buttons(a,'directory')+'\n'}  <a class="shop-more" href="/apps/${a.slug}/" aria-label="Explore ${esc(a.name)}">What’s included →</a>
</article>`).join('\n');
const both = apps.filter(a=>a.play && a.apple);
// Keep the opening weeks stable, then follow catalogue order.
const opening = ['teeter-racers','little-jar-worlds','brasshawk','lilyhook-bay','oven-to-order','neat-pack'];
const rotation = [...opening.map(bySlug), ...both.filter(a=>!opening.includes(a.slug))].flatMap(a=>{
  if (!both.includes(a)) throw Error('Weekly opening pick must be on both stores: '+a?.slug);
  const page = read('apps/'+a.slug+'/index.html');
  // Prefer the trailer over a separate Short. Use trailerId for listings without video schema.
  const videos = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(m=>JSON.parse(m[1])).flatMap(item=>item['@graph'] || item)
    .filter(item=>item.embedUrl && !item.contentUrl?.includes('/shorts/'));
  const clip = videos[0];
  const video = a.trailerId || clip?.embedUrl.match(/^https:\/\/www\.youtube-nocookie\.com\/embed\/([\w-]{11})$/)?.[1];
  if (!video && !clip && !opening.includes(a.slug)) return [];
  const thumbnail = clip?.thumbnailUrl;
  const poster = !a.trailerId && a.slug !== 'lilyhook-bay' && typeof thumbnail === 'string' && thumbnail.startsWith(origin+'/apps/'+a.slug+'/')
    ? thumbnail.slice(origin.length) : img(a);
  if (!/^[\w-]{11}$/.test(video || '') || !fs.existsSync('.'+poster)) throw Error('Check weekly feature: '+a.slug);
  return [{a, video, poster}];
});
const weekly = where => rotation.map(({a,video,poster},index)=>{
  const {slug} = a;
  const feature = `<section class="weekly" aria-label="App of the week">
    <a class="weekly-video" href="https://www.youtube.com/watch?v=${video}" data-app-trailer="${esc(a.name)} trailer" aria-label="Watch the ${esc(a.name)} trailer">
      <img src="${poster}" alt="" width="960" height="540"${poster === img(a) ? ' class="weekly-cover"' : ''}>
      <span>▶ Watch trailer</span>
    </a>
    <div>
      <strong>App of the week</strong>
      <h2><a href="/apps/${slug}/">${esc(a.name)}</a></h2>
      <p>${esc(a.pitch)}</p>
      ${buttons(a,where)}
    </div>
  </section>`;
  return index ? '<template class="weekly-option">'+feature+'</template>' : feature;
}).join('\n');
const directory = `<div class="shell shop">
  <div class="shop-intro">
    <h1>Great games. Curious minds. <em>Zero ads.</em></h1>
    <p>Start free in all ${apps.length} apps. Unlock extras with one optional purchase per app. No subscriptions.</p>
    <div class="shop-shortcuts">
      <a class="text-link" href="/games/3d/">3D games →</a>
      <a class="text-link" href="/making-of/">Blender workshop →</a>
      <a class="text-link" href="/apps/snackpack-brain-games-vol-3/?via=directory#samples">Try 3 Brain Games puzzles →</a>
      <a class="text-link" href="/guides/#picks">Staff picks →</a>
    </div>
  </div>
  ${weekly('directory')}
  <form class="shop-filters" hidden>
    <label>Device<select name="platform"><option value="">All devices</option><option value="play">Android</option><option value="apple">iPhone &amp; iPad</option><option value="both">Both stores (${both.length})</option></select></label>
    <label>Category<select name="category"><option value="">All apps</option>${categories.map(c=>'<option>'+c+'</option>').join('')}</select></label>
    <label>Find an app<input name="q" type="search" placeholder="Name or genre"></label>
    <button type="reset">Show all</button>
    <output aria-live="polite">${apps.length} apps${upcoming.length ? ` · ${upcoming.length} coming soon` : ''}</output>
  </form>
  <div class="shop-grid">${cards}</div>
  <div id="featured-storybooks" class="shop-links"><a href="/read/">Read free storybooks →</a><a href="/play/">Play in your browser →</a></div>
</div>
${promise}`;
save('apps/index.html',insert(read('apps/index.html'),'directory',directory.replace(/ +$/gm,'')));
let home = insert(read('index.html'),'promise',promise);
home = insert(home,'weekly',weekly('home'));
home = home.replace(/\d+(?=<\/strong><span class="section-copy">Live on Google Play)/, apps.filter(a=>a.play).length);
home = home.replace(/\d+(?=<\/strong><span class="section-copy">Live on the App Store)/, apps.filter(a=>a.apple).length);
// Keep the hand-written cards below the generated section. Include every
// other live Apple listing, even before it has an editorial position.
const fixedIos = home.split('<!-- /latest-ios -->')[1].split('</ul>')[0];
const fixedSlugs = new Set([...fixedIos.matchAll(/data-app="([^"]+)"/g)].map(m=>m[1]));
const iosOrder = ['wobbly-forklift','four-seats-left','wonky-windups','tiptoe-topple','crumble-tumble','teeter-racers','hamelot','tilted-brass','lampwick-lane','brasshawk','snackpack-brain-games-vol-3','snackpack-brain-games-vol-2','tiny-tracks','lilyhook-bay','little-jar-worlds','atlas-quest','good-luck-parking','whos-hiding','oven-to-order','pantry-ramparts'];
const iosSlugs = apps.filter(a=>a.apple && !fixedSlugs.has(a.slug))
  .map(a=>a.slug).sort((a,b)=>iosOrder.indexOf(a)-iosOrder.indexOf(b));
const androidSlugs = ['four-seats-left','peg-pop-pinball','tiny-tracks','lilyhook-bay','atlas-quest','little-jar-worlds','good-luck-parking','oven-to-order','pantry-ramparts','tabletop-hole'];
for (const [tag,store,slugs] of [['ios','apple',iosSlugs],['android','play',androidSlugs]]) {
  home = insert(home,'latest-'+tag,slugs.map(slug=>{
    const a=bySlug(slug);
    const preferred=slug==='peg-pop-pinball'?'icon.webp':['tiny-tracks','lilyhook-bay','whos-hiding','little-jar-worlds','atlas-quest','good-luck-parking'].includes(slug)?'icon.png':'assets/app-icon-192.webp';
    const icon=fs.existsSync('apps/'+slug+'/'+preferred) ? preferred : a.image;
    return `<li class="home-ios-card">
  <img class="home-ios-icon" src="/apps/${slug}/${icon}" alt="" width="72" height="72" loading="lazy">
  <h3><a class="home-ios-link" href="/apps/${slug}/">${esc(a.name)}</a></h3>
  <p class="home-ios-pitch">${esc(a.pitch)}</p>
  ${badge(a,store,'home')}
</li>`;
  }).join('\n'));
}
const studio = buildStudio({apps,origin,esc,img,save,home});
save('index.html',insert(home,'studio-schema',studio.markup));
for (const a of upcoming) {
  if (a.play || a.apple || !fs.existsSync('.'+img(a)) || !fs.existsSync('apps/'+a.slug+'/index.html')) throw Error(a.slug);
}
// Use a wide social card for feature art and a compact one for square icons.
for (const a of catalog) {
  const file = 'apps/'+a.slug+'/index.html';
  const html = read(file);
  if (html.includes('name="twitter:card"') || !html.includes('property="og:image"')) continue;
  const card = /icon|mark/.test(a.image) ? 'summary' : 'summary_large_image';
  save(file, html.replace(/<meta property="og:image"[^>]*>/, tag => tag+'\n<meta name="twitter:card" content="'+card+'">'));
}

function arcadeSection(a) {
  const volume = +(a.play.match(/\d$/)?.[0] ?? 1);
  const picture = g => 'assets/arcade-icons/'+g.id+'.webp';
  const has = file => fs.existsSync('apps/'+a.slug+'/'+file);
  const games = arcadeExtras(a.slug, volume)
    .sort((x,y)=>has(picture(y))-has(picture(x)) || x.name.localeCompare(y.name));
  if (games.length < 10) throw Error('Check Arcade games for '+a.slug);
  const items = games.map(g=>`<li><a href="/play/brain-games/${g.url}">${has(picture(g))?`<img src="./${picture(g)}" width="56" height="56" alt="" loading="lazy" decoding="async">`:''}<span><strong>${esc(g.name)}</strong><span>${esc(g.description)}</span></span></a></li>`);
  return `<section class="arcade-extra" aria-labelledby="in-the-arcade">
  <div class="shell">
    <h2 class="section-title" id="in-the-arcade">And ${games.length} more in the Arcade</h2>
    <p class="section-copy">The app has ${counts['vol'+volume]} games in its main library plus these quick puzzles and table games. Try any of them free in your browser.</p>
    <ul>
${items.join('\n')}
    </ul>
    <a class="btn btn-secondary" href="/play/brain-games/arcade/?vol=${volume}">See every Vol ${volume} game you can play here</a>
  </div>
</section>`;
}

for (const a of apps) {
  const file = 'apps/'+a.slug+'/index.html';
  if (!fs.existsSync('.'+img(a)) || !(a.play||a.apple)) throw Error(a.slug);
  let html = read(file);
  const brain = a.category==='Brain Games';
  const existingQR = [...html.matchAll(/qr-code-[a-z0-9-]+\.png/g)].map(([image])=>image.endsWith('-ios.png')?'apple':'play');
  const codes = ['apple','play'].filter(key=>a[key] && !existingQR.includes(key));
  const offer = `<div class="shop-offer" data-app="${a.slug}">
  ${a.play === 'braingames2' ? '<span class="pick-badge">'+counts.vol2Total+' offline games · No ads</span>' : pickBadge(a)}
  <p class="lead">${a.lead ? esc(a.lead) : ['braingames2','snackhaul'].includes(a.play) ? esc(a.pitch) : recommend(a)}</p>
  <p class="shop-terms">${a.slug==='pantry-ramparts'?'Play six battles free.':'Free to start.'} No ads. No subscriptions.</p>
  ${buttons(a,'product')}
  ${a.previews ? '<div class="shop-preview">'+a.previews.map(src=>`<img src="./${src}" alt="" decoding="async">`).join('')+'</div>':''}
  <dl><dt>Included free</dt><dd>${esc(a.free)}</dd>
  <dt>Optional one-time unlock</dt><dd>${esc(a.extra)}</dd></dl>
  ${brain?'<p class="shop-note">Each volume is a separate app with its own Pro upgrade.</p>':''}
</div>`;
  // Illustrated pages retain their own free and paid sections.
  html = html.includes('<!-- store-buttons -->')
    ? insert(html,'store-buttons',buttons(a,'product'))
    : insert(html,'offer',offer.replace(/ +$/gm,''));
  if (about[a.slug]) html = insert(html,'about-game',`<h2>About ${esc(a.name)}</h2>\n<p>${esc(about[a.slug])}</p>`);
  const [genre,subgenre,question,answer]=genres[a.slug];
  const [guide,[title,,,,...members]]=Object.entries(groups).find(([,group])=>group.slice(4).includes(a.slug));
  const peers=members.map(bySlug).filter(b=>b!==a && ((b.play&&a.play)||(b.apple&&a.apple)));
  const related=[...new Set([...peers,...apps.filter(b=>b!==a && b.category===a.category && ((b.play&&a.play)||(b.apple&&a.apple)))])];
  const links=[...related,...apps.filter(b=>b!==a && !related.includes(b) && (a.apple?b.apple:b.play))].slice(0,2);
  const also = Object.entries(activities).filter(([,g])=>g.picks[a.slug]);
  const more = `<div class="shell shop-end">${a.art ? `
  <p>${esc(a.art.note)} <a class="text-link" href="/making-of/">Behind the scenes →</a></p>` : ''}
  <h2>${esc(question)}</h2>
  <p>${esc(answer)}</p>
  <p><a class="text-link" href="/guides/${guide}/">Staff picks · ${esc(title)} →</a></p>
  ${also.length ? '<div class="shop-links">'+also.map(([slug,g])=>'<a href="/guides/'+slug+'/">'+esc(g.title)+' →</a>').join(' ')+'</div>' : ''}
  <strong>Get ${esc(a.name)} free</strong>
  ${buttons(a,'product')}
  ${codes.map(key=>`<div class="shop-qr"><img width="108" height="108" src="/assets/qrcodes/${a.slug}-${key}.svg" alt="" loading="lazy">Scan to open ${key==='apple'?'the App Store':'Google Play'}</div>`).join('')}
  <div class="shop-links">${links.map(b=>`<a href="/apps/${b.slug}/">${esc(b.name)} →</a>`).join(' ')} <a href="/apps/">All apps →</a></div>
</div>`;
  if (a.play === 'braingames') {
    html = insert(html,'collection-size',`<span class="pick-badge">${counts.vol1Total} offline games · No ads</span>`);
  }
  if (a.play === 'braingames3') {
    html = insert(html,'collection-size',`<span class="pick-badge">${counts.vol3Total} offline games · No ads</span>`);
  }
  if (brain) html = insert(html,'arcade',arcadeSection(a));
  html = insert(html,'more-apps',more.replace(/ +$/gm,''));
  const description=esc(a.searchDescription ?? (genre+' · '+a.pitch+' '+a.free+' No ads.'));
  html=html.replace(/((?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*/g,(_,prefix)=>prefix+description)
    .replace(/((?:property|name)="(?:og:image|twitter:image)" content=")[^"]*/g,(_,prefix)=>prefix+origin+img(a));
  if (html.includes('<!-- store-schema -->')) {
    const schema={'@context':'https://schema.org','@type':'MobileApplication',name:a.name,
      operatingSystem:[a.play&&'Android',a.apple&&'iOS'].filter(Boolean),
      installUrl:[a.play&&playUrl(a),a.apple].filter(Boolean),
      offers:{'@type':'Offer',price:'0',priceCurrency:'USD',description:'Free download with an optional one-time purchase.'}};
    html=insert(html,'store-schema','<script type="application/ld+json">\n'+JSON.stringify(schema,null,2)+'\n</script>');
  }
  // Extend the existing application entity without introducing a second listing.
  html=html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(tag,json)=>{
    if (!/^\s*\{\s*"@context"[^,]+,\s*"@type":\s*"(SoftwareApplication|MobileApplication|VideoGame)"/.test(json)) return tag;
    const data = JSON.parse(json);
    data.publisher = {'@type':'Organization','@id':origin+'/#studio',name:'SnackPack Studios',url:origin+'/'};
    data.url = origin+'/apps/'+a.slug+'/';
    data.operatingSystem = [a.play && 'Android',a.apple && 'iOS'].filter(Boolean);
    data.installUrl = [a.play && playUrl(a),a.apple].filter(Boolean);
    data.description = [a.searchDescription || (a.pitch+' '+a.free), a.art?.note].filter(Boolean).join(' ');
    data.genre = [genre,subgenre];
    return '<script type="application/ld+json">\n'+JSON.stringify(data,null,2).replaceAll('<','\\u003c')+'\n</script>';
  });
  save(file,html);
}

// Keep the plain-text directory aligned with the store buttons and free tiers.
const directoryNotes = catalog.map(a => {
  const stores = [a.play && 'Google Play', a.apple && 'App Store'].filter(Boolean);
  const availability = a.comingSoon ? 'Coming soon' : stores.join(' and ');
  const summary = a.searchDescription || [a.pitch, !a.comingSoon && a.free].filter(Boolean).join(' ');
  return `- [${a.name}](${origin}/apps/${a.slug}/) (${availability}). ${summary}`;
});
const picks = buildPicks({apps, groups, activities, badge:pickBadge, recommend, genres, read, save, esc, img, origin, insert});
const notes = read('llms.txt').replace(/^> [\s\S]*?(?=## App directory)/m, () => studio.intro);
const section = /## App directory\n[\s\S]*?(?=## Read free in your browser)/;
if (!section.test(notes)) throw Error('Missing llms.txt app directory');
save('llms.txt', notes.replace(section, () => '## App directory\n\n' + directoryNotes.join('\n') + '\n\n## SnackPack staff picks\n\n' + picks.join('\n') + '\n\n'));

// A guide recommends only a specific, available app. Use its catalog listing
// and the existing store QR rather than a second copy of any destination.
const guideApps = {
  'free-printable-decodable-readers': ['snackpack-1-abcs-alphabet','printable'],
  'phonics-sound-order-satpin': ['snackpack-1-abcs-alphabet','satpin'],
  'offline-games-without-ads': ['snackpack-brain-games','offline'],
  'thirteen-tien-len-rules': ['snackpack-brain-games-vol-2','rules'],
  'play-thirteen-with-friends': ['snackpack-brain-games-vol-2','friends'],
  'two-player-games-one-device': ['snackpack-brain-games-vol-2','shared'],
  'tower-defense-without-subscriptions': ['pantry-ramparts','towers'],
  'hidden-object-games-without-ads': ['whos-hiding','hunt']
};
const guideCopy = {
  printable: ['Letter tracing after the story','For families who want to practise on a phone, SnackPack ABC includes six free First Letters sessions. Keep using the PDFs for free.'],
  satpin: ['From letter cards to tracing','Use SnackPack ABC for six free First Letters sessions. Practise tracing with Ted-E-Bear, then try Pip Sits together.'],
  offline: ['Take a collection offline','Brain Games Vol 1 keeps Solitaire, Sudoku and Mahjong together in one app. Every game has a free mode.'],
  rules: ['Practise offline','Play Standard Thirteen offline in Brain Games Vol 2. The optional unlock adds Classic. Keep the browser version for online tables.'],
  friends: ['Practise solo between games','For offline practice, Brain Games Vol 2 includes Standard Thirteen. Use the browser link above to play online with friends.'],
  shared: ['Taking a trip with one phone?','Brain Games Vol 2 includes Table Tennis and Snakes and Ladders. Try a free mode in every game offline.'],
  towers: ['Try the first six battles','Defend Bakery Hills for free in Pantry Ramparts. You can replay a battle to test a different route.'],
  hunt: ['Try a hunt on your phone or tablet','Start with Bakery Hills in Who’s Hiding? The Daily Hunt and two Storybook hunts are free.']
};
for (const [guide,[slug,code]] of Object.entries(guideApps)) {
  const app = bySlug(slug);
  if (!app || app.comingSoon) throw Error('Unavailable guide app: '+slug);
  const [heading,summary] = guideCopy[code];
  const file = 'guides/'+guide+'/index.html';
  const options = ['apple','play'].filter(key=>app[key]).map(key=>{
    const ios = key === 'apple';
    const legacy = {braingames:'brain-games',braingames2:'brain-games-vol-2',abcalphabet:'abc-learn-to-read'}[app.play];
    const qr = legacy ? 'qr-code-'+legacy+(ios?'-ios':'')+'.png' : slug+'-'+key+'.svg';
    if (!fs.existsSync('assets/qrcodes/'+qr)) throw Error('Missing guide code '+qr);
    const href = ios ? app.apple+'?pt=129847440&amp;ct=guide-'+code+'&amp;mt=8' : '/go/guide/'+guide+'/'+app.play+'/';
    const label = ios ? 'App Store' : code==='printable' ? 'Try SnackPack ABC' : 'Google Play';
    return `<a data-app="${slug}" data-platform="${key}" href="${href}"><span class="btn btn-primary">${label}</span><img width="128" height="128" loading="lazy" alt="" src="/assets/qrcodes/${qr}"></a>`;
  });
  const block = `<aside class="shell content-card guide-choice" data-guide="${code}">
  <span class="eyebrow">Optional app · ${esc(app.name)}</span>
  <h2>${esc(heading)}</h2>
  <p>${esc(summary)} No ads. One optional purchase. <a href="/apps/${slug}/">See what’s included</a></p>
  <div class="guide-options">${options.join('\n  ')}</div>
</aside>`;
  save(file,insert(read(file),'guide-app',block));
}
