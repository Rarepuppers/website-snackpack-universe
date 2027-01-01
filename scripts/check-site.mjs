// Pre-deploy integrity check for the whole site. Read-only — it never edits.
//
// The repo has five generators but had nothing that verified their output, so
// a broken internal link or a missing image only surfaced when a person hit it.
// This is the counterpart: run it before pushing.
//
//   node scripts/check-site.mjs          # report, exit 1 on any error
//   node scripts/check-site.mjs --warn   # report, always exit 0
//
// Checks, in rough order of how much they hurt when they break:
//   1. internal links resolve to a real file
//   2. referenced images/scripts/styles exist on disk
//   3. every JSON-LD block parses
//   4. sitemap matches the indexable pages on disk
//   5. house rules: canonical, title, description, analytics beacon
//   7. no trademarked game names (Yahtzee, KenKen, Block Blast) in visible copy

import fs from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(".");
const WARN_ONLY = process.argv.includes("--warn");

// Build output and vendored copies are not part of the published site.
const SKIP_DIRS = new Set(["node_modules", "playwright-report", "test-results", ".git", "dev", "desktop", "release", "stage", "steampipe"]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

const allFiles = walk(ROOT);
const htmlFiles = allFiles.filter((f) => f.endsWith(".html") && !f.includes(`${path.sep}last-bastion${path.sep}`));
const rel = (f) => path.relative(ROOT, f).split(path.sep).join("/");
const errors = [];
const warnings = [];
// Other companies' game names: say Dice Score, Calcudoku and Block Puzzle.
const TRADEMARKED = /\b(?:yahtzee|kenken|block blast)\b/gi;
for (const txt of ["llms.txt"]) {
  const p = path.join(ROOT, txt);
  if (!fs.existsSync(p)) continue;
  for (const m of fs.readFileSync(p, "utf8").matchAll(TRADEMARKED)) errors.push(`${txt}: trademarked game name "${m[0]}"`);
}

// Page-only CI reads every HTML file but omits game and book media.
// Use exact Git paths for link targets. Local edits still use the filesystem.
const tracked = process.argv.includes("--tracked-links")
  ? new Set(execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean))
  : null;

