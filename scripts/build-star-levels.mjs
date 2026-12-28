import fs from 'node:fs'
import {random,range,mix} from '../play/puzzle-kit/engine.js'
const roll=random(33451),levels=[]
for(const n of [7,8,9]){
 const options=[]
 function search(chosen){
  if(chosen.length===n){options.push(chosen.map((x,y)=>y*n+x));return}
  for(let i=0;i<n;i++)if(!chosen.includes(i)&&Math.abs((chosen.at(-1)??-10)-i)>1)search([...chosen,i])
 }
 search([])
 for(let i=1;i<=24;){
  const solution=options[roll(options.length)]
  const region=Array(n*n).fill(-1)
  solution.forEach((p,j)=>region[p]=j)
  const queue=mix(solution,roll).slice(n-5)
  while(queue.length){
   const k=roll(queue.length),v=queue[k]
   const neighbors=[v-1,v+1,v-n,v+n].filter(t=>region[t]===-1&&Math.abs(t%n-v%n)<=1)
   if(!neighbors.length){queue.splice(k,1);continue}
   const t=neighbors[roll(neighbors.length)]
   region[t]=region[v]
   queue.push(t)
  }
  if(region.includes(-1)||options.some(o=>o!==solution&&o.reduce((bits,p)=>bits|(1<<region[p]),0)===(1<<n)-1))continue
  const mode=['medium','hard','expert'][n-7]
  levels.push({id:'star-'+mode+'-'+i,title:mode+' '+i,mode,n,starsPerLine:1,region,solution})
  i++
 }
}
fs.writeFileSync('play/brain-games/logic/stars.js',"globalThis.packs['star-battle'].push(..."+JSON.stringify(levels)+")\n")
