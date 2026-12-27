// Run from play/labs/whos-hiding. Export toy dioramas using the live crowd shader and kit.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const dir=process.argv[2];
if(!dir)throw Error('Provide an output folder for the PNG masters');
await mkdir(dir,{recursive:true});
const server=createServer(async(req,res)=>{
  try{
    const file=new URL(req.url,'http://localhost').pathname.slice(1);
    if(!file)return res.end('<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas>');
    const raw=await readFile(file);
    res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'application/octet-stream');
    // Private geometry primitives stay out of the production module interface.
    res.end(file==='kit3d.js'?raw+'\nexport {Build,cyl,ball,cone};':raw);
  }catch{res.writeHead(404).end()}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
  for(const id of ['beach','market']){
    const page=await browser.newPage({viewport:{width:1024,height:576},deviceScaleFactor:2});
    page.on('pageerror',e=>console.error(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    const {png,centres}=await page.evaluate(async id=>(await import('./dev/trail-scenes.js')).compose(id),id);
    await writeFile(dir+'/'+id+'.png',Buffer.from(png.split(',')[1],'base64'));
    if(process.env.WH_MAGICK)execFileSync('magick',[dir+'/'+id+'.png','-quality','92','assets/trails/'+id+'.webp']);
    else execFileSync('cwebp',['-quiet','-q','92',dir+'/'+id+'.png','-o','assets/trails/'+id+'.webp']);
    console.log(id,JSON.stringify(centres));
    await page.close();
  }
}finally{await browser.close();server.close()}
