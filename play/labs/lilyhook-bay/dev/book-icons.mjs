// Bake the same geometry used by Inspect. No WebGL readback during a cast.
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
  page.on("pageerror",e=>console.error(e.message))
  page.on("console",m=>{if(m.type()==="error")console.error(m.text().slice(0,1500))})
  await page.route('**/*',route=>{
    const file=path.resolve(root,'.'+new URL(route.request().url()).pathname)
    if(!file.startsWith(root)||!fs.existsSync(file))return route.abort()
    return route.fulfill({path:file})
  })
  await page.goto('http://localhost/dev/gallery.html')
  await page.waitForSelector('section:nth-child(40)')
  const icons=await page.evaluate(async()=>{
    const icons={}, canvas=document.createElement('canvas')
    canvas.width=144;canvas.height=99
    const ctx=canvas.getContext('2d')
    for(const [i,card] of [...document.querySelectorAll('section')].entries()){
      const id=window.LilyhookBay.SPECIES[i].id
      for(const [j,img] of [...card.querySelectorAll('img')].entries()){
        await img.decode()
        ctx.clearRect(0,0,144,99)
        ctx.drawImage(img,0,0,144,99)
        icons[id+'#'+j]=canvas.toDataURL('image/webp',.91)
      }
    }
    return icons
  })
  if(Object.keys(icons).length!==240)throw Error('Check the species count')
  fs.writeFileSync(path.join(root,'assets/book-icons.js'),'window.LilyhookIcons='+JSON.stringify(icons)+';\n')
} finally {await browser.close()}
