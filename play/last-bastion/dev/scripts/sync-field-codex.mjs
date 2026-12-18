import {readFile,writeFile} from "node:fs/promises";
import {createServer} from "vite";
const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,watch:null,hmr:false},optimizeDeps:{noDiscovery:true},logLevel:"error"});
try{
  const {ITEM_CATALOG}=await server.ssrLoadModule("/src/game/content/itemCatalog.ts");
  const path=new URL("../../last-bastion-codex.html",import.meta.url);
  const html=await readFile(path,"utf8");
  const items=ITEM_CATALOG.map(({id,name,description,rarity,basePrice,tags})=>JSON.stringify({id,name,text:description,rarity,basePrice,tags,status:"live",glyph:"◇"}));
  const section=["// BEGIN FIELD ITEMS","const FIELD_ITEMS = [",items.join(",\n"),"];","// END FIELD ITEMS"].join("\n");
  const output=html.replace(/\/\/ BEGIN FIELD ITEMS[\s\S]*?\/\/ END FIELD ITEMS/,()=>section);
  if(!output.includes(section))throw Error("Missing field item marker");
  await writeFile(path,output);
}finally{await server.close()}
