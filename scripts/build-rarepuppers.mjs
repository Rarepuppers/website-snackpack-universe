import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { withBreadcrumbs } from "./lib/breadcrumbs.mjs";

const origin = "https://www.snackpackuniverse.com";
const manifestPath = "data/rarepuppers.json";
const categories = { all: "All", dogs: "Dogs", cats: "Cats", other: "Other animals" };
const defaultDescription = "Meet real dogs, cats and other animals in a curated photo gallery with stories and photographer credits.";
const storeLink = "/go/site/rarepuppers/pawsitivedose/";
const catalogAt = process.argv.indexOf("--catalog");
const check = process.argv.includes("--check");

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function quotedField(block, key) {
  const pattern = new RegExp("^    " + key + ": '((?:\\\\.|[^'\\\\])*)',", "m");
  return block.match(pattern)?.[1].replace(/\\(['\\])/g, "$1");
}

async function importCredits(photos, catalogFile) {
  const source = await readFile(catalogFile, "utf8");
  const rotationPath = path.join(path.dirname(catalogFile), "dailyPortraitRotations.ts");
  const rotations = await readFile(rotationPath, "utf8");
  const retired = rotations.match(/RETIRED_PORTRAIT_IDS[^\[]*\[([^\]]*)\]/)?.[1] ?? "";
  const blocks = new Map(source.split(/^  \{/m).map(block => [quotedField(block, "id"), block]));

  return photos.map(photo => {
    const block = blocks.get(photo.id);
    if (!block || quotedField(block, "reviewStatus") !== "approved" ||
        quotedField(block, "source") !== "pexels" || retired.includes("'" + photo.id + "'") ||
        /^    seasonalOnly: true,/m.test(block)) {
      throw new Error("Pawtrait unavailable for general reuse: " + photo.id);
    }
    const tags = block.match(/^    tags: (.*),$/m)?.[1] ?? "";
    if ((photo.category === "dogs") !== tags.includes("'Dogs'") ||
        (photo.category === "cats") !== tags.includes("'Cats'")) {
      throw new Error("Pawtrait category mismatch: " + photo.id);
    }
    return {
      ...photo,
      sourceUrl: quotedField(block, "sourceUrl"),
      photographer: quotedField(block, "photographerName"),
      photographerUrl: quotedField(block, "photographerUrl"),
      license: quotedField(block, "license"),
      width: Number(block.match(/^    width: (\d+),/m)?.[1]),
      height: Number(block.match(/^    height: (\d+),/m)?.[1])
    };
  });
}

function validate(photos) {
  if (!photos.length) throw new Error("Rarepuppers needs at least one photo");
  const ids = new Set();
  const slugs = new Set();
  for (const photo of photos) {
    if (!/^pexels-\d+$/.test(photo.id) || ids.has(photo.id) ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(photo.slug) || slugs.has(photo.slug) ||
        !["dogs", "cats", "other"].includes(photo.category) ||
        ![photo.title, photo.alt, photo.caption, photo.photographer].every(value => typeof value === "string" && value.trim()) ||
        photo.license !== "Pexels License" || !(photo.width > 0 && photo.height > 0) ||
        !/^https:\/\/www\.pexels\.com\/photo\//.test(photo.sourceUrl) ||
        !photo.sourceUrl.endsWith(photo.id.slice(7) + "/") ||
        !/^https:\/\/www\.pexels\.com\/@/.test(photo.photographerUrl)) {
      throw new Error("Invalid or incomplete Rarepuppers entry: " + photo.id);
    }
    ids.add(photo.id);
    slugs.add(photo.slug);
  }
}

function photoPath(photo) {
  return "/rarepuppers/" + photo.slug + "/";
}

function imageUrl(photo, width) {
  const id = photo.id.slice(7);
  return "https://images.pexels.com/photos/" + id + "/pexels-photo-" + id +
    ".jpeg?auto=compress&cs=tinysrgb&w=" + width;
}

function picture(photo, mode) {
  const widths = mode === "card" ? [360, 560, 800] : [480, 800, 1200];
  const sizes = {
    card: "(max-width: 420px) 94vw, (max-width: 740px) 46vw, (max-width: 1250px) 30vw, 370px",
    hero: "(max-width: 740px) 92vw, (max-width: 1250px) 45vw, 550px",
    detail: "(max-width: 740px) 92vw, 672px"
  };
  const srcset = widths.map(width => imageUrl(photo, width) + " " + width + "w").join(", ");
  return `<img src="${escapeHtml(imageUrl(photo, widths[1]))}" srcset="${escapeHtml(srcset)}"
            sizes="${sizes[mode]}" alt="${escapeHtml(photo.alt)}" width="${photo.width}" height="${photo.height}"
            ${mode === "card" ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async" referrerpolicy="no-referrer">`;
}

function credit(photo) {
  return `Photo by <a href="${escapeHtml(photo.photographerUrl)}">${escapeHtml(photo.photographer)}</a>
          on <a href="${escapeHtml(photo.sourceUrl)}">Pexels</a>`;
}

function page({ title, description, url, body, photo, shared }) {
  const fullTitle = title + " | SnackPack Universe";
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${origin}${url}">
  <link rel="stylesheet" href="/site.css">
  <link rel="stylesheet" href="/rarepuppers/gallery.css">
  <link rel="icon" href="/assets/favicon-32.png" sizes="32x32">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(fullTitle)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${origin}${url}">
  <meta property="og:image" content="${origin}/snackpack-social-share.png">
  ${photo ? '<meta name="robots" content="noindex, follow">' : '<script defer src="/rarepuppers/gallery.js"></script>'}
${shared.head}
</head>
<body class="rare-page">
${shared.header}
  <main id="main">
${body}
  </main>
  <footer class="foot">
    <div class="shell foot-wrap">
      <p class="foot-note">Rarepuppers by SnackPack Studios.</p>
      <div class="footer-links"><a href="/daily-pawtrait/">Daily Pawtrait</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></div>
    </div>
  </footer>
${shared.analytics}
</body>
</html>
`;
  return photo ? html : withBreadcrumbs(html, "rarepuppers/index.html");
}

function gallery(photos) {
  const featured = photos[0];
  const cards = photos.map(photo => `        <article class="rare-card" data-category="${photo.category}">
          <figure>
            <a class="rare-card-photo" href="${photoPath(photo)}" aria-label="${escapeHtml("View " + photo.title.toLowerCase())}">
              ${picture(photo, "card")}
            </a>
            <figcaption>
              <h3><a href="${photoPath(photo)}">${escapeHtml(photo.title)}</a></h3>
              <p class="rare-caption">${escapeHtml(photo.caption)}</p>
              <p class="rare-credit">${credit(photo)}</p>
            </figcaption>
          </figure>
        </article>`).join("\n");
  return `    <section class="shell rare-hero">
      <div>
        <h1>Rarepuppers</h1>
        <p class="lead">Cute animal photos, one good moment at a time. Meet real dogs, cats and a few friends from further afield.</p>
        <div class="stack-inline"><a class="btn btn-primary" href="#gallery">Browse animals</a><a class="text-link" href="/daily-pawtrait/">Today’s Pawtrait</a></div>
      </div>
      <figure class="rare-feature">
        <a href="${photoPath(featured)}" aria-label="${escapeHtml("View " + featured.title.toLowerCase())}">${picture(featured, "hero")}</a>
        <figcaption class="rare-credit">${credit(featured)}</figcaption>
      </figure>
    </section>
    <section id="gallery" class="shell rare-gallery" aria-labelledby="gallery-heading">
      <h2 id="gallery-heading">Meet the animals</h2>
      <div class="rare-filters" role="group" aria-label="Filter by animal" data-animal-filters hidden>
${Object.entries(categories).map(([key, label]) => `        <button type="button" data-animal="${key}" aria-pressed="${key === "all"}">${label}</button>`).join("\n")}
      </div>
      <p class="rare-count" aria-live="polite" data-gallery-count>${photos.length} photos</p>
      <div class="rare-grid">
${cards}
      </div>
    </section>
    <section class="shell rare-cta">
      <div class="app-upsell-card">
        <div><h2>A little more animal company</h2><p>Bring cute photos and gentle reminders into your day with Pawsitive Dose.</p></div>
        <a class="btn btn-secondary" href="${storeLink}">Try Pawsitive Dose</a>
      </div>
    </section>`;
}

function detail(photo, next) {
  return `    <article class="shell rare-photo">
      <a class="text-link" href="/rarepuppers/?animal=${photo.category}#gallery">More ${categories[photo.category].toLowerCase()}</a>
      <h1>${escapeHtml(photo.title)}</h1>
      <p class="lead">${escapeHtml(photo.caption)}</p>
      <figure>
        ${picture(photo, "detail")}
        <figcaption class="rare-credit">${credit(photo)} · <a href="https://www.pexels.com/license/">Photo licence</a></figcaption>
      </figure>
      <div class="stack-inline">
        <a class="btn btn-primary" href="${photoPath(next)}">Next animal</a>
        <a class="text-link" href="/rarepuppers/#gallery">All animals</a>
      </div>
    </article>`;
}

let photos = JSON.parse(await readFile(manifestPath, "utf8"));
if (catalogAt !== -1) {
  photos = await importCredits(photos, process.argv[catalogAt + 1]);
  validate(photos);
  await writeFile(manifestPath, JSON.stringify(photos, null, 2) + "\n");
} else {
  validate(photos);
}

const pawtrait = await readFile("daily-pawtrait/index.html", "utf8");
const shared = {
  head: ["pwa", "theme"].map(name => {
    const expression = new RegExp("<!-- " + name + ":generated -->[\\s\\S]*?<!-- /" + name + ":generated -->");
    const block = pawtrait.match(expression)?.[0];
    if (!block) throw new Error("Missing shared site block: " + name);
    return block.replaceAll("\r\n", "\n");
  }).join("\n"),
  header: pawtrait.match(/<header class="topbar">[\s\S]*?<\/header>/)[0]
    .replaceAll("\r\n", "\n").replaceAll('href="../"', 'href="/"')
    .replaceAll('src="../assets/', 'src="/assets/')
    .replace('>Daily Pawtrait</span>', '>Rarepuppers</span>'),
  analytics: pawtrait.match(/<!-- Cloudflare Web Analytics -->[\s\S]*?<!-- End Cloudflare Web Analytics -->/)[0]
    .replaceAll("\r\n", "\n")
};
const pages = [{
  title: "Rarepuppers | Cute animal photos",
  description: defaultDescription,
  url: "/rarepuppers/",
  body: gallery(photos)
}, ...photos.map((photo, index) => ({
  title: photo.title + " · Rarepuppers",
  description: photo.caption,
  url: photoPath(photo),
  body: detail(photo, photos[(index + 1) % photos.length]),
  photo
}))];

for (const item of pages) {
  const filename = item.url.slice(1) + "index.html";
  const html = page({ ...item, shared });
  if (check) {
    if ((await readFile(filename, "utf8")).replaceAll("\r\n", "\n") !== html) {
      throw new Error("Regenerate " + filename);
    }
  } else {
    await mkdir(path.dirname(filename), { recursive: true });
    await writeFile(filename, html);
  }
}

console.log(`Rarepuppers: ${photos.length} photos · ${pages.length} pages ${check ? "checked" : "generated"}`);
