import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const base = pathToFileURL(resolve(process.argv[2]) + "/");
const read = path => readFileSync(new URL(path,base),"utf8");
const { feature, geoPath, geoEquirectangular } = await import(new URL("vendor/atlas-vendor.js",base));
const { SOVEREIGN, displayName } = await import(new URL("src/data/roster.js",base));
const eligible = read("src/game/daily-silhouette.js").match(/SILHOUETTE_ELIGIBLE = Object.freeze\(\[([^\]]+)/)[1];
const keys = [...eligible.matchAll(/'([^']+)'/g)].map(m => m[1]);
const data = JSON.parse(read("data/facts.json")).countries;
const topo = JSON.parse(read("data/countries-50m.json"));
const shapes = feature(topo,topo.objects.countries).features;
const bank = {};
for (const key of keys) {
  const country = data[key];
  if (!SOVEREIGN.includes(key) || !country.capitalQuizEligible || country.capitals.length !== 1) continue;
  const shape = shapes.find(x => x.properties.name === key);
  // Keep the Aleutians and the Chatham Islands beside their mainland.
  const rotation = {US:120,NZ:-175}[country.flag.alpha2] || 0;
  const project = geoEquirectangular().rotate([rotation,0]).fitExtent([[10,10],[210,120]],shape);
  const path = geoPath(project).digits(rotation ? 1 : 0)(shape);
  const id = country.flag.alpha2;
  bank[id] = { name:displayName(key), capital:country.capitals[0].name,
    region:country.continent, flag:country.flag.path, path };
}
if (Object.keys(bank).length < 50) throw Error("Check the Atlas source data");
// Write only changes against v1. Keep published banks immutable for in-flight challenges.
const { countries } = await import("../workers/arcade-rooms/src/atlas-questions.js");
const delta = Object.fromEntries(Object.entries(bank).filter(([id,c])=>JSON.stringify(c)!==JSON.stringify(countries[id])));
writeFileSync("workers/arcade-rooms/src/atlas-questions.candidate.js",
  "// Generated from Atlas Quest using scripts/build-atlas-rounds.mjs\nexport const changes = " + JSON.stringify(delta,null,2) + ";\n");
