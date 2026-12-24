import {best,glyph,names,pack,plural,random,range,who} from './kit.js'
export const theme='felt'
// Ranks run 3 to ace, then two, small joker and big joker.
export const power=c=>c.rank?c.rank<3?c.rank+13:c.rank:c.id==='joker0'?16:17
const sort=h=>h.sort((a,b)=>power(b)-power(a)||'SHCD'.indexOf(a.suit)-'SHCD'.indexOf(b.suit))
const groups=cards=>{const m={};for(const c of cards)(m[power(c)]??=[]).push(c);return m}
const run=(list,n)=>list.length>=n&&list.every((v,i)=>v<15&&(!i||v===list[i-1]+1))
/** Name a set of cards: {type, n (cards), top}. Null when it is not a legal set. */
export function kind(cards){
  const g=groups(cards),n=cards.length,by=k=>Object.keys(g).map(Number).filter(r=>g[r].length===k),[a,b,c,d]=[by(1),by(2),by(3),by(4)]
  const is=(type,top)=>({type,n,top})
  if(!n)return null
  if(n===2&&g[16]&&g[17])return is('rocket',99)
  if(n===4&&d.length)return is('bomb',d[0])
  if(n===1)return is('single',a[0])
  if(n===2&&b.length)return is('pair',b[0])
  if(n===3&&c.length)return is('three',c[0])
  if(n===4&&c.length)return is('three and one',c[0])
  if(n===5&&c.length&&b.length)return is('three and a pair',c[0])
  if(a.length===n&&run(a,5))return is('straight',a.at(-1))
  if(b.length*2===n&&run(b,3))return is('pairs in a row',b.at(-1))
  if(n===6&&d.length)return is('four and two',d[0])
  if(n===8&&d.length&&b.length===2)return is('four and two pairs',d[0])
  // Planes: threes in a row, alone or with one card or pair each.
  const trips=Object.keys(g).map(Number).filter(r=>g[r].length>=3&&r<15)
  for(let size=Math.floor(n/3);size>1;size--)for(let i=trips.length-size;i>=0;i--){
    const t=trips.slice(i,i+size)
    if(!run(t,2))continue
    if(n===size*3&&c.length===size)return is('plane',t.at(-1))
    if(n===size*4)return is('plane with cards',t.at(-1))
    if(n===size*5&&c.length===size&&b.length+2*d.length===size)return is('plane with pairs',t.at(-1))
  }
  return null
}
export const beats=(a,b)=>!b||a.type==='rocket'||(a.type==='bomb'?b.type!=='rocket'&&(b.type!=='bomb'||a.top>b.top):a.type===b.type&&a.n===b.n&&a.top>b.top)
/** Useful sets from a hand, cheapest cards first. */
export function sets(hand){
  const g=groups(hand),ranks=Object.keys(g).map(Number),out=[],take=(r,k)=>g[r].slice(0,k)
  const spare=(k,not,count)=>{const l=ranks.filter(r=>!not.includes(r)&&g[r].length>=k&&(g[r].length===k||g[r].length<4)).sort((a,b)=>g[a].length-g[b].length||a-b).slice(0,count);return l.length===count?l.flatMap(r=>take(r,k)):null}
  for(const r of ranks){
    const n=g[r].length
    out.push(take(r,1))
    if(n>1)out.push(take(r,2))
    if(n>2){out.push(take(r,3));for(const k of [1,2]){const x=spare(k,[r],1);if(x)out.push([...take(r,3),...x])}}
    if(n===4){out.push(take(r,4));for(const k of [1,2]){const x=spare(k,[r],2);if(x)out.push([...take(r,4),...x])}}
  }
  if(g[16]&&g[17])out.push([...g[16],...g[17]])
  for(const [k,least] of [[1,5],[2,3],[3,2]])for(let i=3;i<15;i++){
    const list=[]
    for(let r=i;r<15&&g[r]?.length>=k;r++){
      list.push(r)
      if(list.length<least)continue
      const body=list.flatMap(x=>take(x,k))
      out.push(body)
      if(k===3)for(const w of [1,2]){const x=spare(w,list,list.length);if(x)out.push([...body,...x])}
    }
  }
  return out
}
export function start(mode){
  const c=pack(1,range(13,1),2),first=random(3)
  return {mode,hands:range(3).map(()=>sort(c.splice(0,17))),extra:c,turn:first,phase:'bid',bid:0,lord:null,passes:0,table:null,by:null,bids:[null,null,null],bombs:0,log:'Bid one, two or three to be the landlord.',result:''}
}
const strong=h=>{const g=groups(h);return (g[17]?4:0)+(g[16]?3:0)+(g[15]?.length||0)*2+(g[14]?.length||0)+Object.values(g).filter(x=>x.length===4).length*5}
export function legal(s){
  if(s.result)return []
  if(s.phase==='bid')return ['pass',...[1,2,3].filter(b=>b>s.bid)]
  const last=s.table&&kind(s.table)
  return [...(s.table?['pass']:[]),...(s.turn?[choose(s)].filter(m=>m!=='pass'):sets(s.hands[0]).filter(x=>beats(kind(x),last)).map(x=>['play',...x.map(c=>c.id)]))]
}
export function advance(s,m){
  if(s.result)return s
  const n=structuredClone(s),p=s.turn
  if(s.phase==='bid'){
    if(!legal(s).includes(m))return s
    n.bids[p]=m
    if(m!=='pass'){n.bid=m;n.lord=p}
    n.log=who(p,m==='pass'?'pass':'bid')+(m==='pass'?'.':' '+m+'.')
    n.turn=(p+1)%3
    if(m===3||n.bids.every(x=>x!==null)){
      if(n.lord===null)return {...start(s.mode),log:'Everyone passed. New cards.'}
      n.hands[n.lord]=sort([...n.hands[n.lord],...n.extra])
      n.turn=n.lord
      n.phase='play'
      n.log=(n.lord?names[n.lord]+' is':'You are')+' the landlord and '+(n.lord?'takes':'take')+' '+n.extra.map(glyph).join(' ')+'.'
    }
    return n
  }
  if(m==='pass'){
    if(!s.table)return s
    n.log=who(p,'pass')+'.'
    n.passes++
    n.turn=(p+1)%3
    if(n.passes===2){n.table=null;n.passes=0;n.log+=' '+(n.turn?names[n.turn]+' leads.':'You lead.')}
    return n
  }
  if(m?.[0]!=='play')return s
  const ids=m.slice(1),cards=s.hands[p].filter(c=>ids.includes(c.id)),k=kind(cards)
  if(cards.length!==ids.length||!k||!beats(k,s.table&&kind(s.table)))return s
  n.hands[p]=s.hands[p].filter(c=>!ids.includes(c.id))
  n.table=cards
  n.by=p
  n.passes=0
  n.turn=(p+1)%3
  if(k.type==='bomb'||k.type==='rocket')n.bombs++
  n.log=who(p,'play')+(k.type==='bomb'||k.type==='rocket'?' a '+k.type+'!':'.')
  if(!n.hands[p].length){
    const lord=p===s.lord,won=lord?p===0:s.lord!==0,points=s.bid*2**n.bombs
    n.result=(won?'You win! ':'You lose. ')+(lord?(p?names[p]+' the landlord goes':'You go')+' out first':(p?names[p]+' goes':'You go')+' out for the farmers')+', worth '+plural(points,'point')+'.'
  }
  return n
}
/** A rough count of turns needed to empty a hand. */
function turns(hand){
  let left=hand,n=0
  while(left.length){
    const x=best(sets(left),c=>{const k=kind(c);return c.length*(k.type==='straight'||k.type.startsWith('plane')||k.type==='pairs in a row'?1.25:1)-k.top*.05-(k.type==='bomb'?2:0)-(k.type.startsWith('four')?3:0)})
    left=left.filter(c=>!x.includes(c))
    n++
  }
  return n
}
export function choose(s){
  const p=s.turn,h=s.hands[p]
  if(s.phase==='bid'){const v=strong(h),want=v>=10?3:v>=7?2:v>=5?1:0;return want>s.bid?want:'pass'}
  const last=s.table&&kind(s.table),o=sets(h).filter(x=>beats(kind(x),last)),as=x=>['play',...x.map(c=>c.id)]
  const out=o.find(x=>x.length===h.length)
  if(out)return as(out)
  if(!o.length)return 'pass'
  const friend=s.table&&p!==s.lord&&s.by!==s.lord,foes=s.hands.map((x,q)=>[x.length,q]).filter(([,q])=>q!==p&&(p===s.lord||q===s.lord)).map(x=>x[0]),low=Math.min(...foes)
  const now=turns(h)
  const rate=x=>{
    const k=kind(x),left=h.filter(c=>!x.includes(c)),big=k.type==='bomb'||k.type==='rocket'
    return (now-turns(left))*7-k.top*(s.table?.55:.4)-(big?(low<5?3:22):0)+(s.table?0:x.length*1.2)+(low===1&&k.type==='single'?k.top*1.5:0)
  }
  const pick=best(o,rate)
  // Let a partner keep the lead, and do not break up a good hand for little gain.
  if(s.table&&(friend&&(last.top>11||s.hands[s.by].length<4)||rate(pick)<(low<5?-24:-13)))return 'pass'
  return as(pick)
}
export const pace=()=>1000
export const auto=s=>s.turn>0
export function draw(s,k){
  for(const p of [1,2])k.seat(p,names[p]+(s.lord===p?' 👑':'')+' · '+(s.phase==='bid'?s.bids[p]??s.hands[p].length:s.hands[p].length),{on:s.turn===p&&!s.result})
  k.stat(s.lord===null?'Bid · '+(s.bid||'none'):s.lord?'You farm with '+names[3-s.lord]:'You are landlord 👑')
  const mid=k.box('k-centre dz')
  if(s.phase==='bid')s.extra.forEach(()=>k.back(mid))
  else if(s.table)s.table.forEach(c=>k.face(mid,c))
  else k.text(mid,s.turn?names[s.turn]+' leads':'You lead','k-note')
  if(s.phase==='play')k.box('sc-info',s.table?(s.by?names[s.by]:'You')+' · '+kind(s.table).type:'Worth '+s.bid*2**s.bombs)
  k.log(s.log)
  const mine=!s.turn&&!s.result,row=k.box('shed-hand tight')
  s.hands[0].forEach(c=>k.face(row,c,{id:'c-'+c.id.replace('.','_'),tap:mine&&s.phase==='play'?()=>k.toggle(c.id,20):undefined,cls:k.picked.includes(c.id)?'chosen':''}))
  if(!mine)return
  if(s.phase==='bid'){k.say('How much is this hand worth as landlord, alone against two?');for(const m of legal(s))k.act(m==='pass'?'Pass':m,m,'bid-'+m,m==='pass'?'':'k-num');return}
  const cards=s.hands[0].filter(c=>k.picked.includes(c.id)),x=kind(cards),good=x&&beats(x,s.table&&kind(s.table)),hint=choose(s)
  k.say(cards.length?x?good?x.type[0].toUpperCase()+x.type.slice(1)+'.':'That does not beat the table.':'Those cards do not make a set.':s.table?'Beat the '+kind(s.table).type+' or pass.':'Lead any set.')
  k.act('Play',good?['play',...cards.map(c=>c.id)]:null,'put')
  k.act('Hint',()=>k.pick(hint==='pass'?[]:hint.slice(1)),'hint','')
  k.act('Pass',s.table?'pass':null,'pass',hint==='pass'?'primary':'')
}
export const clicks=(s,m)=>[...m.slice(1).map(x=>'c-'+x.replace('.','_')),'put']
