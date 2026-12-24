// Use the guide directory's navigation, theme, analytics and footer.
import fs from 'node:fs';
export function buildPicks({apps, groups, activities, badge, recommend, genres, read, save, esc, img, origin, insert}) {
  const index = 'guides/index.html';
  const base = read(index);
  const seen = new Set();
  const cards = [];
  const notes = [];
  const guides = Object.entries(groups).map(([slug,[title,intro,question,answer,...ids]])=>
    ({slug,title,intro,question,answer,ids}));
  for (const [slug,guide] of Object.entries(activities)) {
    if (groups[slug]) throw Error('Duplicate guide '+slug);
    guides.push({...guide,slug,ids:Object.keys(guide.picks)});
  }
  for (const {slug,title,intro,question,answer,ids,picks:tips} of guides) {
    const url = origin+'/guides/'+slug+'/';
    const picks = ids.map(id=>{
      const a = apps.find(a=>a.slug===id);
      if (!a || (!tips && seen.has(id)) || !genres[id] || (tips && !tips[id])) throw Error('Check guide membership for '+id);
      if (!tips) seen.add(id);
      return a;
    });
    const schema = {
      '@context':'https://schema.org', '@type':'CollectionPage', name:title, url,
      description:intro, publisher:{'@type':'Organization',name:'SnackPack Studios',url:origin+'/'},
      mainEntity:{'@type':'ItemList',itemListOrder:'https://schema.org/ItemListUnordered',
        itemListElement:picks.map((a,i)=>({'@type':'ListItem',position:i+1,name:a.name,url:origin+'/apps/'+a.slug+'/'}))}
    };
    const breadcrumbs = {'@context':'https://schema.org','@type':'BreadcrumbList',
      itemListElement:[['Home',origin+'/'],['Guides',origin+'/guides/'],[title,url]].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))};
    const main = `<main class="shell shop">
  <div class="shop-intro">
    <a class="text-link" href="/guides/#picks">SnackPack staff picks</a>
    <h1>${esc(title)}</h1>
    <p>${esc(intro)}</p>
    <p>We make these apps at SnackPack Studios. Each is ad-free with an optional one-time unlock.</p>
  </div>
  <div class="shop-grid">
${picks.map(a=>`    <article class="shop-card">
      <a class="shop-detail" href="/apps/${a.slug}/">
        <img src="${img(a)}" alt="" decoding="async">
        ${badge(a)}
        <h2>${esc(a.name)}</h2>
        <p class="shop-terms">${esc(genres[a.slug][0])} · ${[a.play&&'Android',a.apple&&'iPhone &amp; iPad'].filter(Boolean).join(' · ')}</p>
        <p>${tips ? esc(tips[a.slug]) : recommend(a)}</p>
        <p><b>Try free</b> · ${esc(a.free)}</p>
        <p><b>Optional unlock</b> · ${esc(a.extra)}</p>
        <p class="text-link">Explore ${esc(a.name)} →</p>
      </a>
      ${['snack-haul','tabletop-hole','peg-pop-pinball'].includes(a.slug)?'<a class="shop-more" href="/play/labs/'+a.slug+'/">Try '+esc(a.name)+' in your browser →</a>':''}
    </article>`).join('\n')}
  </div>
  <section class="studio-promise">
    <h2>${esc(question)}</h2>
    <p>${esc(answer)}</p>
    <div class="shop-links"><a href="/apps/">Compare all apps →</a><a href="/guides/#picks">More staff picks →</a></div>
  </section>
</main>`;
    const head = `<title>${esc(title)} | SnackPack Studios</title>
<meta name="description" content="${esc(intro)}">
<link rel="canonical" href="${url}">
<link rel="icon" href="/assets/favicon-32.png">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(intro)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${origin+img(picks[0])}">
<link rel="stylesheet" href="/assets/fonts/fonts.css">
<link rel="stylesheet" href="/site.css">
<link rel="stylesheet" href="/apps/catalog.css">
<script type="application/ld+json">${JSON.stringify(schema)}</script>
<!-- breadcrumbs:generated -->
<script type="application/ld+json">
${JSON.stringify(breadcrumbs,null,2)}
</script>
<!-- /breadcrumbs:generated -->`;
    const page = base.replace(/<title>[\s\S]*?<!-- \/breadcrumbs:generated -->/,()=>head)
      .replace(/<main>[\s\S]*?<\/main>/,()=>main).replaceAll('href="../','href="/');
    const dir = 'guides/'+slug;
    if (!fs.existsSync(dir) && !process.argv.includes('--check')) fs.mkdirSync(dir);
    save(dir+'/index.html',page.replace(/ +$/gm,''));
    cards.push(`      <a class="pick-link" href="./${slug}/">${esc(title)} <span aria-hidden="true">→</span></a>`);
    notes.push('- ['+title+']('+url+') — '+picks.map(a=>a.name).join(', '));
  }
  if (seen.size!==apps.length) throw Error('Add every released app to a guide');
  cards.splice(Object.keys(groups).length,0,'      <h3>By activity and occasion</h3>');
  save(index,insert(base,'app-picks',cards.join('\n')));
  return notes;
}
