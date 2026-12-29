import fs from 'node:fs';
import { withBreadcrumbs } from './lib/breadcrumbs.mjs';
import { countArcadeGames } from './lib/arcade-count.mjs';

export function buildStudio({apps, origin, esc, img, save, home}) {
  const games = apps.filter(a => a.art?.game3d);
  const blender = apps.filter(a => a.art?.blender);
  const both = apps.filter(a => a.apple && a.play).length;
  const arcade = countArcadeGames();
  const mission = 'SnackPack Universe is the online home of SnackPack Studios, an independent Australian studio making free browser games, mobile games, learning apps and illustrated stories.';
  const stats = `${apps.length} mobile apps and games, including ${both} on both the App Store and Google Play. ${arcade} free browser games.`;
  const org = {'@type':'Organization', '@id':origin+'/#studio', name:'SnackPack Studios', url:origin+'/', description:mission,
    logo:origin+'/assets/snackpack-mark-180.png', sameAs:['https://www.youtube.com/@SnackpackUniverse']};
  const website = {'@type':'WebSite','@id':origin+'/#website',name:'SnackPack Universe',url:origin+'/',publisher:{'@id':org['@id']}};
  const schema = graph => '<script type="application/ld+json">\n'+JSON.stringify({'@context':'https://schema.org','@graph':graph},null,2).replaceAll('<','\\u003c')+'\n</script>';
  const intro = `> ${mission} ${stats}

- [About the studio](${origin}/about/) — catalogue and contact. Check individual listings for free content and purchases.
- [3D games](${origin}/games/3d/) — ${games.map(a=>a.name).join(', ')}.
- [Making the art](${origin}/making-of/) — Blender modelling, renders and lighting studies for ${blender.map(a=>a.name).join(', ')}.

`;
  const nav = home.match(/<header class="topbar">[\s\S]*?<\/header>/)[0].replace('href="./"', 'href="/"');
  const theme = home.match(/<!-- theme:generated -->[\s\S]*?<!-- \/theme:generated -->/)[0];
  const beacon = home.match(/<!-- Cloudflare Web Analytics -->[\s\S]*?<!-- End Cloudflare Web Analytics -->/)[0];
  const link = a => `<a class="text-link" href="/apps/${a.slug}/">${esc(a.name)}</a>`;
  const route = {'about':'About the studio','games/3d':'3D games','making-of':'Making the art'};
  function page(path,title,description,picture,content,items) {
    const file = path+'/index.html';
    const url = origin+'/'+path+'/';
    const main = items ? {'@type':'ItemList',itemListElement:items.map((a,i)=>({'@type':'ListItem',position:i+1,name:a.name,url:origin+'/apps/'+a.slug+'/'}))} : {'@id':org['@id']};
    const entity = {'@type':items?'CollectionPage':'AboutPage',url,name:title,description,isPartOf:{'@id':website['@id']},mainEntity:main};
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} | SnackPack Universe</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${origin}${picture}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/favicon-32.png">
<link rel="stylesheet" href="/assets/fonts/fonts.css">
<link rel="stylesheet" href="/site.css">
<link rel="stylesheet" href="/about/studio.css">
${theme}
${schema([org,website,entity])}
</head>
<body>
${nav}
<main class="shell studio">
<nav aria-label="Studio">${Object.entries(route).map(([key,label])=>`<a href="/${key}/"${key===path?' aria-current="page"':''}>${label}</a>`).join('')}</nav>
${content}
</main>
<footer class="foot"><div class="shell foot-wrap"><a href="/about/">SnackPack Studios</a><a href="/apps/">All apps</a><a href="mailto:support@snackpackuniverse.com">Support</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></div></footer>
${beacon}
</body>
</html>
`;
    if (!process.argv.includes('--check')) fs.mkdirSync(path,{recursive:true});
    save(file,withBreadcrumbs(html,file,path==='games/3d'?'/games':undefined));
  }
  page('about','About SnackPack Studios',mission,'/apps/tiny-tracks/assets/apple-crossing.jpg',`
<section class="spread">
<div><h1>SnackPack Studios</h1>
<p class="lead">${mission}</p>
<p>Build a wooden railway, race across a kitchen sink or read a picture book together. Our games range from first puzzles for children to time trials and strategy games for adults.</p>
<a class="btn btn-primary" href="/games/3d/">Explore our 3D games →</a></div>
<a href="/apps/tiny-tracks/"><img src="/apps/tiny-tracks/assets/apple-crossing.jpg" alt="Tiny Tracks, a wooden train crossing a bridge with a load of apples"></a>
</section>
<h2>What can I play?</h2>
<div class="shelves">
<article><h3><a href="/play/"><span data-game-count="arcade">${arcade}</span> browser games</a></h3><p>Play free without signing in. Try a daily puzzle, play with friends or sign in to track personal records and join selected global leaderboards.</p></article>
<article><h3><a href="/apps/">${apps.length} mobile titles</a></h3><p>${both} are on both the App Store and Google Play. Each app page lists supported devices, what you can try free and any optional purchases.</p></article>
<article><h3><a href="/read/">Illustrated stories</a></h3><p>Read together online or print a phonics book. Find more activities in our <a href="/guides/">learning guides</a>.</p></article>
</div>
<h2>Inside the studio</h2>
<p class="lead"><a href="/making-of/">See how we build our worlds in Blender</a>, from the curves of a toy car to the light inside a terrarium.</p>
<p>Watch <a href="${org.sameAs[0]}">SnackPack Universe on YouTube</a> or email <a href="mailto:support@snackpackuniverse.com">support@snackpackuniverse.com</a>.</p>`);
  page('games/3d','3D games for iPhone, iPad and Android','Explore toy car racing, wooden railways, marble mazes and 3D puzzles. See gameplay and store availability for each SnackPack game.','/apps/teeter-racers/assets/teeter.webp',`
<h1>3D games</h1>
<p class="lead">Race toy cars, tilt a marble maze or build a tiny railway. Pick a game to see what’s free and where to download it.</p>
<div class="shelves">
${games.map((a,i)=>`<a class="cover" href="/apps/${a.slug}/">
<img src="${img(a)}" alt="" ${i<3?'':'loading="lazy"'}>
<h2>${esc(a.name)}</h2><p>${esc(a.pitch)}</p>
<strong>${[a.apple && 'iPhone &amp; iPad',a.play && 'Android'].filter(Boolean).join(' · ')}</strong></a>`).join('\n')}
</div>
<p class="lead"><a href="/making-of/">See how we make the models →</a></p>`,games);
  page('making-of','Making games with Blender','Compare the Teeter Racers car from wireframe to paint, explore a Tiny Tracks level and see how SnackPack Studios uses Blender for its games and apps.','/making-of/paint.webp',`
<section class="spread">
<div><h1>Inside the toy garage</h1>
<p class="lead">How do you make a car feel small enough to race across a kitchen counter? Start with the wheels.</p>
<p>In <a href="/apps/teeter-racers/">Teeter Racers</a>, the wheel arches are cut out of the body in Blender. Each wheel sits where the game expects its axle to be, so the front tyres can turn as you steer.</p>
<p>Switch views to see the same model under the same lights. Look for the reflections along the roof and the stripe across the bonnet.</p></div>
<fieldset class="stages"><legend>Teeter Racers · Blender studio renders</legend>
${[['mesh','Wireframe'],['clay','Clay'],['paint','Paint']].map(([id,label])=>`<input type="radio" id="${id}" name="stage" ${id==='paint'?'checked':''}><label for="${id}">${label}</label><img src="/making-of/${id}.webp" alt="Toy hatchback in ${label.toLowerCase()} view" width="1080" height="720">`).join('\n')}
</fieldset>
</section>
<div class="shelves">
<article><img src="/apps/teeter-racers/assets/maps/kitchen.webp" alt="Kitchen Sink course with a ramp across the basin"><h2>Light the kitchen</h2><p>We bake the kitchen lighting into the track before the race. That gives the counter soft shadows without asking a phone to calculate all the light bouncing around the room on every frame.</p></article>
<article><img src="/making-of/grand-delivery.webp" alt="Grand Delivery island with the route laid across the tiles"><h2>Lay the rails</h2><p>This Blender study of Grand Delivery starts with the puzzle data in <a href="/apps/tiny-tracks/">Tiny Tracks</a>. The rail bends, bridge and island share a grid. Blender exports the island as a 3D model.</p></article>
<article><img src="/apps/good-luck-parking/first-park.webp" alt="Good Luck Parking gameplay on Maple Street"><h2>Take the wheel</h2><p>The painted cars in this <a href="/apps/good-luck-parking/">Good Luck Parking</a> screenshot have to fit real puzzle spaces. Try the turn yourself and watch the front bumper swing past the parked cars.</p></article>
</div>
<h2>More from the Blender workshop</h2>
<p>Some games use 3D models during play. Others use still pictures rendered in Blender, from character portraits to passport medals.</p>
<ul class="workshop">${blender.map(a=>`<li>${link(a)}<p>${esc(a.art.note)}</p></li>`).join('\n')}</ul>
<h2>From browser to phone</h2>
<p class="lead">In <a href="/apps/tilted-brass/">Tilted Brass</a>, Three.js draws the board as you tilt it. On the web, <a href="/play/kickabout/">SnackPack Kickabout</a> draws its football pitch on a 2D canvas. Weather effects layer over the action as the match unfolds.</p>`,blender);
  return {intro, markup:schema([org,website])};
}
