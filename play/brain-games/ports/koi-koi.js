import {best,names,plural,total,who} from './kit.js'
import {DECK,advance as step,bankValue,card,deal,matches,score} from './koi-rules.js'
export const theme='night'
const plans={quick:{deals:1,level:1},match:{deals:3,level:2},year:{deals:12,level:3}}
const kinds=['bright','animal','ribbon','plain']
const titles={bright:'Brights',animal:'Animals',ribbon:'Ribbons',plain:'Plains'}
// What to call each card aloud.
const called={poetry:'poetry ribbon',ribbon:'ribbon',blue:'blue ribbon',curtain:'curtain',rain:'rain man',cup:'sake cup',mum:'chrysanthemum'}
export const say=id=>{
  const c=card(id),plain=c.kind==='plain'
  return c.plant+(plain?c.subject==='lightning'?' lightning':'':' '+(called[c.subject]||c.subject))
}
function wrap(s,round,log){
  return {...s,round,turn:round.turn,phase:round.phase,log}
}
export function start(mode){
  const seed=Math.floor(Math.random()*4294967296),dealer=Math.random()<.5?0:1
  const s={mode,seed,dealer,index:0,scores:[0,0],result:''}
  return wrap(s,deal(seed,dealer),dealer?'Panda plays first.':'You play first.')
}
/** Moves: ['play',card], ['choose',card], 'bank', 'continue' or 'next'. */
export function legal(s){
  const r=s.round
  if(s.result)return []
  if(s.phase==='between')return ['next']
  if(r.phase==='decide')return ['bank','continue']
  if(r.phase==='choose')return matches(r.field,r.pending.id).map(id=>['choose',id])
  return r.hands[r.turn].map(id=>['play',id])
}
export function advance(s,m){
  const was=s.round,p=was.turn
  if(!legal(s).some(x=>String(x)===String(m)))return s
  if(m==='next'){
    const index=s.index+1,dealer=(s.dealer+index)%2
    return wrap({...s,index},deal(s.seed+7919*index,dealer),dealer?'Panda plays first.':'You play first.')
  }
  const r=step(was,typeof m==='string'?{type:m}:{type:m[0],id:m[1]})
  const won=r.captures[p].slice(was.captures[p].length)
  let log=m==='continue'?who(p,'call')+' koi-koi! The deal goes on.':m==='bank'?'':won.length?who(p,'take')+' '+won.map(say).join(', ')+'.':m[0]==='play'&&r.phase!=='choose'?who(p,'leave')+' '+say(m[1])+' on the table.':was.phase==='choose'?s.log:who(p,'play')+' '+say(m[1])+'.'
  if(r.phase==='choose'&&!won.length&&r.pending.source==='stock')log=who(p,'draw')+' '+say(r.pending.id)+'.'
  const n=wrap(s,r,log)
  if(!r.result)return n
  const {winner,points}=r.result
  if(winner!==null)n.scores=s.scores.with(winner,s.scores[winner]+points)
  n.log=winner===null?'Nobody finished a new set. The deal is a draw.':who(winner,'bank')+' '+plural(points,'point')+(r.calledAt[1-winner]?', doubled by the koi-koi call':'')+'.'
  if(s.index+1<plans[s.mode].deals)n.phase='between'
  else{
    const [a,b]=n.scores
    n.result=(a===b?'A draw.':a>b?'You win!':'Panda wins.')+' '+a+' – '+b+'.'
  }
  return n
}
export const pace=()=>1100
/** The rival sees its own hand, the table and both capture piles. Nothing hidden. */
export function choose(s){
  if(s.phase==='between')return 'next'
  const r=s.round,p=r.turn,hand=r.hands[p],level=plans[s.mode].level
  if(r.phase==='decide'){
    const points=bankValue(r),last=s.index+1===plans[s.mode].deals
    if(last&&s.scores[p]+points<=s.scores[1-p]&&hand.length>1)return 'continue'
    return level>1&&hand.length>=4&&points<3&&!r.calledAt[1-p]?'continue':'bank'
  }
  const weight=id=>({bright:5,animal:3,ribbon:2,plain:1})[card(id).kind]
  const value=ids=>score([...r.captures[p],...ids]).total*20+(level>1?score([...r.captures[1-p],...ids]).total*6:0)
    +(level>2?ids.filter(id=>hand.some(x=>x!==id&&card(x).month===card(id).month)).length:0)+total(ids,weight)
  return best(legal(s),([,id])=>{
    if(r.phase==='choose')return value([r.pending.id,id])
    const on=matches(r.field,id)
    return !on.length?-weight(id):on.length===2?Math.max(...on.map(x=>value([id,x]))):value([id,...on])
  })
}
const place=new Map(DECK.map((c,i)=>[c.id,i]))
export function draw(s,k){
  const r=s.round,over=s.phase==='between'||s.result,deals=plans[s.mode].deals
  for(const p of [0,1])k.seat(p,names[p]+' · '+s.scores[p],{on:r.turn===p&&!over})
  if(deals>1)k.stat('Deal '+(s.index+1)+'/'+deals)
  function flower(parent,id,o={}){
    const c=card(id),i=place.get(id)
    const node=k.cell(parent,'',{...o,cls:'hk '+(o.cls||''),label:say(id)+', month '+c.month+', '+c.kind})
    node.style.setProperty('--x',i%12)
    node.style.setProperty('--y',Math.floor(i/12))
    k.text(node,c.month,'hk-month')
    return node
  }
  function pile(p){
    const row=k.box('hk-taken')
    k.text(row,names[p],'cn-who')
    for(const kind of kinds){
      const own=r.captures[p].filter(id=>card(id).kind===kind)
      if(!own.length)continue
      const g=k.box('hk-group','',row)
      const fan=k.box('hk-fan','',g)
      own.forEach(id=>flower(fan,id))
      k.text(g,titles[kind]+' '+own.length,'hk-kind')
    }
    if(!r.captures[p].length)k.text(row,'Nothing captured yet','k-small')
  }
  const sets=p=>score(r.captures[p]).awards.map(a=>a.title+' '+a.points).join(' · ')
  if(over){
    k.box('pr-title',s.log)
    pile(1)
    if(sets(1))k.box('hk-sets',sets(1))
    pile(0)
    if(sets(0))k.box('hk-sets',sets(0))
    if(!s.result){k.say(plural(deals-s.index-1,'deal')+' to go.');k.act('Next deal','next','next')}
    return
  }
  const mine=!r.turn,options=mine?legal(s):[]
  pile(1)
  const field=k.box('hk-field')
  for(const id of r.field){
    const ok=r.phase==='choose'&&options.some(m=>m[1]===id)
    flower(field,id,{id:'f-'+id,move:ok?['choose',id]:undefined,cls:ok?'playable':''})
  }
  const side=k.box('hk-stock','',field)
  k.text(side,r.stock.length,'hk hk-back')
  if(r.phase==='choose')flower(field,r.pending.id,{cls:'pending'})
  k.log(s.log)
  pile(0)
  const now=sets(0)
  if(now)k.box('hk-sets',now)
  const hand=k.box('hk-hand')
  for(const id of r.hands[0]){
    const ok=mine&&r.phase==='play',fit=matches(r.field,id).length
    flower(hand,id,{id:'h-'+id,move:ok?['play',id]:undefined,cls:ok&&fit?'playable':''})
  }
  if(!mine)return
  if(r.phase==='choose')return k.say('Two cards match '+say(r.pending.id)+'. Take one.')
  if(r.phase==='decide'){
    k.say('Your sets are worth '+plural(bankValue(r),'point')+'. Bank them, or call koi-koi to play for more?')
    k.act('Bank '+bankValue(r),'bank','bank')
    return k.act('Koi-koi','continue','continue','')
  }
  k.say(r.hands[0].some(id=>matches(r.field,id).length)?'Glowing cards match a month on the table.':'No match. Leave a card you can spare.')
}