// A URL is servable if the exact file exists, or it is a directory with an
// index.html (which is how every page on this site is addressed).
function resolves(urlPath) {
  const clean = urlPath.split("#")[0].split("?")[0];
  if (!clean || clean === "/") return fs.existsSync(path.join(ROOT, "index.html"));
  const p = path.join(ROOT, decodeURIComponent(clean));
  if (tracked) return tracked.has(rel(p)) || tracked.has(rel(path.join(p, "index.html")));
  if (fs.existsSync(p) && fs.statSync(p).isFile()) return true;
  return fs.existsSync(path.join(p, "index.html"));
}

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const here = path.dirname(file);
  const name = rel(file);
  const isNoindex = /<meta[^>]+name="robots"[^>]+noindex/i.test(html);

  // Scan only static markup. Several pages build HTML in JS by string
  // concatenation (`'<img src="' + url + '"'`), and matching inside those
  // yields nonsense targets like `' + href + '` — 69 of them on first run.
  // JSON-LD is still checked below, straight from the full source.
  const markup = html.replace(/<script\b[\s\S]*?<\/script>/gi, "");

  // Games with their own page can load files from a shared folder through <base>.
  const base = path.resolve(here, markup.match(/<base\b[^>]*\bhref="([^":]+)"/i)?.[1] ?? ".");
  const toUrlPath = (href) => {
    if (href.startsWith("/")) return href;
    const abs = path.resolve(base, href.split("#")[0].split("?")[0]);
    return "/" + path.relative(ROOT, abs).split(path.sep).join("/");
  };

  // ── 1. internal links ──
  for (const m of markup.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
    const href = m[1];
    if (/^(https?:|mailto:|tel:|#|data:|javascript:)/i.test(href)) continue;
    if (!resolves(toUrlPath(href))) errors.push(`${name}: dead link -> ${href}`);
  }

  // ── 2. referenced assets ──
  const assetAttrs = [
    /<img\b[^>]*\bsrc="([^"]+)"/g,
    /<source\b[^>]*\bsrcset="([^"]+)"/g,
    /<script\b[^>]*\bsrc="([^"]+)"/g,
    /<link\b[^>]*\bhref="([^"]+)"[^>]*\brel="(?:stylesheet|icon|apple-touch-icon|manifest)"/g,
    /<link\b[^>]*\brel="(?:stylesheet|icon|apple-touch-icon|manifest)"[^>]*\bhref="([^"]+)"/g,
  ];
  for (const re of assetAttrs) {
    for (const m of markup.matchAll(re)) {
      const src = m[1].split(",")[0].trim().split(" ")[0];
      if (/^(https?:|data:)/i.test(src)) continue;
      if (!resolves(toUrlPath(src))) errors.push(`${name}: missing asset -> ${src}`);
    }
  }

  // ── 3. JSON-LD ──
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(m[1], (key, value) => {
        // Google rejects video dates without a time and timezone.
        if (key === "uploadDate" && (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(value) || Number.isNaN(Date.parse(value)))) {
          errors.push(`${name}: uploadDate needs a time and timezone -> ${value}`);
        }
        return value;
      });
    } catch (e) {
      errors.push(`${name}: invalid JSON-LD (${String(e.message).slice(0, 60)})`);
    }
  }

  // ── 7. trademarked game names ──
  // The apps renamed these games (Dice Score, Calcudoku, Block Puzzle) because
  // the old names belong to other companies, but the site kept "Yahtzee" and
  // "KenKen" for weeks after. Checked in what a reader or a search snippet
  // sees: text, alt/title/meta and JSON-LD. Asset paths (yahtzee.webp), class
  // names and page scripts are internal and stay as they are.
  const visible = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b(?![^>]*application\/ld\+json)[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/\s(?:src|srcset|href|class|id|data-[\w-]+)="[^"]*"/gi, "");
  for (const m of visible.matchAll(TRADEMARKED)) errors.push(`${name}: trademarked game name "${m[0]}"`);

  // ── 6. <head> integrity ──
  // Every required meta tag can be *present* in the source and still never
  // reach the parser. Fourteen privacy pages shipped a canonical <link> with
  // no closing bracket, which swallowed the og:* metas after it as its own
  // attributes, plus a stray ">" that terminated <head> early and reparented
  // both stylesheets, the fonts, the manifest and the favicon into <body> --
  // while rendering a literal ">" as the first visible character on the page.
  // Checks 1-3 and 5 all passed on those pages throughout, because presence is
  // not the same as parses. This walks the head and asserts it tokenises.
  const headMatch = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  if (headMatch) {
    // title/script/style hold free text legitimately; comments are not content.
    const head = headMatch[1]
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<(script|style|title)\b[\s\S]*?<\/\1\s*>/gi, "");

    // Find a tag's closing ">", ignoring one inside a quoted attribute value.
    // Returns -2 if another "<" opens first, which means this tag never closed.
    const tagEnd = (s, start) => {
      let quote = null;
      for (let i = start + 1; i < s.length; i++) {
        const c = s[i];
        if (quote) { if (c === quote) quote = null; continue; }
        if (c === '"' || c === "'") { quote = c; continue; }
        if (c === ">") return i;
        if (c === "<") return -2;
      }
      return -1;
    };

    for (let i = 0; i < head.length; ) {
      const lt = head.indexOf("<", i);
      const between = lt === -1 ? head.slice(i) : head.slice(i, lt);
      if (between.trim()) {
        const stray = between.trim().slice(0, 20);
        errors.push(`${name}: stray text in <head> ends it early -> ${JSON.stringify(stray)}`);
        break;
      }
      if (lt === -1) break;
      const gt = tagEnd(head, lt);
      if (gt === -2) {
        errors.push(`${name}: unclosed tag in <head> -> ${head.slice(lt, lt + 48).replace(/\s+/g, " ")}`);
        break;
      }
      if (gt === -1) {
        errors.push(`${name}: unterminated tag in <head> -> ${head.slice(lt, lt + 48).replace(/\s+/g, " ")}`);
        break;
      }
      i = gt + 1;
    }
  }

  // ── 5. house rules ──
  if (!/<title>[^<]+<\/title>/.test(html)) errors.push(`${name}: no <title>`);
  // A description exists to be a search snippet, so a noindex page not having
  // one is correct, not a defect -- same reasoning as the canonical check below.
  if (!isNoindex && !/name="description"/.test(html)) warnings.push(`${name}: no meta description`);
  if (!isNoindex && !/rel="canonical"/.test(html)) warnings.push(`${name}: no canonical`);
  const privateActivity = /^read[\/]events[\/](thanksgiving|new-year)[\/]index\.html$/.test(name)
    || /^(characters|animals)[\\/]/.test(name);
  if (privateActivity && /cloudflareinsights/.test(html)) errors.push(`${name}: private activity must omit analytics`);
  if (!privateActivity && !/cloudflareinsights/.test(html)) warnings.push(`${name}: no analytics beacon`);
  // Reader page turns and shelf filters change the URL. With SPA tracking on,
  // Cloudflare logs each change as a page view and /read/ numbers mean nothing.
  if (/^read[\/]/.test(name) && /data-cf-beacon/.test(html) && !/"spa":\s*false/.test(html)) errors.push(`${name}: /read/ beacon must set "spa": false`);
}

