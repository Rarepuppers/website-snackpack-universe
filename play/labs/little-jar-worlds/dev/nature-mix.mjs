// Render an isolated rain loop with no playback or microphone access.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
const browser=await chromium.launch()
try{
 const page=await browser.newPage()
 const metrics=await page.evaluate(async source=>{
   const mod=await import(URL.createObjectURL(new Blob([source],{type:'text/javascript'})))
   const rate=24000
   let seed=823
   Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   let ctx
   window.AudioContext=class extends OfflineAudioContext {
     constructor(){super(1,rate*6,rate);ctx=this}
   }
   mod.settings({nature:'Soft'});mod.unlock();mod.rain(1)
   const change=(second,options)=>ctx.suspend(second).then(()=>{mod.settings(options);return ctx.resume()})
   change(2,{nature:'Normal'})
   change(3,{noAmbience:true})
   change(4,{nature:'Soft'})
   ctx.suspend(5).then(()=>{mod.setMuted(true);return ctx.resume()})
   const samples=(await ctx.startRendering()).getChannelData(0)
   const rms=t=>Math.sqrt(samples.slice((t-.25)*rate,t*rate).reduce((a,b)=>a+b*b,0)/(.25*rate))
   return [2,3,4,5,6].map(rms)
 },readFileSync(new URL('../audio.js',import.meta.url),'utf8'))
 const [soft,normal,off,again,muted]=metrics
 console.log('Rain RMS: Soft/Normal, Off, Soft again/Normal, Muted',soft/normal,off,again/normal,muted)
 assert(normal>0 && off<.000001 && muted===0)
 for(const level of [soft,again])assert(level/normal>.18 && level/normal<.33)
}finally{await browser.close()}
