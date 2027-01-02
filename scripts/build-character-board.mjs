import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { replaceMarkerBlock } from "./lib/marker-block.mjs";
import { isPublicBookEntry, publishedOriginals } from "./lib/character-release.mjs";
import { withBreadcrumbs } from "./lib/breadcrumbs.mjs";

const site = new URL("../", import.meta.url);
const check = process.argv.includes("--check");
const from = process.argv.find(arg => arg.startsWith("--source="))?.slice(9);
const read = file => fs.readFileSync(file, "utf8");
const local = file => new URL(file, site);
const json = data => JSON.stringify(data, null, 2) + "\n";
const snapshot = "data/character-board.json";
const releasedApps = {
  "snackpack-1-abcs-alphabet": "SnackPack ABC",
  "snackpack-2-123s-counting": "SnackPack 123",
  "snackpack-3-spelling-sentences": "Sentences & Spelling",
  "snackpack-4-math-arithmetic": "Basic Math",
  "snackpack-7-mathematics": "SnackPack Mathematics",
  "snackpack-8-earth-science": "Earth Science",
  "snackpack-9-space-math": "Space Math",
  "snackpack-11-prehistoric-pals": "Prehistoric Pals",
  "snackpack-12-zoo-world": "Zoo World",
  "snackpack-13-garden-world": "Garden World",
};
const appRoutes = {
  "snackpack-prehistoric-pals": "snackpack-11-prehistoric-pals",
  "snackpack-zoo-world": "snackpack-12-zoo-world",
  "snackpack-garden-world": "snackpack-13-garden-world",
};
const fields = ["id", "name", "kind", "greeting", "moment", "book", "alt", "family", "animal", "fact", "aliases", "app", "colouring", "status", "pronouns", "greetings", "group"];

function output(file, text) {
  if (/^(characters|animals)\/.*index\.html$/.test(file)) {
    const route = "/" + file.slice(0, -"index.html".length);
    const description = text.match(/<p class="cast-lead">([^<]+)<\/p>/)?.[1];
    assert(description, `Missing page description for ${route}`);
    text = text.replace("<title>", `<link rel="canonical" href="https://www.snackpackuniverse.com${route}">\n<meta name="description" content="${description}">\n<title>`);
    const id = file.match(/^(?:characters|animals)\/([^/]+)\/index\.html$/)?.[1];
    if (id && !["clues", "colouring"].includes(id)) {
      const media = `characters/media/${id}-share.jpg`;
      assert(fs.existsSync(local(media)) && fs.statSync(local(media)).size <= 120_000, `Missing or oversized ${media}`);
      const title = text.match(/<title>(.*?) \| SnackPack Universe<\/title>/)?.[1];
      assert(title, route);
      const origin = "https://www.snackpackuniverse.com";
      const tags = [
        `<meta property="og:title" content="${title}">`,
        `<meta property="og:description" content="${description}">`,
        `<meta property="og:image" content="${origin}/${media}">`,
        `<meta property="og:image:width" content="1200">`,
        `<meta property="og:image:height" content="630">`,
        `<meta property="og:url" content="${origin}${route}">`,
        `<meta name="twitter:card" content="summary_large_image">`,
      ];
      text = text.replace("</head>", tags.join("\n") + "\n</head>");
    }
    text = withBreadcrumbs(text, file);
  }
  const destination = local(file);
  // A Codex edit should leave unrelated generated profiles untouched on CRLF checkouts.
  if (fs.existsSync(destination) && read(destination).replaceAll('\r\n', '\n') === text.replaceAll('\r\n', '\n')) return;
  if (check) assert.fail(`Regenerate ${file}`);
  fs.mkdirSync(new URL("./", destination), { recursive: true });
  fs.writeFileSync(destination, text);
}

const pick = (object, keys) => Object.fromEntries(keys.filter(key => Object.hasOwn(object, key)).map(key => [key, object[key]]));
const data = from ? JSON.parse(read(path.join(from, "shared-assets/text/characters/catalog.json"))) : JSON.parse(read(local(snapshot)));
const publicRecords = data.characters.filter(record => data.version === 2 ? record.status === "public" : (record.status ?? "public") === "public");
if (from) {
  for (const record of publicRecords) {
    assert(fs.existsSync(path.join(from, record.source)), record.source);
    assert(fs.existsSync(path.join(from, record.portrait)), record.portrait);
    if (record.variant) assert(fs.existsSync(path.join(from, record.variant.source)), record.variant.source);
  }
}

const releases = publishedOriginals(site);
const publicIds = new Set(publicRecords.map(record => record.id));
const characters = publicRecords.map(record => ({
  ...pick(record, fields),
  ...(record.art && {art: pick(record.art, ["page", "caption"])}),
  ...(record.variant && {variant: pick(record.variant, ["caption"])}),
  ...(record.relationships && {relationships: record.relationships.filter(edge => publicIds.has(edge.to))
    .map(edge => pick(edge, ["to", "type"]))}),
  ...(record.apps || record.webApps ? {webApps: (record.apps?.map(binding => appRoutes[binding.app] ?? binding.app) ?? record.webApps)
    .filter(id => Object.hasOwn(releasedApps, id) && fs.existsSync(local(`apps/${id}/index.html`)))} : {}),
  ...(record.appearances && {appearances: record.appearances
    .filter(appearance => appearance.kind === "book" && isPublicBookEntry(appearance, appearance.id, releases))
    .map(appearance => pick(appearance, ["kind", "id", "role"]))}),
}));
const animals = data.animals.map(animal => pick(animal, ["id", "name", "fact", "sourceName", "source"]));
const seasonal = new Map((data.seasonalRounds ?? [])
  .filter(round => isPublicBookEntry(round, round.book, releases)).map(round => [round.answer, round]));