// The home page features only a selection of live apps. Its total must match
// the full /apps/ directory, where Badgify and future releases also appear.
execFileSync(process.execPath, ["scripts/build-app-catalog.mjs", "--check"], { stdio: "inherit" });
const homeHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const appsHtml = fs.readFileSync(path.join(ROOT, "apps", "index.html"), "utf8");
// Each live app has a Google Play badge on /apps/, whether it sits in a full
// card, the new-games grid or the Snack Haul spotlight.
const livePlayApps = new Set([...appsHtml.matchAll(/href="\/go\/app-index\/apps-index\/([a-z0-9]+)\/"/g)].map(([, app]) => app));
const liveStat = homeHtml.match(/<div class="stat-card"><strong>(\d+)<\/strong><span class="section-copy">Live on Google Play<\/span><\/div>/);
if (!liveStat) errors.push("index.html: live Google Play stat is missing or unreadable");
else if (Number(liveStat[1]) !== livePlayApps.size) {
  errors.push(`index.html: live Google Play stat says ${liveStat[1]}, but /apps/ lists ${livePlayApps.size} live apps`);
}

// ── 4. sitemap vs disk ──
const sitemapPath = path.join(ROOT, "sitemap.xml");
if (fs.existsSync(sitemapPath)) {
  const xml = fs.readFileSync(sitemapPath, "utf8");
  const listed = new Set(
    [...xml.matchAll(/<loc>https:\/\/www\.snackpackuniverse\.com([^<]*)<\/loc>/g)].map((m) => m[1]),
  );
  for (const loc of listed) {
    if (!resolves(loc)) errors.push(`sitemap.xml: lists a page that does not exist -> ${loc}`);
  }
  // Indexable pages missing from the sitemap won't be crawled.
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, "utf8");
    if (/<meta[^>]+name="robots"[^>]+noindex/i.test(html)) continue;
    const r = rel(file);
    if (r === "404.html") continue;
    const loc = "/" + r.replace(/index\.html$/, "");
    if (!listed.has(loc)) warnings.push(`sitemap.xml: missing ${loc}`);
  }
}

const line = (s) => console.log("  " + s);
console.log(`Checked ${htmlFiles.length} pages.\n`);
if (errors.length) {
  console.log(`ERRORS (${errors.length}):`);
  errors.slice(0, 40).forEach(line);
  if (errors.length > 40) line(`... and ${errors.length - 40} more`);
  console.log("");
}
if (warnings.length) {
  console.log(`Warnings (${warnings.length}):`);
  warnings.slice(0, 25).forEach(line);
  if (warnings.length > 25) line(`... and ${warnings.length - 25} more`);
  console.log("");
}
if (!errors.length && !warnings.length) console.log("Clean.");
process.exit(errors.length && !WARN_ONLY ? 1 : 0);
