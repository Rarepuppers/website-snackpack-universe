// Build an offline review copy outside the website. No server or telemetry.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = name => fs.readFileSync(path.join(root,name),"utf8");
const out = path.resolve(process.argv[2]);
const imports = {};
const banner = "data:image/jpeg;base64,"+fs.readFileSync(path.join(root,"fern-menu.jpg")).toString("base64");
const files = [...fs.readdirSync(root).filter(f=>f.endsWith(".js")),
  "vendor/three.module.min.js","vendor/utils/BufferGeometryUtils.js"];
for (const name of files) {
  const code = read(name).replace("fern-menu.jpg",banner).replace(/from (["'])(\.\.?\/[^"']+\.js)\1/g,
    (_,quote,rel)=>'from "jar/'+path.posix.join(path.posix.dirname(name),rel)+'"');
  imports["jar/"+name] = "data:text/javascript;base64,"+Buffer.from(code).toString("base64");
}
const clock = process.argv.includes("--4x")
  ? `<script>(${(await import("./accelerate.mjs")).accelerate})()</script>`
  : "";
const html = read("index.html")
  .replace("<head>",()=>"<head>"+clock)
  .replace(/<link[^>]+>/g,"")
  .replace("</head>",()=>"<style>"+read("style.css")+"</style></head>")
  .replace(/<script type="module"[\s\S]*<\/script>/,
    ()=>`<!-- ${read("vendor/three-LICENSE.txt")} -->
<script type="importmap">${JSON.stringify({imports})}</script>
<script type="module">import "jar/app.js";</script>`);
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,html);
console.log(out,fs.statSync(out).size);