const rounds = data.rounds.map(round => seasonal.get(round.answer) ?? round);
assert(rounds.length > 0, "Publish at least one complete clue round");
assert.equal(new Set(rounds.map(round => round.answer)).size, rounds.length);
assert.equal(rounds.length, characters.length);
const byId = new Map(characters.map(record => [record.id, record]));
const animalById = new Map(animals.map(record => [record.id, record]));
const portrait = (id, width) => `/characters/media/${id}-${width}.webp`;
assert.equal(byId.size, characters.length);
assert.equal(animalById.size, animals.length);
for (const record of characters) {
  assert.match(record.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  if (record.book) assert(fs.existsSync(local(`read/${record.book[0]}/index.html`)), record.book[0]);
  if (record.app) assert(fs.existsSync(local(`apps/${record.app[0]}/index.html`)), record.app[0]);
  for (const relative of record.family ?? []) assert(byId.has(relative) && relative !== record.id);
  if (record.animal) assert(animalById.has(record.animal));
  if (record.variant) assert(fs.existsSync(local(`characters/media/${record.id}-variant.webp`)), record.id);
  if (record.art) {
    assert(record.book, record.id);
    assert.match(record.art.page, /^p\d{2}$/);
    assert(record.art.caption?.trim());
    for (const size of ["480w", "800w"]) {
      assert(fs.existsSync(local(`read/${record.book[0]}/pages/${record.art.page}-${size}.webp`)), record.id);
    }
  }
  for (const width of [240, 480, 960]) assert(fs.existsSync(local(portrait(record.id, width).slice(1))), portrait(record.id, width));
}
for (const round of rounds) {
  assert(byId.has(round.answer));
  assert.equal(round.clues.length, 3);
  const [firstClue] = round.clues;
  const candidates = firstClue[1];
  assert.equal(candidates.length, 6, "Each mystery needs six candidates");
  assert(candidates.every(id => byId.has(id)));
  let preceding = candidates;
  for (const [clue, matches] of round.clues) {
    assert(clue.trim());
    assert.equal(new Set(matches).size, matches.length);
    assert(matches.every(id => preceding.includes(id)), clue);
    assert(matches.includes(round.answer), clue);
    preceding = matches;
  }
  assert.deepEqual(preceding, [round.answer]);
}
output(snapshot, json({
  characters,
  animals,
  rounds: rounds.map(({answer, clues, explanation}) => ({answer, clues, explanation})),
}));

const escape = value => String(value).replace(/[&<>"']/g, character => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
const heading = (label, title, lead) => `<p class="cast-kicker">${label}</p><h1>${title}</h1><p class="cast-lead">${lead}</p>`;
const button = (href, name, primary = false) => `<a class="cast-button${primary ? " cast-button-primary" : ""}" href="${href}">${name}</a>`;
const profileHref = id => `/characters/${id}/`;
const animalHref = id => `/animals/${id}/`;
const link = (href, label) => `<a href="${href}">${escape(label)}</a>`;
const brand = `<a class="cast-brand" href="/"><img src="/assets/snackpack-mark-96.png" width="38" height="38" alt="">SnackPack Studios</a>`;
const bookLink = record => link(`/read/${record.book[0]}/`, record.book[1]);
function storyArt(record) {
  const base = `/read/${record.book[0]}/pages/${record.art.page}`;
  return `<details class="cast-detail cast-art"><summary>See a picture from the story</summary>
<figure><img src="${base}-480w.webp" srcset="${base}-480w.webp 480w, ${base}-800w.webp 800w" sizes="(max-width: 680px) 90vw, 420px" width="480" height="720" alt="" loading="lazy" decoding="async"><figcaption>${escape(record.art.caption)}</figcaption></figure></details>`;
}
function alternatePortrait(record) {
  return `<details class="cast-detail cast-art"><summary>See another portrait</summary>
<figure><img src="/characters/media/${record.id}-variant.webp" width="480" height="480" alt="" loading="lazy" decoding="async"><figcaption>${escape(record.variant.caption)}</figcaption></figure></details>`;
}

function page(title, body, script = "") {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} | SnackPack Universe</title>
<link rel="stylesheet" href="/assets/fonts/fonts.css">
<link rel="stylesheet" href="/site.css">
<link rel="stylesheet" href="/characters/characters.css">
<script>
try {
  const saved = localStorage.getItem("snackpack.theme.v1");
  if (["cream", "light", "dark"].includes(saved)) document.documentElement.dataset.theme = saved;
} catch {}
document.documentElement.dataset.themeDefault = "cream";
</script>
<script src="/theme.js" defer></script>${script}
</head>
<body class="cast-site">
<header class="cast-header"><div class="cast-shell">${brand}<nav aria-label="Primary"><a href="/characters/">Characters</a><a href="/animals/">Animals</a><a href="/read/">Reads</a></nav><div data-theme-slot></div></div></header>
<main class="cast-shell">
${body}
</main>
<footer class="cast-footer"><div class="cast-shell"><a href="/characters/">Meet the Characters</a><a href="/characters/colouring/">Colouring pages</a><a href="/read/events/">Holiday stories</a><a href="/terms/#art-and-asset-rights">Art &amp; asset rights</a><p>Original SnackPack art and assets © SnackPack Studios.</p></div></footer>
</body>
</html>
`;
}

const picture = (record, {large = false, eager = false} = {}) => `<img src="${portrait(record.id, large ? 480 : 240)}" srcset="${[240,480,960].map(width => `${portrait(record.id, width)} ${width}w`).join(", ")}" sizes="${large ? "(max-width: 680px) 90vw, 420px" : "(max-width: 540px) 45vw, 300px"}" width="${large ? 480 : 240}" height="${large ? 480 : 240}" alt="${large ? escape(record.alt) : ""}" ${eager ? "fetchpriority=\"high\"" : "loading=\"lazy\""} decoding="async">`;
const groups = {
  birds: "Birds", mammals: "Mammals", reptiles: "Reptiles",
  bugs: "Bugs and creepy-crawlies", "sea-creatures": "Sea creatures",
};
const storyTitles = new Map();
for (const character of characters) {
  for (const { id } of character.appearances ?? []) {
    if (storyTitles.has(id)) continue;
    const html = read(local(`read/${id}/index.html`));
    const title = html.match(/<meta property="og:title" content="([^"]+)"/)?.[1] ??
      html.match(/<title>([^|<]+)/)?.[1]?.trim();
    assert(title, id);
    storyTitles.set(id, title.replace(/&amp;/g, "&").replace(/&quot;/g, '"'));
  }
}
const stories = [...storyTitles].sort((a, b) => a[1].localeCompare(b[1], "en"));
const options = (entries) => entries.map(([id, label]) => `<option value="${id}">${escape(label)}</option>`).join("");
const cards = characters.map(record => `<li data-cast-search="${escape([record.name, record.kind, ...(record.aliases ?? [])].join(" "))}" data-cast-group="${escape(record.group ?? "")}" data-cast-stories="${(record.appearances ?? []).map(appearance => escape(appearance.id)).join(" ")}"><a class="cast-card" href="${profileHref(record.id)}">${picture(record)}<span><strong>${escape(record.name)}</strong><small>${escape(record.kind)}</small></span></a></li>`).join("\n");
output("characters/index.html", page("Meet the Characters", `<section class="cast-welcome">
<div class="cast-welcome-copy">${heading("SnackPack character board", "Hi! Come meet<br>the SnackPack crew.", "Find the friends from your favourite stories. Then see if you can guess who’s behind the library door.")}
<div class="cast-actions">${button("#crew", "Meet the crew", true)}${button("/characters/clues/", "Play the clue game")}${button("/snackverse/", "Snackverse Codex")}${button("/snackverse/#reads", "Friends from Reads")}</div></div>
<picture class="cast-welcome-art"><source srcset="/characters/media/library-720.webp 720w, /characters/media/library-1200.webp 1200w" sizes="(max-width: 680px) 94vw, 620px"><img src="/characters/media/library-720.webp" alt="Professor Hooten shows Hen-Berry and the twins the library’s five clocks" width="720" height="648" fetchpriority="high"></picture>
</section>
<section id="crew" class="cast-section"><div class="cast-section-top"><div><p class="cast-kicker">From the stories and apps</p><h2>Pick a face to say hello</h2></div><p>Find their stories, favourite props and family.</p></div>
<div class="cast-search" data-cast-filter hidden><label for="cast-search">Find a character</label><input id="cast-search" type="search" placeholder="Name or animal"><label for="cast-group">Animal group</label><select id="cast-group"><option value="">All</option>${options(Object.entries(groups))}</select><label for="cast-story">Explore by story</label><select id="cast-story"><option value="">All stories</option>${options(stories)}</select><p role="status" data-cast-count></p></div>
<ul class="cast-board">${cards}</ul></section>
<section aria-label="More to explore" class="cast-extras"><a href="/animals/"><strong>Meet the animals</strong><span>Explore real animals, from quiet owls to swimming penguins.</span></a><a href="/characters/colouring/"><strong>Print and colour</strong><span>Scenes from the SnackPack stories.</span></a></section>`, "\n<script src=\"/characters/board.js\" defer></script>"));


const snackverse = JSON.parse(read(local("data/snackverse.json")));
const storeListings = new Map(JSON.parse(read(local("data/app-catalog.json"))).map(app => [`/apps/${app.slug}/`, app]));
assert(!snackverse.unannounced && !snackverse.planned, "This is the private Codex. Write the public copy with canon/tools/publish.mjs");
const placeById = new Map(snackverse.places.map(place => [place.id, place]));
assert.equal(placeById.size, snackverse.places.length);
const gameRoute = id => snackverse.gamePaths?.[id] ?? `/apps/${id}/`;
// A game with no public page yet links to its own entry in the guide.
const unfinished = id => snackverse.inDevelopment.includes(id) && !fs.existsSync(local(gameRoute(id).slice(1) + "index.html"));
const backpackGame = "backpack-side-quests";
const backpackGuide = snackverse.visitGuides[backpackGame];
const hamelotRoads = new Map();
for (const road of backpackGuide.roads) {
  assert.match(road.id, /^[a-z-]+$/);
  for (const stop of [road.name, ...road.sites]) {
    assert(placeById.get("hamelot").landmarks.includes(stop) && !hamelotRoads.has(stop), stop);
    hamelotRoads.set(stop, "#backpack-" + road.id);
  }
}
const gameLinks = ids => ids.map(id => {
  if (id === backpackGame) return link("#backpack-guide", snackverse.games[id]);
  if (id === "teeter-racers") return link("#teeter-guide", snackverse.games[id]);
  if (id === "scribble-parade") return link("#scribble-guide", snackverse.games[id]);
  if (id === "lilyhook-bay") return link("#lilyhook-guide", snackverse.games[id]);
  if (id === "tiny-tracks") return link("#tracks-guide", snackverse.games[id]);
  if (id === "peg-pop-pinball") return link("#pinball-guide", snackverse.games[id]);
  if (id === "good-luck-parking") return link("#parking-guide", snackverse.games[id]);
  if (unfinished(id)) return link(`#visit-${id}`, snackverse.games[id]);
  const route = gameRoute(id);
  assert(snackverse.games[id] && /^\/[a-z0-9/-]+\/$/.test(route) && fs.existsSync(local(route.slice(1) + "index.html")), id);
  return link(route, snackverse.games[id]);
}).join(" · ");
const landmarkList = places => places.map(({id, name, landmarks}) => landmarks.map(landmark =>
  `<li>${id === "hamelot" && hamelotRoads.has(landmark) ? link(hamelotRoads.get(landmark), landmark) : escape(landmark)} · ${escape(name)}</li>`).join("")).join("\n");
const alsoCalled = id => snackverse.alsoKnownAs[id] ? `<br>Also called ${snackverse.alsoKnownAs[id].map(escape).join(", ")}` : "";
const gameNames = id => Object.entries(snackverse.gameNames?.[id] ?? {}).map(([game, name]) => `<br>Known as ${escape(name)} in ${escape(snackverse.games[game])}`).join("");
// Optional portrait: snackverse/crew/<id>.webp.
const crewImage = person => `<img src="/snackverse/crew/${person.id}.webp" alt="" width="96" height="96" loading="lazy">`;
const personPortrait = person => fs.existsSync(local("snackverse/crew/"+person.id+".webp")) ? crewImage(person) + "<br>" : "";
const previousName = person => {
  const names = snackverse.alsoKnownAs[person.id];
  if (!names?.length || person.kind !== "machine" || !person.appearances.includes("brasshawk")) return "";
  return `<details><summary>Earlier name</summary>${names.map(escape).join(", ")}</details>`;
};
const worldCharacter = person => {
  const place = placeById.get(person.place);
  assert(place, person.id);
  const former = previousName(person);
  return `<li id="${escape(person.id)}">${personPortrait(person)}<strong>${escape(person.name)}</strong> · ${escape(person.role)} · ${link(`#${place.id}`, place.name)}${former ? "" : alsoCalled(person.id)}${gameNames(person.id)}${person.look ? `<br>${escape(person.look)}` : ""}${person.bio ? `<br>${escape(person.bio)}` : ""}<br>${gameLinks(person.appearances)}${former}</li>`;
};
for (const id of Object.keys(snackverse.animalAppearances)) assert(byId.has(id), id);
const worldAnimal = record => {
  const games = snackverse.animalAppearances[record.id];
  return `<li>${link(profileHref(record.id), record.name)} · ${escape(record.kind)}${alsoCalled(record.id)}${gameNames(record.id)}${games ? `<br>${gameLinks(games)}` : ""}</li>`;
};
const residents = [...snackverse.people, ...snackverse.otherCharacters];
const villains = residents.filter(person => person.villain), humans = residents.filter(person => person.kind === "human" && !person.villain);
const locals = residents.filter(person => !villains.includes(person) && !humans.includes(person));
const hostById = new Map([...characters,...residents].map(record => [record.id,record]));
assert.equal(hostById.size, characters.length+residents.length);
assert.equal(new Set(snackverse.parkingTour.map(stop=>stop.place)).size, snackverse.parkingTour.length);
const routeGuide = snackverse.parkingTour.map(({place, landmark, host, icon, tint, request}) => {
  const region=placeById.get(place), guide=hostById.get(host);
  assert(region?.landmarks.includes(landmark) && region.appearances.includes("good-luck-parking"),place);
  assert(guide && (snackverse.animalAppearances[host] ?? guide.appearances).includes("good-luck-parking"),host);
  assert(/^#[a-f0-9]{6}$/.test(tint) && /^[AMHVLTQamvhltqz\d., -]+$/.test(icon),place);
  return `<article class="cast-detail"><svg width="42" height="42" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="${tint}"/><path transform="translate(4 4)" d="${icon}" stroke="white" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>
<h3>${escape(landmark)}</h3><p>${link("#"+place,region.name)} · ${link(byId.has(host)?profileHref(host):"#"+host,guide.name)}</p><p>“${escape(request)}”</p></article>`;
}).join("\n");
// Derive the game index from appearances so a local can become a return visitor.
const bayCrew=residents.filter(p=>p.appearances.includes("lilyhook-bay") && !p.role.startsWith("Legendary fish")).map(p=>{
  const icon="snackverse/crew/"+p.id+".svg";
  assert(fs.existsSync(local(icon)),icon);
  return `<article class="cast-detail"><img width="96" height="96" src="/${icon}" alt="" loading="lazy">
<h3>${link("#"+p.id,p.name)}</h3><p>${escape(p.role)} · ${link("#"+p.place,placeById.get(p.place).name)}</p>
<p>${escape(p.id==="captain-comb"?"In a navy cap and honey-gold beard, Captain Comb keeps the quay moving. He welcomes anglers to the order board while Captain Brine steers the ferry.":p.bio)}</p></article>`;
}).join("\n");
const visitName = (person, game) => {
  const name = snackverse.gameNames?.[person.id]?.[game];
  return name ? name + " (" + person.name + ")" : person.name;
};
const visits = Object.entries(snackverse.games).map(([id,name]) => {
  const inGame = list => list.filter(item => item.appearances.includes(id));
  const stops = inGame(snackverse.places).map(place => link("#"+place.id,place.name));
  const cast = inGame(residents);
  const patrol = id === "harbour-havoc" || id === "dig-deep";
  const guests = patrol ? [] : cast.map(person => link("#"+person.id,visitName(person, id)));
  const gallery = patrol ? `<div class="patrol-faces">${cast.map(person => {
    assert((person.kind === "human" || (id === "dig-deep" && person.id === "piper-bellcut" && person.kind === "animal")) && personPortrait(person), person.id);
    return `<a href="#${person.id}">${crewImage(person)}<span>${escape(visitName(person, id))}</span></a>`;
  }).join("")}</div>` : "";
  for (const [animal,games] of Object.entries(snackverse.animalAppearances)) {
    if (games.includes(id)) guests.push(link(profileHref(animal),visitName(byId.get(animal), id)));
  }
  if (id === "teeter-racers") stops.push(link("#teeter-guide", "Drivers and courses"));
  if (id === "brasshawk") stops.push(link("#harbour-views", "Beacon Coast from the air"));
  if (id === "tiny-tracks") stops.push(link("#harbour-views", "Honey Harbour by rail"));
  if (id === "hamelot") stops.push(link("#hamelot-guide", "The castle"), link("#backpack-guide", "The roads beyond the castle"));
  if (id === backpackGame) stops.push(link("#backpack-guide", "Illustrated road guide"));
  const app = unfinished(id) ? "" : link(gameRoute(id), "About " + name);
  const guide = snackverse.visitGuides?.[id];
  const cases = guide?.cases?.length
    ? `<ol>${guide.cases.map(title => `<li>${escape(title)}</li>`).join("")}</ol>` : "";
  const introduction = guide ? `<h4>${escape(guide.title)}</h4><p>${escape(guide.text)}</p>${cases}` : "";
  const listing = storeListings.get(gameRoute(id));
  const stores = [listing?.apple && "App Store", listing?.play && "Google Play"].filter(Boolean);
  const status = listing?.comingSoon ? "Preview" : unfinished(id) ? "In development" : stores.join(" and ");
  return `<details class="cast-detail" id="visit-${id}"><summary><strong>${escape(name)}</strong>${status ? " · " + status : ""}</summary>
${introduction}${[stops.join(" · "), guests.join(" · ")].filter(Boolean).map(row => "<p>" + row + "</p>").join("")}${gallery}${app}</details>`;
}).join("\n");
assert(snackverse.places.every(place => snackverse.worlds.some(world => world.id === place.world)));
const worldGroups = snackverse.worlds.map(world => `<h3 id="world-${escape(world.id)}">${escape(world.name)}</h3><p>${escape(world.description)}</p>
<div class="snackverse-places">
${snackverse.places.filter(place => place.world === world.id).map(place => `<article class="cast-detail" id="${escape(place.id)}"><h4>${escape(place.name)}</h4><p>${escape(place.description)}</p><p>${gameLinks(place.appearances)}</p></article>`).join("\n")}
</div>`).join("\n");
const parkingTeam = snackverse.parkingCrew.map(id => {
  const person = hostById.get(id);
  assert(person?.appearances.includes("good-luck-parking") && /^[a-z-]+$/.test(id),id);
  const src = "snackverse/crew/"+id+".svg";
  assert(read(local(src)).includes("<svg"),src);
  return `<article class="cast-detail"><img src="/${src}" alt="" width="88" height="88" loading="lazy"><h3>${link("#"+id,person.name)}</h3><strong>${escape(person.role)}</strong><p>${escape(person.bio)}</p></article>`;
}).join("\n");
const puffin = hostById.get("brine");
assert(puffin?.appearances.includes("tiny-tracks") && fs.existsSync(local("snackverse/crew/brine.svg")));
const beekeeper = hostById.get("pip-pollen");
assert(beekeeper?.appearances.includes("tiny-tracks") &&
  placeById.get(beekeeper.place)?.landmarks.includes("Beehive Hill"));
assert(fs.existsSync(local("snackverse/crew/pip-pollen.png")));
const teeterGame = "teeter-racers";
const toyRacers = [
  ["poppy-pegg", "hatchback"], ["trudy-flinch", "bubble car"], ["brock-barrow", "pick-up"],
  ["melody-twirl", "ice-cream van"], ["fergus-fare", "saloon"], ["bill-waddle", "beach buggy"],
  ["olivia-skidmore", "rally car"], ["pickle", "open-wheel racer"], ["hattie-stack", "dump truck"],
  ["percy-hargreave", "vintage racer"], ["ruby-redline", "sports car"], ["roland-topple", "three-wheeler"],
];
assert.deepEqual(new Set(toyRacers.map(([id]) => id)),
  new Set(residents.filter(person => person.appearances.includes(teeterGame)).map(person => person.id)));
const racerCards = toyRacers.map(([id, car]) => {
  const person = residents.find(person => person.id === id);
  assert(person.bio && personPortrait(person), id);
  return `<article class="cast-detail">${personPortrait(person)}<h4>${link("#"+id, person.name)}</h4>
<p>${escape(person.bio)}</p><p><strong>Favorite car</strong> · ${escape(car)}</p></article>`;
}).join("\n");
const courses = [
  ["dinner", "Dinner Table", "Leave room for the cereal bowl. A spill can send you sliding past the plates."],
  ["kitchen", "Kitchen Sink", "That wooden spoon is your ramp. Aim for the handle before you reach the basin."],
  ["playroom", "Toy Road", "Look for the red bridge where the road curls around the toys."],
  ["desk", "Homework Desk", "Round the pencil and line up with the ruler for a jump off the books."],
  ["cafe", "Café Terrace", "Follow the baguette across the tables and watch for the drop on the far side."],
  ["vent", "Down the Vent", "Cross the plank and wind down through the spiral. Look for the glassware by the desk."],
  ["washing", "Washing Up", "Follow the striped lips of the jump across the basin between the plates."],
  ["track", "Track Set", "Lean into the banked corners. Can you spot the toy train from the high crossing?"],
  ["wall", "Through the Wall", "Follow the copper pipes behind the kitchen wall. A mouse door leads back out."],
];
assert.deepEqual(courses.map(([, name]) => name), placeById.get("pepperpot-house").landmarks);
const courseCards = courses.map(([id, name, clue], index) => {
  const src = `apps/teeter-racers/assets/maps/${id}.webp`;
  assert(fs.existsSync(local(src)), src);
  return `<article class="cast-detail"><img src="/${src}" alt="" width="640" height="400" style="width:100%;height:auto;border-radius:12px" loading="lazy">
<h4>${escape(name)}</h4><p>${escape(clue)}</p><strong>${index < 3 ? "Free" : "Full Game"}</strong></article>`;
}).join("\n");
const castle = placeById.get("hamelot");
const court = residents.filter(person => person.place === castle.id);
const castleGuide = [
  ["The Undercroft", "hamelot-baker", "Follow the cellar steps to Bell Market. Bess has a berry for you. Bring the first guest home from floor five and the ovens in Willowbrook will glow again."],
  ["The Mouldwood", "sir-lancelunch", "Look past Briar Hollow for a duck with a lance. Every time he takes a step, he pulls the pieces behind him, just like you."],
  ["The Burnt Keep", "mordbread", "Follow the steam through the battlements to the throne. Three pieces of the Holy Grain can change the way this story ends."]
].map(([area, id, tip]) => {
  const person = court.find(entry => entry.id === id);
  assert(person?.villain && castle.landmarks.includes(area) && personPortrait(person), id);
  return `<article class="cast-detail">${personPortrait(person)}<h3>${escape(area)}</h3>
<p>${link("#" + id, person.name)}</p><p>${escape(tip)}</p></article>`;
}).join("\n");
// Use the same portraits for the illustrated stops and the full character entries.
const backpackCast = new Map(court.filter(person => person.appearances.includes(backpackGame)).map(person => [person.id, person]));
for (const [id, person] of backpackCast) assert(personPortrait(person), id);
const roadCards = backpackGuide.roads.map(road => {
  const scene = "snackverse/roads/" + road.id + ".webp";
  assert(fs.existsSync(local(scene)), scene);
  const person = id => {
    assert(backpackCast.has(id), id);
    return backpackCast.get(id);
  };
  const host = person(road.host), guest = person(road.guest);
  const voice = (who, line) => `<h4>${link("#" + who.id, who.name)} <span>· ${escape(who.role)}</span></h4><p>“${escape(line)}”</p>`;
  const meet = who => `<a href="#${who.id}" aria-label="Meet ${escape(who.name)}">${crewImage(who)}</a>`;
  const castLink = (id, label) => {
    const who = person(id);
    return `<a href="#${id}"><small>${label}</small>${crewImage(who)}<span>${escape(who.name)}</span></a>`;
  };
  return `<article id="backpack-${road.id}">
<div class="road-scene">
<img src="/${scene}" width="720" height="540" alt="" loading="lazy">
${meet(host)}${meet(guest)}</div>
<div class="road-story">
<h3>${escape(road.name)}</h3><p class="road-sites">${road.sites.map(escape).join(" · ")}</p>
${voice(host, road.request)}
<p><strong>${escape(road.favour)}</strong> · ${escape(road.tale)}</p>
<div class="road-camp">${voice(guest, road.advice)}</div>
</div>
<div class="road-faces">${castLink(road.hero, "Hero")}${castLink(road.elite, "Elite")}${castLink(road.boss, "Boss")}</div>
</article>`;
}).join("\n");
// Keep aliases and landmarks tied to their original entry, even when the
// label a player remembers is different from the one in the directory.
// Use a standalone portrait or the first published book and page.
const readsCast = JSON.parse(read(local("data/reads-cast.json")));
const readsIds = new Set();
const readsCards = readsCast.map(({id, name, storyName, setting, bio, page, books, portrait}) => {
  assert(/^[a-z0-9-]+$/.test(id) && !readsIds.has(id), id);
  readsIds.add(id);
  const titles = books.map(slug => {
    assert(/^[a-z0-9-]+$/.test(slug), slug);
    const html = read(local(`read/${slug}/index.html`));
    assert(!/<meta[^>]+name="robots"[^>]+noindex/i.test(html), slug);
    const title = html.match(/<meta property="og:title" content="([^"]+)"/)?.[1];
    assert(title, slug);
    return title.replaceAll("&amp;", "&").replaceAll("&quot;", '"');
  });
  let image;
  if (portrait) {
    image = `snackverse/reads/${id}.webp`;
  } else {
    assert(books.length && Number.isInteger(page), id);
    const source = read(local(`read/${books[0]}/index.html`)).split(`id="page-${page}"`)[1]?.split("</article>")[0];
    const file = source?.match(/\.\/pages\/([\w-]+-480w\.webp)/)?.[1];
    assert(file, id);
    image = `read/${books[0]}/pages/${file}`;
  }
  assert(fs.existsSync(local(image)), id);
  const links = books.map((slug, i) => link(`/read/${slug}/`, titles[i]));
  const resident = residents.find(person => person.id === id);
  return {
    search: ["Reads", name, "#reads-" + id, setting, ...(storyName ? [storyName] : []), ...titles],
    card: `<article id="reads-${id}">
<img loading="lazy" src="/${image}" alt="">
<h3>${escape(name)}</h3><small>${escape(setting)}${storyName ? " · In the book, " + escape(storyName) : ""}</small>
<p>${escape(bio)}</p>
${links.length ? `<ul>${links.map(item => `<li>${item}</li>`).join("")}</ul>` : ""}
${resident ? link("#" + id, "Meet " + name + " in the games") : ""}</article>`
  };
});
const directory = [
  ...readsCards.map(entry => entry.search),
  ...Object.entries(snackverse.games).map(([id, name]) => {
    const guide = snackverse.visitGuides?.[id];
    return ["Game", name, "#visit-" + id, ...(guide ? [guide.title, ...(guide.topics ?? []), ...(guide.cases ?? [])] : [])];
  }),
  ...snackverse.worlds.map(w => ["World", w.name, "#world-" + w.id]),
  ...snackverse.places.map(p => ["Place", p.name, "#" + p.id, ...p.landmarks.filter(s => p.id !== "hamelot" || !hamelotRoads.has(s))]),
  ...backpackGuide.roads.map(road => ["Road", road.name, hamelotRoads.get(road.name), road.favour, ...road.sites]),
  ...[...residents, ...characters].map(c => ["Character", c.name,
    byId.has(c.id) ? profileHref(c.id) : "#" + c.id,
    ...(backpackCast.has(c.id) ? [c.role] : []),
    ...(c.searchTerms ?? []),
    ...(byId.has(c.id) ? (c.appearances ?? []).map(book => storyTitles.get(book.id)) : []),
    ...new Set([...(c.aliases ?? []), ...(snackverse.alsoKnownAs[c.id] ?? []),
      ...Object.values(snackverse.gameNames?.[c.id] ?? {})])])
];
const codexIntro = "Meet a baker at her counter, spot her on a delivery route and follow a familiar harbour from the railway to the sky.";
const codex = page("Snackverse Codex", `<p class="cast-crumb">${link("/characters/", "Meet the Characters")} / Snackverse Codex</p>
<section class="cast-banner"><h1>Snackverse Codex</h1><p class="cast-lead">${escape(codexIntro)}</p>
<div id="codex-search" hidden><label for="find-visit">Find a game, character, story, world or place</label>
<input type="search" id="find-visit" placeholder="Try Captain Gull or Beacon Coast" autocomplete="off">
<p role="status"></p><ul hidden></ul></div>
<script type="application/json" id="codex-directory">${JSON.stringify(directory).replaceAll("<", "\u003c")}</script>
<div class="cast-actions">${button("#visits", "By game", true)}${button("#website-play","Website Play")}${button("#places", "Worlds and places")}${button("#people", "Humans")}${button("#locals", "Other locals")}${button("#villains", "Villains")}${button("#animals", "Animals")}${button("#reads", "Reads")}</div></section>
<section class="cast-section" id="connections"><h2>A walk through Bakery Hills</h2>
<p>Start at the ovens, cross the square or follow the road up to the windmill.</p>
<div class="hill-map"><img src="/apps/tabletop-hole/assets/bakery-hills-map.webp" width="1120" height="373" alt="Bakery Hills, from the ovens on the left to the windmill on the right" fetchpriority="high">
<a href="#mabel-views" aria-label="Ovens, meet Mabel">1</a><a href="#bakery-hills" aria-label="Town square, explore Bakery Hills">2</a><a href="#visit-tabletop-hole" aria-label="Windmill, visit Tabletop Hole">3</a></div>
<nav class="hill-key" aria-label="Bakery Hills map">${link("#mabel-views", "1 · Meet Mabel")}${link("#bakery-hills", "2 · Around town")}${link("#visit-tabletop-hole", "3 · Tabletop Hole")}</nav>
<h3 id="mabel-views">Two portraits of ${link("#mabel-crumb", "Mabel Crumb")}</h3>
<div class="codex-pair portraits">
<figure><img src="/snackverse/crew/mabel-haul.webp" width="512" height="512" alt="Mabel winking in her baker’s hat" loading="lazy"><figcaption>${link("#visit-snack-haul","Snack Haul")}<br>Deliver to Mabel’s Bakery. Look for flour on her teal apron.</figcaption></figure>
<figure><img src="/snackverse/crew/mabel-tabletop.webp" width="512" height="512" alt="Mabel with silver streaks in her hair and a cream apron" loading="lazy"><figcaption>${link("#visit-tabletop-hole","Tabletop Hole")}<br>Mabel hosts Breakfast Rush. Can you spot the flour on her sleeve?</figcaption></figure>
</div>
<h3 id="harbour-views">${link("#honey-harbour","Honey Harbour")} by rail and air</h3>
<div class="codex-pair">
<figure><img src="/apps/tiny-tracks/assets/honey-harbour.jpg" alt="Honey Harbour in Tiny Tracks" loading="lazy"><figcaption>${link("#visit-tiny-tracks","Tiny Tracks")}<br>Build a route across the harbour for a train carrying jars.</figcaption></figure>
<figure><img src="/apps/brasshawk/assets/harbour.jpg" alt="A red plane flying past a lighthouse" loading="lazy"><figcaption>${link("#visit-brasshawk","Brasshawk Skies")}<br>Fly over Beacon Docks on Beacon Coast, part of the same harbour.</figcaption></figure>
</div></section>
<section class="cast-section" id="website-play"><h2>Website Play Characters</h2>
<p>Meet the hosts of <a href="/play/together/">Game Night</a> in Great Oak Meadow. Pick a portrait at the table to play alongside your friends.</p>
<div class="snackverse-places">${residents.filter(p=>p.appearances.includes('website-play')&&p.place==='great-oak-meadow').map(p=>`<article class="cast-detail">${personPortrait(p)}<h3>${link('#'+p.id,p.name)}</h3><p>${escape(p.bio)}</p></article>`).join('')}</div></section>
<section class="cast-section" id="visits"><h2>One world, many visits</h2>
<p>Open a game to meet its cast and explore its landmarks. Follow a name to find their other adventures.</p>
<p>Guides · ${["parking","pinball","tracks","lilyhook","teeter","hamelot","backpack"].map((key,i) => link("#"+key+"-guide", ["Good Luck Parking","Peg Pop Pinball","Tiny Tracks","Lilyhook Bay","Teeter Racers","Hamelot",snackverse.games[backpackGame]][i])).join(" · ")}</p>
<div class="snackverse-places">${visits}</div></section>
<section class="cast-section" id="places"><h2>Six worlds, one universe</h2>
<p>Every place sits in one of six worlds. Characters have a home in one and can visit the others.</p>
<p>${snackverse.worlds.map(world => link(`#world-${world.id}`, world.name)).join(" · ")}</p>
${worldGroups}
<h3>Landmarks</h3><ul class="snackverse-index">${landmarkList(snackverse.places)}</ul></section>
<section class="cast-section" id="hamelot-guide"><h2>Hamelot and the Knights of the Round Cheese</h2>
<p>In Professor Hooten’s Great Library, one book is still open at supper. Everyone who came on time has gone stale. Luckily, ${link("#sir-hamwich", "Sir Rowan")} was late.</p>
<div class="snackverse-places">${castleGuide}</div>
<p>Look for ${link("#little-bun","Willa")} in Willowbrook. She counted twelve seats, but only eleven slices. The knight has crumbs on his whiskers.</p>
<div class="cast-actions">${button("/apps/hamelot/", "Explore Hamelot", true)}${button("#visit-hamelot", "Meet the court")}${button("#backpack-guide", "Follow the roads of Hamelot")}</div></section>
<section class="cast-section" id="backpack-guide">
<p class="cast-kicker">${escape(backpackGuide.title)}${unfinished(backpackGame) ? " · In development" : ""}</p>
<h2>${escape(snackverse.games[backpackGame])}</h2>
<p>Open the book of ${link("#hamelot-guide", "Hamelot")} at Bell Market. Take the bridge, climb the ridge or head for the old bellfoundry. A neighbour needs a hand after your seventh fight. At camp, a fellow traveller has a tip for the last one.</p>
<nav class="road-links" aria-label="Roads through Hamelot">${backpackGuide.roads.map(road => link(hamelotRoads.get(road.name), road.name)).join("")}</nav>
<div class="snackverse-places backpack-roads">${roadCards}</div>
<div class="cast-actions">${button("#visit-" + backpackGame, "Meet the full cast", true)}${button("#hamelot-guide", "Back to the castle")}</div>
</section>
<section class="cast-section" id="teeter-guide"><h2>${escape(snackverse.games[teeterGame])}${unfinished(teeterGame) ? " · In development" : ""}</h2>
<p>At ${link("#pepperpot-house", "Pepperpot House")}, the toys race as soon as the table is set. Poppy and Trudy join you for your first lap. After that, look for a different mix of faces on the starting line.</p>
<h3>The twelve rivals</h3><div class="snackverse-places">${racerCards}</div>
<h3 id="teeter-maps">Nine courses around the house</h3>
<p>In Free drive, each course hides ten bottle tops. Find twelve across the three free courses and a three-wheeler rolls into your Garage.</p>
<div class="snackverse-places">${courseCards}</div>
<div class="cast-actions">${button("/apps/teeter-racers/", "About Teeter Racers", true)}${button("#teeter-guide", "Back to the drivers")}</div></section>
<section class="cast-section" id="scribble-guide"><h2>Scribble Parade · In development</h2>
<p>Colour a pal and watch the drawing hop onto the picnic blanket in Snack Village. Maple Stretch joins Corgi, Ted, Foxy and Hop-Tart in the free set. Pick today’s free picture or draw on blank paper. Try ten patterns and 24 stickers, give your book a cover, or ask a grown-up to print a fresh outline. Tap the heart with arrows to see your pal turn around. The full catalogue includes 22 animated pals, 50 illustrated 2D pages, 12 gifts and a blank flag. Visit Breakfast Bistro, Honey Harbour and Great Oak Meadow as well as the picnic.</p></section>
<section class="cast-section" id="lilyhook-guide"><h2>${escape(snackverse.games["lilyhook-bay"])}</h2>
<p>Follow the ferry from ${link("#honey-harbour","Honey Harbour")} to ${link("#lilyhook-bay","Lilyhook Bay")}. Listen for rain at Lantern Garden and watch for lanternfish in Midnight Deep. The next update adds Reed Inlet and River Bend off Lily Pond, and Coral Atoll beyond the broken mast in Kelp Cove.</p>
<div class="snackverse-places">${bayCrew}</div></section>
<section class="cast-section" id="pinball-guide"><h2>Peg Pop Pinball</h2>
<p>In <a href="#bakery-hills">Bakery Hills</a>, Mabel Crumb has a trick for the Clockwork Oven. Watch the door for a beat, then flip a ball through the opening to reach the gold inside.</p>
<p>At the Crumb Cellar repair counter, <a href="#mina-spring">Mina Spring</a> explains how the flippers share three saves. Try her lesson in Practice. After your first clear, <a href="#bix-bounce">Bix Bounce</a> the sugar glider has a record book to fill. Can you clear First Batch again without a nudge?</p>
<p>At <a href="#honey-harbour">Honey Harbour</a>, wait for Captain Comb’s Tide Bell to swing aside. Up on <a href="#chilli-ridge">Chilli Ridge</a>, the Rat King takes the gold for a ride in his cart. Back beneath the bakery, the Stale Baron guards two turning cheese wheels in the Crumb Cellar.</p>
<div class="cast-actions">${button("/play/labs/peg-pop-pinball/", "Play Peg Pop Pinball", true)}${button("/apps/peg-pop-pinball/", "Get the app")}</div></section>
<section class="cast-section" id="tracks-guide"><h2>${escape(snackverse.games["tiny-tracks"])}</h2>
<article class="cast-detail"><img src="/snackverse/crew/pip-pollen.png" alt="" width="96" height="96" loading="lazy">
<h3>${link("#pip-pollen",beekeeper.name)} at Beehive Hill</h3>
<p>${escape(beekeeper.bio)}</p>
<p>${link("#captain-comb","Captain Comb")} welcomes new drivers to ${link("#honey-harbour","Honey Harbour")}. Pip has a tip for them. Take the hill one step at a time so the jars stay on the flatbed. Look for ${link("#farmer-dot","Farmer Dot")} at the orchard and a miniature ${link("#snack-haul-depot","Snack Haul Depot")} beside the last dock.</p></article>
<article class="cast-detail"><img src="/snackverse/crew/brine.svg" alt="" width="96" height="96" loading="lazy">
<h3>${link("#brine",puffin.name)} at the departure board</h3>
<p>${escape(puffin.bio)}</p></article></section>
<section class="cast-section" id="parking-guide"><h2>Good Luck Parking</h2>
<p>Follow the road from Maple Street to the Crescent Ferry. Each stamp marks a stop, with a note from the local host.</p>
<h3>Meet the parking crew</h3><div class="snackverse-places">${parkingTeam}</div>
<h3>Road trip stops</h3><div class="snackverse-places">${routeGuide}</div></section>
<section class="cast-section" id="people"><h2>Humans</h2><p>Bakers, drivers, valets and captains. Humans live in the same towns as the animal characters.</p><ul>
${humans.map(worldCharacter).join("\n")}
</ul></section>
<section class="cast-section" id="locals"><h2>Other locals and seasonal guests</h2><ul>${locals.map(worldCharacter).join("\n")}</ul></section>
<section class="cast-section" id="villains"><h2>Villains</h2><p>Some games need someone to stand up to.</p><ul>${villains.map(worldCharacter).join("\n")}</ul></section>
<section class="cast-section" id="reads"><h2>Friends from Reads</h2>
<p>Meet the mouse who lost a hat and the otter who teaches the lantern tune. Some friends have nicknames here. Try a book title in the search box to find its cast.</p>
<div class="snackverse-places">${readsCards.map(entry => entry.card).join("\n")}</div></section>
<section class="cast-section" id="animals"><h2>Animal characters</h2>
<p>${link("/characters/", "Browse the illustrated character profiles")} or ${link("/animals/", "learn about the real animals that inspired them")}.</p>
<ul class="snackverse-index">${[...characters].sort((a, b) => a.name.localeCompare(b.name, "en")).map(worldAnimal).join("\n")}</ul></section>`, '<link rel="stylesheet" href="/snackverse/guide.css"><script defer src="/snackverse/guide.js"></script>');
const codexFile = "snackverse/index.html";
const codexWithMetadata = codex.replace("<title>", `<link rel="canonical" href="https://www.snackpackuniverse.com/snackverse/">\n<meta name="description" content="${escape(codexIntro)}">\n<title>`);
output(codexFile, withBreadcrumbs(codexWithMetadata, codexFile));

for (const record of characters) {
  const related = [...new Set([...(record.family ?? []), ...(record.relationships ?? []).map(edge => edge.to)])];
  const family = related.map(id => {
    const name = byId.get(id).name;
    return `<a class="cast-relative" href="${profileHref(id)}"><img src="${portrait(id, 240)}" width="36" height="36" alt="" loading="lazy">${escape(name)}</a>`;
  }).join("");
  const roles = { lead: "star", support: "helper", cameo: "cameo" };
  const otherStories = (record.appearances ?? []).filter(appearance => appearance.id !== record.book?.[0]);
  const more = otherStories.map(({ id, role }) =>
    `<li>${link(`/read/${id}/`, storyTitles.get(id))} · ${roles[role]}</li>`).join("");
  const appLinks = (record.webApps ?? []).map(id => link(`/apps/${id}/`, releasedApps[id])).join(" · ");
  const greetings = (record.greetings?.length ?? 0) > 1
    ? `<button class="cast-button" type="button" data-cast-greetings="${escape(JSON.stringify(record.greetings))}" hidden>Another hello</button>`
    : "";
  const animal = animalById.get(record.animal);
  output(`characters/${record.id}/index.html`, page(record.name, `<p class="cast-crumb"><a href="/characters/">Meet the Characters</a> / ${escape(record.name)}</p>
<section class="cast-profile">
<div class="cast-profile-art">${picture(record, {large:true, eager:true})}</div>
<div>${heading(escape(record.kind), escape(record.name), escape(record.greeting))}${greetings}
<section class="cast-detail"><h2>${record.book ? "In the stories" : "Meet the character"}</h2><p>${escape(record.moment)}</p>${record.book ? `<p>${bookLink(record)}</p>` : ""}</section>
${more ? `<section class="cast-detail"><h2>Also in</h2><ul>${more}</ul></section>` : ""}
${record.fact ? `<section class="cast-detail"><h2>Something to spot</h2><p>${escape(record.fact)}</p></section>` : ""}
${record.art ? storyArt(record) : ""}
${record.variant ? alternatePortrait(record) : ""}
${family ? `<section class="cast-detail"><h2>Friends and family</h2><div class="cast-actions">${family}</div></section>` : ""}
${animal ? `<section class="cast-detail"><h2>Meet the animal</h2><p>${link(animalHref(animal.id), animal.name)}</p></section>` : ""}
${appLinks ? `<section class="cast-detail"><h2>In the apps</h2><p>${appLinks}</p></section>` :
  record.app ? `<p>${link(`/apps/${record.app[0]}/`, record.app[1])}</p>` : ""}
<div class="cast-actions">${button("/characters/clues/", "Play the clue game", true)}${record.colouring
  ? button(`/characters/colouring/#${record.id}`, "Colour this character")
  : button("/characters/colouring/", "Find colouring pages")}</div></div></section>`,
greetings ? '\n<script src="/characters/profile.js" defer></script>' : ""));
}

output("animals/index.html", page("Meet the Animals", `<p class="cast-crumb"><a href="/characters/">Meet the Characters</a> / Animals</p>
<section class="cast-banner">${heading("Animal field notes", "Meet the animals", "Explore the real animals that inspire SnackPack characters.")}</section>
<div class="cast-extras">${animals.map(animal => `<a href="${animalHref(animal.id)}"><strong>${escape(animal.name)}</strong><span>${escape(animal.fact)}</span></a>`).join("")}</div>`));
for (const animal of animals) {
  const counterparts = characters.filter(record => record.animal === animal.id);
  output(`animals/${animal.id}/index.html`, page(animal.name, `<p class="cast-crumb"><a href="/animals/">Meet the Animals</a> / ${escape(animal.name)}</p>
<section class="cast-banner">${heading("Real animal fact", escape(animal.name), escape(animal.fact))}<p>Source ${link(animal.source, animal.sourceName)}</p></section>
<section class="cast-section"><h2>Meet the story ${counterparts.length === 1 ? "character" : "characters"}</h2><ul class="cast-board">${counterparts.map(record => `<li><a class="cast-card" href="${profileHref(record.id)}">${picture(record)}<span><strong>${escape(record.name)}</strong><small>SnackPack character</small></span></a></li>`).join("")}</ul></section>`));
}

const scenes = [["harvest-cobs", "Corgi and his basket of corn"], ["clock-wall", "The library clock wall"], ["twins-at-home", "Cluck and Coop at home"]];
const sheets = characters.filter(record => record.colouring).map(record => [record.id, record.name]);
const printCard = ([id, label]) => `<li id="${id}"><article><img src="/characters/media/${id}-preview.webp" alt="" width="360" height="510" loading="lazy"><div><h2>${escape(label)}</h2><div class="cast-actions">${button(`/characters/colouring/files/${id}-a4.pdf`, "A4 PDF")}${button(`/characters/colouring/files/${id}-letter.pdf`, "US Letter PDF")}</div></div></article></li>`;
output("characters/colouring/index.html", page("Colouring Pages", `<p class="cast-crumb"><a href="/characters/">Meet the Characters</a> / Colouring</p>
<section class="cast-banner">${heading("Print and colour", "Colour the SnackPack crew", "Choose a black-and-white portrait or a picture from the stories. Both paper sizes are ready to print.")}</section>
${sheets.length ? `<section class="cast-section"><h2>Character colouring pages</h2><div class="cast-actions">${button("/characters/colouring/files/crew-a4.pdf", "Full pack · A4")}${button("/characters/colouring/files/crew-letter.pdf", "Full pack · US Letter")}</div>
<ul class="cast-board cast-colouring">${sheets.map(printCard).join("")}</ul></section>` : ""}
<section class="cast-section"><h2>Colour a story scene</h2><ul class="cast-board cast-colouring" data-scene-sheets>${scenes.map(printCard).join("")}</ul></section>
<section class="cast-section"><h2>More colouring scenes</h2><div class="cast-extras">
<a href="/read/events/thanksgiving/"><strong>Thanksgiving colouring packs</strong><span>Eight pictures from the harvest and Friendsgiving stories.</span></a>
<a href="/read/events/new-year/"><strong>New Year colouring packs</strong><span>Eight pictures from the library stories.</span></a>
</div></section>`, '<script defer data-pdf-only src="/read/library-events.js"></script>'));

const fallback = rounds[0];
output("characters/clues/index.html", page("Who’s at the Door?", `<p class="cast-crumb"><a href="/characters/">Meet the Characters</a> / Clue game</p>
<section class="cast-game">
<div class="cast-game-heading">${heading("The library clue game", "Who’s at the door?", "Read the clues and pick the SnackPack guest you think is behind the door.")}</div>
<div data-cast-fallback class="cast-clues"><h2>A mystery to try</h2><ol>${fallback.clues.map(([clue]) => `<li>${escape(clue)}</li>`).join("")}</ol><details><summary>Show me the answer</summary><p>${escape(fallback.explanation)} ${link(profileHref(fallback.answer), `Meet ${byId.get(fallback.answer).name}`)}</p></details></div>
<div data-cast-game hidden>
<div class="cast-clues"><h2 data-clue-title tabindex="-1">Clue 1 of 3</h2><ol data-clue-list></ol><div class="cast-actions"><button type="button" class="cast-button cast-button-primary" data-next-clue>Read another clue</button><button type="button" class="cast-button" data-show-answer>Show me the answer</button></div></div>
<ul class="cast-board cast-candidates" aria-label="Choose a guest">${characters.map(record => `<li><button type="button" class="cast-card" data-guess="${record.id}">${picture(record)}<span><strong>${escape(record.name)}</strong><small>${escape(record.kind)}</small></span></button></li>`).join("")}</ul>
<div class="cast-result" data-result><p role="status" data-feedback></p><div class="cast-actions" data-reveal hidden><a class="cast-button cast-button-primary" data-visit>Meet this character</a><button type="button" class="cast-button" data-next-round>Another mystery</button></div></div>
</div></section>`, "\n<script src=\"/characters/clues.js\" defer></script>"));
output("characters/clue-rounds.json", json(rounds.map(({ answer, clues, explanation }) => ({
  answer, candidates: clues[0][1], clues: clues.map(([text]) => text), explanation, name: byId.get(answer).name,
}))));
console.log(`Character board verified with ${characters.length} characters, ${animals.length} animal records and ${rounds.length} clue rounds.`);

const appCastStart = "<!-- app-cast:generated -->";
const appCastEnd = "<!-- /app-cast:generated -->";
for (const id of Object.keys(releasedApps)) {
  const cast = characters.filter(record => record.webApps?.includes(id)).slice(0, 6);
  const file = `apps/${id}/index.html`;
  if (!cast.length) continue;
  const html = read(local(file));
  const links = cast.map(record => link(profileHref(record.id), record.name)).join(" · ");
  const block = `${appCastStart}
<section class="section"><div class="shell"><h2>Meet the cast</h2><p>${links}</p></div></section>
${appCastEnd}`;
  assert(html.includes("</main>"), file);
  output(file, replaceMarkerBlock(html, appCastStart, appCastEnd, block) ??
    html.replace("</main>", `${block}\n</main>`));
}
