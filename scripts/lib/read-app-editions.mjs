import fs from "node:fs";

const editions = JSON.parse(fs.readFileSync(new URL("../../data/read-app-editions.json", import.meta.url), "utf8"));
const abcReadPath = "/apps/snackpack-1-abcs-alphabet/";

export function abcReadEdition(slug, { short = false } = {}) {
  if (editions[slug]?.abcRead !== "live") return "";
  const label = short ? "Featured in ABC Read" : "Read a shorter, illustrated edition in ABC Read";
  return `<p class="read-event-meta"><a class="text-link" href="${abcReadPath}">${label}</a></p>`;
}
