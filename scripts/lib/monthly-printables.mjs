import fs from "node:fs";

const ROOT = new URL("../../", import.meta.url);
const sheets = JSON.parse(fs.readFileSync(new URL("data/monthly-printables.json", ROOT), "utf8"));
const base = "/read/printables/";
const formats = [["a4", "A4"], ["letter", "US Letter"]];
const assets = (sheet) => [
  `${base}${sheet.month}.webp`,
  `${base}${sheet.month}-stamp.png`,
  ...formats.flatMap(([id]) => [`${base}${sheet.month}-${id}.pdf`, `${base}${sheet.month}-${id}-sheet.webp`]),
];
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

export const monthlyPreviewPaths = sheets.map((sheet) => assets(sheet)[0]);

export function renderMonthlyPrintables(placement, book) {
  const visibleSheets = book ? sheets.filter((sheet) => sheet.book === book) : sheets;
  if (!visibleSheets.length) return "";

  const cards = visibleSheets.map((sheet) => {
    const links = formats.map(([id, label]) =>
      `<a class="btn btn-secondary" href="${base}${sheet.month}-${id}.pdf" aria-label="Download ${escape(sheet.label)} ${label} PDF" download>${label} PDF</a>`
    ).join("");
    const story = book ? "" : `<p><a class="text-link" href="/read/${sheet.book}/">Read the story</a></p>`;
    const editor = `<p><a class="text-link" href="${base}editor/?month=${sheet.month}">Add a character</a></p>`;
    const details = `<div><span class="read-event-step">${escape(sheet.label)}</span><h3>${escape(sheet.title)}</h3>${story}<div class="stack-inline">${links}</div>${editor}</div>`;
    const card = `<article class="read-event-book"><img src="${assets(sheet)[0]}" alt="" width="180" height="180" loading="lazy" decoding="async">${details}</article>`;
    return `<li data-printable-month="${sheet.month}" hidden>${card}</li>`;
  }).join("\n");

  if (book) return `<div data-monthly-printables="${placement}" role="group" aria-label="Monthly printable" hidden><ul class="list-clean">${cards}</ul></div>
<script defer src="/read/monthly-printables.js"></script>`;

  return `<section id="monthly-printables" aria-labelledby="monthly-printables-title" data-monthly-printables="${placement}" hidden><div class="shell">
<h2 class="read-shelf-heading" id="monthly-printables-title">Monthly drawing and colouring sheets</h2>
<p class="read-shelf-intro">Print a free sheet for this month or get next month’s ready. Choose A4 or US Letter. <a class="text-link" href="/read/colouring/">Browse all colouring sheets</a></p>
<ul class="grid two-up list-clean">${cards}</ul>
</div></section>
<script defer src="/read/monthly-printables.js"></script>`;
}

export function validateMonthlyPrintables(hasBook) {
  const seen = new Set();
  for (const sheet of sheets) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(sheet.month) || seen.has(sheet.month)) {
      throw new Error(`Invalid or duplicate monthly printable date: ${sheet.month}`);
    }
    seen.add(sheet.month);
    if (!hasBook(sheet.book)) throw new Error(`Monthly printable book is missing: ${sheet.book}`);
    for (const asset of assets(sheet)) {
      if (!fs.existsSync(new URL(asset.slice(1), ROOT))) throw new Error(`Monthly printable asset is missing: ${asset}`);
    }
  }
}
