import {badges} from "../locals.mjs";
import fs from "node:fs";
import path from "node:path";
for(const [id,svg] of Object.entries(badges)){
  const file=path.join(process.argv[2],id+".svg");
  if(process.argv.includes("--check")){
    if(fs.readFileSync(file,"utf8")!==svg+"\n")throw Error(id);
  }else fs.writeFileSync(file,svg+"\n");
}
const source=fs.readFileSync(new URL("../app.js",import.meta.url),"utf8");
for(const [,id] of source.matchAll(/\btip\("([^"]+)"/g)){
  if(!badges[id])throw Error("Unknown speaker "+id);
}
