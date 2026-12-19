import {statSync} from "node:fs";
import {fileURLToPath} from "node:url";

export const days = [
  ["nutmeg-and-the-tree-that-wouldnt-come", "Tree day", "Which decoration would Nutmeg choose first?", "tree", "Decorate a tree"],
  ["vincent-van-mouse-and-the-christmas-shadow-show", "Workshop shadows", "Use a torch to make a shadow with a toy. Can someone guess what it is?", "shadows", "Match the shadows"],
  ["the-star-that-fell-on-the-longest-night", "A woodland night", "Find the smallest star in the snowy wood. Ask a grown-up to help cut out your own.", "star", "Make the star"],
  ["biscuit-bouncer-and-the-great-sledge-race", "Ready to race", "Who would stop in the middle of a race to help a friend? Draw a sledge for two.", "sleigh", "Colour the reindeer"],
  ["dough-mino-and-the-parcel-mix-up", "Wrapping night", "Four labels have blown away. Which two presents jingle?", "parcels", "Solve the parcel puzzle"],
  ["one-more-story-before-santa", "Christmas Eve", "Count out cookies for Santa. What would a little reindeer like?", "delivery", "Help Santa deliver"],
  ["the-last-parcel-under-the-tree", "Christmas morning", "A little lump of coal becomes a snowman’s smile. Draw a gift you can give without wrapping it. Could you share a story or save someone a seat?", "gifts", "Make a gift card"]
];
const sheets = {
  workshop: "Santa’s stocking workshop", cookies: "Cookies with Mrs Claus",
  sleigh: "A sleigh in the night", picnic: "A summer Christmas gift"
};
const base = "/read/events/christmas/activities/";
function size(href) {
  const kb = Math.ceil(statSync(fileURLToPath(new URL("../.."+href,import.meta.url))).size/1024);
  return kb < 1024 ? kb+" KB" : (kb/1024).toFixed(1)+" MB";
}
function file(href,label,name=label) {
  return `<a href="${href}" download aria-label="${name}">${label} <small>· ${size(href)}</small></a>`;
}
function pair(id) {
  const name=sheets[id] || (id==="friends"?"Santa and friends pack":"Christmas paper crafts");
  return ["a4","letter"].map(s=>file(base+id+"-"+s+".pdf",s==="a4"?"A4 PDF":"US Letter PDF",(s==="a4"?"A4 PDF":"US Letter PDF")+" · "+name)).join(" ");
}
function preview(id,title,links,small=false) {
  return `<article id="${id}" class="x-sheet" data-x-view="${id}"><img loading="lazy" width="325" height="460" src="${base}${id}${small?"-a4":""}.webp" alt="${title} colouring preview"><div><h3>${title}</h3><p>${small?"Big shapes · 1 page":"Detailed · 4 pages · A4"}</p>${links}</div></article>`;
}
export function christmasWeek({event, cards, ages, picture, banner, countdown, tonight, advent, library, summer, byAge, guide, monthly, about, phonics}) {
  const picks = days.map(([slug,theme,prompt,target,action],i)=>{
    const c = cards.get(slug);
    const special=event.tonightSpecial[slug];
    return `<article data-dec="${19+i}" class="x-day">
    <a class="read-event-tonight-pick" href="../../${slug}/">${picture(c,"../../","100px")}<span><span class="eyebrow">${19+i} Dec · ${special?.label || theme}</span><strong>${c.title}</strong><span>${ages(c)} · ${i===5?"8–12 min":i===6?"12–18 min":c.pages+" pages"} →</span></span></a>
    <div><p>${prompt}</p><a class="x-go" href="#${target}">${action}</a>${i===6?' <a class="x-go" href="../../bark-b-q-and-the-long-christmas-table/">Read the summer story</a>':""}</div></article>`;
  }).join("\n");
  const packs=event.printables.filter(p=>p.href.includes("/colouring-")).map(({href,label})=>{
    const id=href.split("/").pop().slice(0,-4);
    return preview(id,label.replace(/^Colour /,""),file(base+id+".pdf","First page","First page · "+label)+file(href,"All 4 pages",label)+`<a href="../../${id.slice(10)}/" aria-label="Read the story · ${label.slice(7)}">Read the story →</a>`);
  }).join("\n");
  const crafts=event.printables.filter(p=>!p.href.includes("/colouring-")).map(({href,label})=>file(href,label+" · A4")).join(" ");
  return `<section class="read-event-hero x-hero" ${countdown}><div class="shell">
<p class="read-event-crumbs"><a href="/read/">Reads</a> › <a href="/read/events/">Holidays and events</a> › Christmas</p>
${banner}<span class="eyebrow" data-event-countdown>Free Christmas picture books</span>
<h1>Christmas stories</h1><p class="x-intro">13 woodland stories, 1 summer tale and 28 colouring pages. Free to read and print. No ads or sign-up.</p>
<div class="x-letter"><a href="#advent-twenty-four-letters-before-christmas">Twenty-Four Letters Before Christmas</a><a class="x-go" id="letter" href="#advent-twenty-four-letters-before-christmas">See all 24 letters</a></div>
<nav class="x-nav" aria-label="Christmas shortcuts">
<a href="#printables">Colour &amp; print</a><a href="#play">Activities</a><a href="#books">All stories</a><a href="#summer-christmas">Summer Christmas</a><a href="#read-by-age">Choose by age</a></nav>
<div class="read-event-tonight" data-read-tonight>${tonight}</div>
<div id="week"><h2>Seven days of Christmas</h2><p id="week-note">19–25 December · Pick any day</p>
<div id="dates" hidden><button aria-label="Previous day">‹</button>${days.map((d,i)=>`<button data-date="${i+19}" aria-label="${i+19} December, ${d[1]}">${i+19}</button>`).join("")}<button aria-label="Next day">›</button></div>
<div aria-live="polite">${picks}</div>
<div id="week-tools" hidden><button id="finished" aria-pressed="false">☆ Mark day complete</button><button id="today">Back to today</button></div></div></div></section>
${advent}
<section class="shell x-block" id="play"><h2>Christmas activities</h2><p>Play together, then choose a story or a sheet to print.</p>
<p><a href="../../the-littlest-christmas-jar/">Play along with The Littlest Christmas Jar</a> · Ages 3–5. Help Fern find the decorations and light the tree.</p>
<details id="tree"><summary>Decorate and colour a tree</summary><p>Choose a colour and a pattern. Tap the six circles to hang baubles, then colour the branches and gifts. Try a different topper.</p><div id="tree-game"></div><a href="../../nutmeg-and-the-tree-that-wouldnt-come/">Read Nutmeg’s story</a></details>
<details id="shadows"><summary>Match the workshop shadows</summary><p>Vincent has switched on his lantern. Can you find each toy by its shadow?</p><div id="shadow-game"></div><a href="../../vincent-van-mouse-and-the-christmas-shadow-show/">Read Vincent’s story</a> · <a href="#workshop">Colour the workshop</a></details>
<details id="parcels"><summary>Parcel Puzzle · Who gets which gift?</summary><p>Professor Hooten needs a long parcel. Hen-Berry’s is very heavy. Pork-ulele’s jingles. Luckybug’s has a paw print.</p><div id="parcel-game"></div><a href="../../dough-mino-and-the-parcel-mix-up/">Read the Parcel Mix-Up</a></details>
<details id="delivery"><summary>Help Santa deliver the presents</summary><p>Mrs Claus has baked a tray of cookies. A little reindeer is waiting outside.</p><div id="santa-game"></div><a href="../../one-more-story-before-santa/">Read One More Story Before Santa</a> · <a href="#cookies">Colour Mrs Claus</a></details>
<noscript>Turn on JavaScript to play online or choose a printable activity below.</noscript>
<div id="star" class="x-links">${crafts}</div><a href="#week">Back to the seven days ↑</a></section>
<section id="printables" class="shell x-block"><h2>Christmas colouring pages</h2><p>Four new pictures for little hands. Choose a page below or print the whole set.</p>
<div class="x-links"><strong>All four Santa &amp; friends pages</strong> ${pair("friends")}</div>
<div class="x-grid">${Object.entries(sheets).map(([id,title])=>preview(id,title,pair(id),true)).join("\n")}</div>
<h2>24 story colouring pages</h2><p>Try one page or print the whole pack. Choose “Fit” for US Letter paper.</p><div class="x-grid">${packs}</div>
<div id="gifts" class="x-links"><strong>Gift tags, a card and a bookmark</strong> ${pair("gifts")}</div>
<a href="/read/colouring/">More free colouring sheets →</a> · <a href="#week">Back to the seven days ↑</a></section>
${summer}
${byAge}
${library}
${guide}
<div class="shell x-block">${about}${phonics}</div>
${monthly}
<aside class="shell x-block"><h2>For grown-ups</h2><p>Every story and activity here is free and ad-free. If your family enjoyed them, an optional gift helps us make more.</p><a class="x-go" href="https://buy.stripe.com/14A00k7Gi4TF3wl6AL0VO04?client_reference_id=read-christmas-footer">Support SnackPack from US$3</a></aside>
<script src="../../events.js"></script><script defer src="../../advent.js"></script><script defer src="./week.js"></script>`;
}
