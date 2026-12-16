// Use the guide directory's navigation, theme, analytics and footer.
import fs from 'node:fs';
export function buildPicks({apps, groups, genres, read, save, esc, img, origin, insert}) {
  const index = 'guides/index.html';
  const base = read(index);
  const seen = new Set();
  const cards = [];
  const notes = [];
  for (const [slug,[title,intro,question,answer,...ids]] of Object.entries(groups)) {
    const url = origin+'/guides/'+slug+'/';
    const picks = ids.map(id=>{
      const a = apps.find(a=>a.slug===id);
      if (!a || seen.has(id) || !genres[id]) throw Error('Check guide membership for '+id);
      seen.add(id);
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
    <p>We make these apps. Our picks are grouped by activity. All are ad-free with an optional one-time unlock per app.</p>
  </div>
  <div class="shop-grid">
${picks.map(a=>`    <article class="shop-card">
      <a class="shop-detail" href="/apps/${a.slug}/">
        <img src="${img(a)}" alt="" decoding="async">
        <h2>${esc(a.name)}</h2>
        <p class="shop-terms">${esc(genres[a.slug][0])} · ${[a.play&&'Android',a.apple&&'iPhone &amp; iPad'].filter(Boolean).join(' · ')}</p>
        <p>${esc(a.pitch)}</p>
        <p><b>Try free</b> · ${esc(a.free)}</p>
        <p><b>Optional unlock</b> · ${esc(a.extra)}</p>
        <p class="text-link">Explore ${esc(a.name)} →</p>
      </a>
      ${['snack-haul','tabletop-hole'].includes(a.slug)?'<a class="shop-more" href="/play/labs/'+a.slug+'/">Try '+esc(a.name)+' in your browser →</a>':''}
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
    cards.push(`      <article class="app-card"><div class="app-card-top">
        <span class="app-index">Staff picks</span>
        <h2><a class="text-link" href="./${slug}/">${esc(title)}</a></h2><p>${esc(intro)}</p>
      </div></article>`);
    notes.push('- ['+title+']('+url+') — '+picks.map(a=>a.name).join(', '));
  }
  if (seen.size!==apps.length) throw Error('Add every released app to a guide');
  save(index,insert(base,'app-picks',cards.join('\n')));
  return notes;
}
