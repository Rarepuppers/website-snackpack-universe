// Run from this checkout with Playwright installed after editing starfield.mjs.
import {chromium} from "playwright";
import {mkdir,writeFile} from "node:fs/promises";
import {starfield,earthMap} from "./starfield.mjs";
import {cosmos} from "./cosmos.mjs";
const target=new URL("../assets/art/cosmos/",import.meta.url);
await mkdir(target,{recursive:true});
const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  await page.addScriptTag({content:starfield.toString()});
  await page.addScriptTag({content:earthMap.toString()});
  const globe=await page.evaluate(()=>window.earthMap().toDataURL("image/webp",.97));
  await writeFile(new URL("earth.webp",target),Buffer.from(globe.split(",")[1],"base64"));
  for(const [i,layer] of cosmos({PROPS:{}}).entries()){
    if(i<4) continue;
    const url=await page.evaluate(([i,d])=>window.starfield(i,d).toDataURL("image/webp",.94),[i,layer.traffic[0][5]]);
    if(!url.startsWith("data:image/webp;base64,")) throw Error("WebP encoding failed");
    await writeFile(new URL(i+".webp",target),Buffer.from(url.split(",")[1],"base64"));
  }
} finally {await browser.close()}
