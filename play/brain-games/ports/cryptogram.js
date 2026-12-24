import {plural} from './kit.js'
import {BOOKS,QUOTES} from './quotes.js'
export const theme='night'
const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const size=text=>text.replace(/[^A-Za-z]/g,'').length
const bands={short:n=>n<=38,medium:n=>n>38&&n<=65,long:n=>n>65}
const gifts={short:3,medium:2,long:0,daily:1}
/** Local calendar day as a number, so the daily quote changes at midnight. */
export function today(d=new Date()){return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)}
function seeded(seed){
  let x=seed>>>0
  return ()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296)
}
function code(random){
  // No letter may stand for itself.
  for(;;){
    const a=[...ABC]
    for(let i=25;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
    if(a.every((c,i)=>c!==ABC[i]))return a.join('')
  }
}
export const text=s=>QUOTES[s.quote][1].toUpperCase()
export const plain=(s,c)=>ABC[s.code.indexOf(c)]
export const secret=(s,c)=>s.code[ABC.indexOf(c)]
/** Code letters in the order they first appear. */
export const used=s=>[...new Set([...text(s)].filter(c=>ABC.includes(c)))].map(c=>secret(s,c))
export function start(mode,day=today()){
  const daily=mode==='daily',random=daily?seeded(day*7919+17):Math.random
  const pool=QUOTES.flatMap(([,t],i)=>daily?size(t)>38?[i]:[]:bands[mode](size(t))?[i]:[])
  // A step that shares no factor with the pool visits every quote before repeating.
  let step=37
  while(daily&&pool.length%step===0)step+=2
  const s={mode,turn:0,quote:daily?pool[day*step%pool.length]:pool[Math.floor(random()*pool.length)],code:code(random),guess:{},given:[],hints:0,at:0,day:daily?day:null,result:''}
  // Give away the most common letters, but never the whole of a short word.
  const count=c=>[...text(s)].filter(x=>secret(s,x)===c).length
  const list=used(s).sort((a,b)=>count(b)-count(a)||a.localeCompare(b)).slice(0,gifts[mode])
  for(const c of list){s.guess[c]=plain(s,c);s.given.push(c)}
  s.at=next(s,-1)
  return s
}
const cells=s=>[...text(s)].map((c,i)=>ABC.includes(c)?i:-1).filter(i=>i>=0)
const cipher=(s,at)=>secret(s,text(s)[at])
/** The next empty letter after a position, wrapping round. */
function next(s,from){
  const open=cells(s).filter(i=>!s.guess[cipher(s,i)])
  return open.find(i=>i>from)??open[0]??from
}
export const wrong=s=>used(s).filter(c=>s.guess[c]&&s.guess[c]!==plain(s,c))
export const full=s=>used(s).every(c=>s.guess[c])
/** Moves: ['at', position], ['set', letter], 'erase', 'hint' or 'check'. */
export function allowed(s,m){
  if(s.result)return false
  const c=cipher(s,s.at)
  if(m==='hint')return !s.given.includes(c)||!full(s)||wrong(s).length>0
  if(m==='check')return full(s)&&wrong(s).length>0
  if(m==='erase')return !!s.guess[c]&&!s.given.includes(c)
  if(m?.[0]==='at')return cells(s).includes(m[1])
  return m?.[0]==='set'&&ABC.includes(m[1])&&m[1].length===1&&!s.given.includes(c)
}
export function advance(s,m){
  if(!allowed(s,m))return s
  if(m[0]==='at')return {...s,at:m[1]}
  const c=cipher(s,s.at),n={...s,guess:{...s.guess}}
  if(m==='erase'){delete n.guess[c];return n}
  if(m==='check'){for(const x of wrong(s))delete n.guess[x];n.at=next(n,-1);return n}
  let letter=m[1],to=c
  if(m==='hint'){
    if(s.given.includes(c))to=used(s).find(x=>s.guess[x]!==plain(s,x))
    letter=plain(s,to)
    n.given=[...s.given,to]
    n.hints++
  }
  // One letter can only stand for one code letter.
  for(const x of Object.keys(n.guess))if(n.guess[x]===letter&&x!==to){if(n.given.includes(x))return s;delete n.guess[x]}
  n.guess[to]=letter
  if(full(n)&&!wrong(n).length)n.result='Solved'+(n.hints?' with '+plural(n.hints,'hint'):' without hints')+'!'
  else n.at=next(n,s.at)
  return n
}
export function choose(s){
  const bad=wrong(s)[0]
  if(bad)return 'check'
  return s.guess[cipher(s,s.at)]?['at',next(s,s.at)]:['set',plain(s,cipher(s,s.at))]
}
export const clicks=(s,m)=>m[0]==='at'?['c-'+m[1]]:[m]
let live
globalThis.document&&addEventListener('keydown',e=>{
  if(!live||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,select,textarea,dialog'))return
  const key=e.key.toUpperCase(),{s,k}=live,all=cells(s),i=all.indexOf(s.at)
  const m=key.length===1&&ABC.includes(key)?['set',key]:key==='BACKSPACE'||key==='DELETE'?'erase':key==='ARROWRIGHT'?['at',all[(i+1)%all.length]]:key==='ARROWLEFT'?['at',all.at(i-1)]:null
  if(!m)return
  e.preventDefault()
  k.go(m)
})
export function draw(s,k){
  live=s.result?null:{s,k}
  const [book,line]=QUOTES[s.quote],now=cipher(s,s.at)
  k.stat(s.day===null?'Letters '+used(s).filter(c=>s.guess[c]).length+'/'+used(s).length:'Daily · '+new Date(s.day*864e5).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}))
  k.stat('Hints · '+s.hints)
  if(s.result){
    k.box('cg-quote','“'+line+'”')
    k.box('cg-source',BOOKS[book][0]+', '+BOOKS[book][1])
    return
  }
  const page=k.box('cg-text')
  let at=0
  for(const word of text(s).split(' ')){
    const box=k.box('cg-word','',page)
    box.style.setProperty('--len',word.length)
    for(const ch of word){
      const i=at++
      if(!ABC.includes(ch)){k.text(box,ch,'cg-mark');continue}
      const c=secret(s,ch),given=s.given.includes(c)
      const node=k.cell(box,'',{move:['at',i],id:'c-'+i,cls:'cg-cell'+(c===now?' same':'')+(i===s.at?' here':'')+(given?' given':''),label:'Code '+c+', '+(s.guess[c]||'empty')})
      k.text(node,s.guess[c]||'','cg-guess')
      k.text(node,c,'cg-code')
    }
    at++
  }
  const keys=k.box('cg-keys')
  for(const row of ['QWERTYUIOP','ASDFGHJKL','ZXCVBNM']){
    const line=k.box('cg-row','',keys)
    for(const c of row){
      const owner=Object.keys(s.guess).find(x=>s.guess[x]===c)
      k.cell(line,c,{button:true,move:allowed(s,['set',c])&&!s.given.includes(owner)?['set',c]:undefined,id:'key-'+c,cls:'cg-key'+(owner?' used':''),label:c+(owner?', used for '+owner:'')})
    }
  }
  k.say(full(s)?wrong(s).length+' of your letters '+(wrong(s).length===1?'is':'are')+' wrong.':s.given.includes(now)?'That letter is given. Pick another.':'Every '+now+' in the code is the same letter. What is it?')
  if(full(s))k.act('Clear wrong letters','check','check')
  k.act('Erase',allowed(s,'erase')?'erase':null,'erase','')
  k.act('Hint',allowed(s,'hint')?'hint':null,'hint','')
}
