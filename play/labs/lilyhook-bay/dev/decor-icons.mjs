// Bake the live models at menu scale once. Shipped icons stay as they are unless you pass --all. Never render thirty thumbnails on first edit.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
const root=fileURLToPath(new URL('../',import.meta.url))
const site=path.resolve(root,'../../..')
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_HOME||site,'package.json'))('playwright')
const browser=await chromium.launch({args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage()
  await page.route('**/*',route=>{
    const file=path.resolve(root,'.'+new URL(route.request().url()).pathname)
    if(new URL(route.request().url()).pathname==="/")return route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script src="assets\/decor-icons.js"><\/script>/,'')})
    if(!file.startsWith(root)||!fs.existsSync(file))return route.abort()
    return route.fulfill({path:file})
  })
  await page.goto('http://localhost/?fresh')
  await page.waitForFunction(()=>window.__bb?.R)
  const icons=await page.evaluate(async()=>{
    const icons={},canvas=document.createElement('canvas')
    canvas.width=144;canvas.height=99
    const ctx=canvas.getContext('2d')
    for(const d of window.LilyhookBay.DECOS){
      const img=new Image()
      img.src=window.__bb.R.thumb(d.id,false)
      await img.decode()
      ctx.clearRect(0,0,144,99)
      ctx.drawImage(img,0,0,144,99)
      icons[d.id]=canvas.toDataURL('image/webp',.92)
    }
    return icons
  })
  if(!process.argv.includes('--all')){
    const shipped=JSON.parse(fs.readFileSync(path.join(root,'assets/decor-icons.js'),'utf8').match(/=(\{.*\});/s)[1])
    Object.assign(icons,shipped)
  }
  if(Object.keys(icons).length!==32)throw Error('Check decoration catalogue')
  fs.writeFileSync(path.join(root,'assets/decor-icons.js'),'window.LilyhookDecor='+JSON.stringify(icons)+';\n')
} finally {await browser.close()}
