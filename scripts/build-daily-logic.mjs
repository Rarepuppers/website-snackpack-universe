// Produce compact, verified editions of Train Tracks and Dominosa. No solver runs in the browser.
import fs from 'node:fs'
let seed=421833
function random(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/2**32*n)}
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=random(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const range=n=>Array.from({length:n},(_,i)=>i)
const neighbors=(i,w,n)=>[i+1,i-1,i-w,i+w].filter(j=>j>=0&&j<n&&(Math.abs(j-i)===w||Math.floor(i/w)===Math.floor(j/w)))
function railway(size){
const rails=range(size*size).map(i=>neighbors(i,size,size*size))
return function route(){
  const path=[size*random(size)]
  while(path.length<size*4+2){
    const here=path.at(-1)
    if(here%size===size-1&&path.length>=size*3-2&&random(3))break
    const choices=rails[here].filter(n=>!path.includes(n))
    if(!choices.length)return
    path.push(choices[random(choices.length)])
  }
  if(path.at(-1)%size!==size-1)return
  const count=f=>range(size).map(i=>path.filter(v=>f(v)===i).length)
  const rows=count(v=>Math.floor(v/size)),cols=count(v=>v%size)
  if([...rows,...cols].includes(0))return
  // Enumerate all simple A–B paths with these edge totals, then add
  // compulsory rail segments until exactly one path remains.
  const alternatives=[],seen=new Set()
  function search(i){
    const y=Math.floor(i/size),x=i%size
    if(!rows[y]||!cols[x]||seen.has(i))return
    seen.add(i);rows[y]--;cols[x]--
    if(i===path.at(-1)){
      const other=[...seen]
      if(seen.size===path.length&&String(other)!==String(path))alternatives.push(other)
    }else for(const next of rails[i])search(next)
    rows[y]++;cols[x]++;seen.delete(i)
  }
  search(path[0])
  const clues=[]
  for(const at of shuffle(range(path.length-2).map(n=>n+1))){
    if(clues.some(i=>Math.abs(i-at)<3))continue
    const matches=other=>{
      const j=other.indexOf(path[at])
      return j>0&&[other[j-1],other[j+1]].includes(path[at-1])&&[other[j-1],other[j+1]].includes(path[at+1])
    }
    if(clues.length>=2&&alternatives.every(matches))continue
    clues.push(at)
    for(let i=alternatives.length-1;i>=0;i--)if(!matches(alternatives[i]))alternatives.splice(i,1)
    if(!alternatives.length&&clues.length>=2)break
  }
  if(!alternatives.length&&clues.length<=4)return [path,clues]
}
}
const route=railway(6)
const adj=range(30).map(i=>neighbors(i,5,30))
function bed(){
  const open=new Set(range(30)),pairs=[],values=[]
  for(let a=0;a<=4;a++)for(let b=a;b<=4;b++)values.push(random(2)?[a,b]:[b,a])
  shuffle(values)
  const cells=[]
  function tile(){
    if(!open.size)return true
    const i=Math.min(...open)
    open.delete(i)
    for(const j of shuffle(adj[i].filter(v=>open.has(v)))){
      open.delete(j)
      if(tile()){pairs.push([i,j]);return true}
      open.add(j)
    }
    open.add(i)
    return false
  }
  if(!tile())return
  pairs.forEach(([i,j],k)=>{[cells[i],cells[j]]=values[k]})
  const used=new Set(),taken=new Set()
  let solutions=0
  function solve(i){
    if(solutions>1)return
    while(taken.has(i))i++
    if(i===30){solutions++;return}
    taken.add(i)
    for(const j of adj[i]){
      const key=Math.max(cells[i],cells[j])*5+Math.min(cells[i],cells[j])
      if(taken.has(j)||used.has(key))continue
      taken.add(j);used.add(key);solve(i+1);used.delete(key);taken.delete(j)
    }
    taken.delete(i)
  }
  solve(0)
  if(solutions===1)return [cells.join(''),pairs.flat()]
}
for(const [game,build] of Object.entries({'train-tracks':route,'domino-pairs':bed})){
  const entries=new Map()
  while(entries.size<512){
    const item=build()
    if(item)entries.set(String(item[0]),item)
  }
  fs.writeFileSync('play/puzzle-kit/'+game+'.js','export default '+JSON.stringify([...entries.values()])+'\n')
  console.log(game,entries.size)
}

for(const size of [5,7,8]){
  const build=railway(size),entries=new Map()
  while(entries.size<384){
    const item=build()
    if(item)entries.set(String(item[0]),item)
  }
  fs.writeFileSync('play/puzzle-kit/rail-'+size+'.js','export default '+JSON.stringify([...entries.values()])+'\n')
}
