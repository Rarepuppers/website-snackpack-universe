import {best,glyph,high,names,pack,plural,random,range,rankLabel,total,who} from './kit.js'
export const theme='felt'
// Hand and Foot uses the same table with more cards and a second hand.
export const plans={
  canasta:{decks:2,jokers:4,deal:15,foot:0,need:2,fours:true},
  foot:{decks:3,jokers:6,deal:11,foot:11,need:3,fours:false},
}
const goals={deal:0,short:3000,full:5000}
export const plan=s=>plans[s.kind]
export const wild=c=>c.rank===0||c.rank===2
export const red3=c=>c.rank===3&&'DH'.includes(c.suit)
export const worth=c=>c.rank===0?50:c.rank===2||c.rank===1?20:c.rank>=8?10:5
const order=(a,b)=>(wild(a)?20-a.rank:high(a))-(wild(b)?20-b.rank:high(b))||a.suit.localeCompare(b.suit)
export const first=score=>score<0?15:score<1500?50:score<3000?90:120
const sum=cards=>total(cards,worth)
const laid=(s,p)=>total(Object.values(s.melds[p]),sum)
export const canastas=(s,p)=>Object.values(s.melds[p]).filter(m=>m.length>=7)

function draw1(s,p){
  // Red threes go straight to the table and are replaced.
  while(s.stock.length){
    const c=s.stock.pop()
    if(!red3(c))return s.hands[p].push(c),true
    s.reds[p]++
  }
  return false
}
function deal(s){
  const x=plan(s),cards=pack(x.decks,range(13,1),x.jokers)
  const n={...s,stock:cards,hands:[[],[]],feet:[cards.splice(0,x.foot),cards.splice(0,x.foot)],pile:[],frozen:false,melds:[{},{}],reds:[0,0],opened:[false,false],before:null,fresh:null,phase:'draw',turn:s.lead}
  for(let i=0;i<x.deal;i++)for(const p of [0,1])draw1(n,p)
  for(const p of [0,1])n.hands[p].sort(order)
  do{
    n.pile.push(n.stock.pop())
    if(wild(n.pile.at(-1))||red3(n.pile.at(-1)))n.frozen=true
  }while(wild(n.pile.at(-1))||red3(n.pile.at(-1)))
  n.log=(n.turn?'Panda starts.':'You start.')+' The first meld needs '+first(s.scores[n.turn])+' points.'
  return n
}
export const begin=(kind,mode)=>deal({kind,mode,round:1,lead:random(2),scores:[0,0],turn:0,result:''})
export const start=mode=>begin('canasta',mode)

const positions=(hand,rank)=>hand.flatMap((c,i)=>c.rank===rank?[i]:[])
const wilds=hand=>hand.flatMap((c,i)=>wild(c)?[i]:[]).sort((a,b)=>worth(hand[a])-worth(hand[b]))
/** Melds that reach the first-meld minimum, or null. `top` is a pile card to include. */
export function opening(hand,min,top){
  const list=[]
  for(let rank=1;rank<=13;rank++){
    if(rank===2||rank===3)continue
    const at=positions(hand,rank),extra=top?.rank===rank?worth(top):0
    if(extra&&at.length<2)return null
    if(at.length+(extra?1:0)>=3)list.push({rank,at,points:sum(at.map(i=>hand[i]))+extra,wild:0})
  }
  const spare=wilds(hand)
  const points=()=>total(list,m=>m.points)
  while(points()<min&&spare.length){
    const pair=range(13,1).filter(r=>r!==2&&r!==3&&!list.some(m=>m.rank===r)&&positions(hand,r).length===2)
      .sort((a,b)=>worth({rank:b})-worth({rank:a}))[0]
    const i=spare.pop()
    if(pair)list.push({rank:pair,at:[...positions(hand,pair),i],points:2*worth({rank:pair})+worth(hand[i]),wild:1})
    else{
      const m=list.find(x=>x.wild<3)
      if(!m)return null
      m.at.push(i)
      m.points+=worth(hand[i])
      m.wild++
    }
  }
  return list.length&&points()>=min?list.map(m=>[m.rank,m.at]):null
}
/** Can this player finish the deal, given these melds? */
const mayGoOut=(s,p,melds=s.melds[p])=>Object.values(melds).filter(m=>m.length>=7).length>=plan(s).need
const keeps=(s,p,left,melds)=>s.feet[p].length>0||left>=2||mayGoOut(s,p,melds)
function pileMelds(s){
  const p=s.turn,hand=s.hands[p],top=s.pile.at(-1)
  if(!top||wild(top)||top.rank===3)return null
  const own=positions(hand,top.rank)
  if(!s.opened[p])return own.length>=2?opening(hand,first(s.scores[p]),top):null
  if(own.length>=2)return [[top.rank,own]]
  if(s.frozen)return null
  if(s.melds[p][top.rank])return [[top.rank,own]]
  const w=wilds(hand)[0]
  return own.length&&w!==undefined?[[top.rank,[...own,w]]]:null
}
function together(meld,rank,cards){
  const all=[...(meld||[]),...cards],naturals=all.filter(c=>c.rank===rank).length
  return rank!==2&&rank!==3&&rank!==0&&all.length>=3&&naturals>=2&&all.length-naturals<=3&&all.every(c=>c.rank===rank||wild(c))?all:null
}
export function allowed(s,m){
  if(s.result)return false
  if(s.phase==='between')return m==='next'
  const p=s.turn,hand=s.hands[p]
  if(s.phase==='draw'){
    if(m==='draw')return s.stock.length>0
    if(m==='end')return !s.stock.length
    if(m!=='pile')return false
    const list=pileMelds(s)
    if(!list)return false
    const used=total(list,x=>x[1].length)
    const melds=structuredClone(s.melds[p])
    for(const [rank,at] of list)melds[rank]=[...(melds[rank]||[]),...at.map(i=>hand[i])]
    melds[s.pile.at(-1).rank].push(s.pile.at(-1))
    return keeps(s,p,hand.length-used+s.pile.slice(0,-1).filter(c=>!red3(c)).length,melds)
  }
  if(m==='back')return !!s.before&&!s.opened[p]&&laid(s,p)>0
  if(!Array.isArray(m))return false
  if(m[0]==='discard'){
    if(!hand[m[1]])return false
    if(!s.opened[p]&&laid(s,p))return false
    return hand.length>1||s.feet[p].length>0||mayGoOut(s,p)
  }
  const [,rank,at]=m
  if(m[0]!=='meld'||!at?.length||new Set(at).size!==at.length||at.some(i=>!hand[i]))return false
  const all=together(s.melds[p][rank],rank,at.map(i=>hand[i]))
  return !!all&&keeps(s,p,hand.length-at.length,{...s.melds[p],[rank]:all})
}
function lay(n,p,rank,at){
  const hand=n.hands[p]
  n.melds[p][rank]=[...(n.melds[p][rank]||[]),...at.map(i=>hand[i])]
  n.hands[p]=hand.filter((_,i)=>!at.includes(i))
}
export const label=rank=>rank===1?'aces':rank>10?({11:'jacks',12:'queens',13:'kings'})[rank]:rank+'s'
export function advance(s,m){
  if(!allowed(s,m))return s
  if(m==='next')return deal({...s,round:s.round+1,lead:1-s.lead})
  if(m==='end')return finish(structuredClone(s),null,'The stock ran out.')
  const n=structuredClone(s),p=s.turn
  n.fresh=null
  if(m==='draw'){
    const held=new Set(n.hands[p].map(c=>c.id))
    const got=[draw1(n,p),draw1(n,p)].filter(Boolean).length
    n.hands[p].sort(order)
    n.log=who(p,'draw')+' '+plural(got,'card')+(n.reds[p]>s.reds[p]?(p?' and lays':' and lay')+' a red three':'')+'.'
    if(!got)return finish(n,null,'A red three was the last card.')
    if(!p)n.fresh=n.hands[p].filter(c=>!held.has(c.id)).map(c=>c.id)
    return ready(n)
  }
  if(m==='pile'){
    const list=pileMelds(s),top=n.pile.pop(),rest=n.pile
    // Lay from the highest position down so earlier positions stay correct.
    const cards=list.map(([rank,at])=>[rank,at.map(i=>n.hands[p][i])]),used=new Set(list.flatMap(x=>x[1]))
    n.hands[p]=n.hands[p].filter((_,i)=>!used.has(i))
    for(const [rank,x] of cards)n.melds[p][rank]=[...(n.melds[p][rank]||[]),...x]
    n.melds[p][top.rank].push(top)
    n.reds[p]+=rest.filter(red3).length
    n.hands[p]=[...n.hands[p],...rest.filter(c=>!red3(c))].sort(order)
    n.pile=[]
    n.frozen=false
    n.opened[p]=true
    n.log=who(p,'take')+' the pile with '+glyph(top)+' ('+plural(rest.length+1,'card')+').'
    ready(n)
    n.before=null
    return empty(n,p)
  }
  if(m==='back'){
    n.hands[p]=n.before.hand
    n.melds[p]={}
    n.log='Cards back in hand.'
    return n
  }
  if(m[0]==='meld'){
    const had=s.melds[p][m[1]]?.length||0
    lay(n,p,m[1],m[2])
    const size=n.melds[p][m[1]].length
    if(!n.opened[p]&&laid(n,p)>=first(n.scores[p]))n.opened[p]=true
    if(n.opened[p])n.before=null
    n.log=who(p,had?'add':'lay')+' '+plural(m[2].length,'card')+(had?' to the ':' as ')+label(m[1])+'.'+(size>=7&&had<7?' Canasta!':'')
    return empty(n,p)
  }
  const [c]=n.hands[p].splice(m[1],1)
  n.pile.push(c)
  if(wild(c))n.frozen=true
  n.log=who(p,'discard')+' '+glyph(c)+'.'+(wild(c)?' The pile is frozen.':'')
  if(!n.hands[p].length){
    if(!n.feet[p].length)return finish(n,p)
    pickFoot(n,p)
  }
  n.phase='draw'
  n.before=null
  n.turn=1-p
  return n
}
function ready(n){
  n.phase='meld'
  n.before=n.opened[n.turn]?null:{hand:n.hands[n.turn]}
  return n
}
function pickFoot(n,p){
  const cards=n.feet[p]
  n.feet[p]=[]
  n.reds[p]+=cards.filter(red3).length
  const count=cards.filter(red3).length
  n.hands[p]=cards.filter(c=>!red3(c))
  for(let i=0;i<count;i++)draw1(n,p)
  n.hands[p].sort(order)
  n.log+=' '+who(p,'pick')+' up the foot.'
}
function empty(n,p){
  if(n.hands[p].length)return n
  if(!n.feet[p].length)return finish(n,p)
  pickFoot(n,p)
  n.before=null
  return n
}
export function tally(s,p,out){
  const melds=Object.values(s.melds[p]),done=canastas(s,p),natural=done.filter(m=>!m.some(wild)).length
  const threes=(plan(s).fours&&s.reds[p]===4?800:s.reds[p]*100)*(s.opened[p]?1:-1)
  const x={cards:total(melds,sum),canastas:natural*500+(done.length-natural)*300,threes,out:out===p?100:0,held:0-sum(s.hands[p])-sum(s.feet[p])}
  return {...x,total:total(Object.values(x))}
}
function finish(n,out,why){
  n.sheet=[0,1].map(p=>tally(n,p,out))
  n.scores=n.scores.map((v,p)=>v+n.sheet[p].total)
  n.log=why||(out?'Panda goes out.':'You go out!')
  const [a,b]=n.scores,goal=goals[n.mode]
  if(goal&&(Math.max(a,b)<goal||a===b))n.phase='between'
  else n.result=(a===b?'A draw.':a>b?'You win!':'Panda wins.')+' '+a+' – '+b+'.'
  return n
}
export function choose(s){
  if(s.phase==='between')return 'next'
  const p=s.turn,hand=s.hands[p],foe=1-p
  if(s.phase==='draw'){
    if(allowed(s,'pile')){
      const top=s.pile.at(-1),near=(s.melds[p][top.rank]?.length||0)>=4
      if(!s.opened[p]||s.pile.length>=3||near||!s.stock.length)return 'pile'
    }
    return s.stock.length?'draw':'end'
  }
  const tryMove=m=>allowed(s,m)?m:null
  if(!s.opened[p]){
    const list=opening(hand,Math.max(0,first(s.scores[p])-laid(s,p)))
    const left=hand.length-total(list||[],x=>x[1].length)
    // Lay an opening only when every part of it can go down.
    if(list&&(left>=2||s.feet[p].length)){const m=tryMove(['meld',...list[0]]);if(m)return m}
    if(laid(s,p))return 'back'
  }else{
    const w=wilds(hand)
    for(const rank of Object.keys(s.melds[p]).map(Number)){
      const at=positions(hand,rank),m=at.length&&tryMove(['meld',rank,at])
      if(m)return m
    }
    for(let rank=1;rank<=13;rank++){
      const at=positions(hand,rank)
      if(at.length>=3){const m=tryMove(['meld',rank,at]);if(m)return m}
    }
    if(w.length){
      const ranks=Object.keys(s.melds[p]).map(Number).filter(r=>s.melds[p][r].length<7).sort((a,b)=>s.melds[p][b].length-s.melds[p][a].length)
      const late=s.stock.length<30||s.hands[foe].length<=5&&!s.feet[foe].length
      for(const rank of ranks)if(s.melds[p][rank].length>=(late?4:5)||mayGoOut(s,p)){const m=tryMove(['meld',rank,[w[0]]]);if(m)return m}
      if(mayGoOut(s,p)||hand.length<=5)for(let rank=1;rank<=13;rank++){
        const at=positions(hand,rank)
        if(at.length===2){const m=tryMove(['meld',rank,[...at,w[0]]]);if(m)return m}
      }
    }
  }
  const options=range(hand.length).filter(i=>allowed(s,['discard',i]))
  if(!options.length)return best([...range(hand.length)].flatMap(i=>Object.keys(s.melds[p]).map(r=>['meld',+r,[i]])).filter(m=>allowed(s,m)),()=>0)
  return ['discard',best(options,i=>{
    const c=hand[i],same=positions(hand,c.rank).length
    if(wild(c))return -60+(s.pile.length>8&&s.hands[foe].length<s.hands[p].length?20:0)
    if(c.rank===3)return 5+Math.min(20,s.pile.length*2)
    // Do not feed the rival's melds, and keep pairs together.
    return -(s.melds[foe][c.rank]?25:0)-(same-1)*9-worth(c)*.3+(s.pile.slice(-6).some(x=>x.rank===c.rank)?8:0)
  })]
}
export function draw(s,k){
  const goal=goals[s.mode]
  for(const p of [0,1])k.seat(p,names[p]+(goal?' · '+s.scores[p]:'')+(p?' · '+plural(s.hands[1].length,'card')+(s.feet[1].length?' + foot':''):''),{on:s.turn===p&&s.phase!=='between'&&!s.result})
  if(s.phase==='between'||s.result){
    k.box('pr-title',s.log)
    const sheet=k.box('cn-sheet')
    const row=(cells,cls='')=>{const line=k.box('cn-line '+cls,'',sheet);cells.forEach(x=>k.text(line,x))}
    row(['','You','Panda'],'head')
    for(const [key,title] of [['cards','Cards melded'],['canastas','Canastas'],['threes','Red threes'],['out','Going out'],['held','Left in hand'],['total','This deal']])row([title,...s.sheet.map(x=>x[key])],key==='total'?'head':'')
    if(goal)row(['Total',...s.scores],'head')
    if(!s.result){k.say('First to '+goal.toLocaleString('en-GB')+' wins.');k.act('Next deal','next','next')}
    return
  }
  const pick=k.picked,mine=!s.turn,meldTime=mine&&s.phase==='meld',hand=s.hands[0]
  function melds(p){
    const row=k.box('cn-melds')
    k.text(row,p?'Panda':'You','cn-who')
    if(s.reds[p])k.text(row,'3♦ ×'+s.reds[p],'cn-meld red')
    for(const [rank,cards] of Object.entries(s.melds[p])){
      const jokers=cards.filter(wild).length,done=cards.length>=7
      const node=k.text(row,rankLabel(+rank)+' ×'+cards.length,'cn-meld'+(done?jokers?' mixed':' natural':''))
      if(jokers)k.text(node,'★'.repeat(jokers),'cn-wild')
      node.setAttribute('aria-label',plural(cards.length,'card')+' of '+label(+rank)+', '+jokers+' wild'+(done?', canasta':''))
    }
    if(!s.reds[p]&&!Object.keys(s.melds[p]).length)k.text(row,'No melds yet','k-small')
  }
  melds(1)
  const centre=k.box('k-centre')
  k.back(centre,s.stock.length)
  if(s.pile.length)k.face(centre,s.pile.at(-1))
  else k.back(centre,'–','empty')
  const note=k.box('k-note','',centre)
  k.text(note,plural(s.pile.length,'card')+' in pile')
  if(s.frozen)k.text(note,'Frozen','k-owed')
  k.log(s.log)
  melds(0)
  const row=k.box('shed-hand tight')
  hand.forEach((c,i)=>k.face(row,c,{id:'hand-'+i,tap:meldTime?()=>k.toggle(i):undefined,on:meldTime?pick.includes(i):undefined,cls:(pick.includes(i)?'chosen':'')+(s.fresh?.includes(c.id)?' fresh':'')}))
  if(s.feet[0].length)k.box('sc-info','Your foot · '+s.feet[0].length+' cards waiting')
  if(!mine)return
  if(s.phase==='draw'){
    k.say(allowed(s,'pile')?'Draw two cards or take the whole pile.':s.stock.length?'Draw two cards.':'The stock is empty.')
    if(allowed(s,'pile'))k.act('Take pile','pile','pile','')
    k.act(s.stock.length?'Draw two':'End deal',s.stock.length?'draw':'end',s.stock.length?'draw':'end')
    return
  }
  const min=first(s.scores[0]),down=laid(s,0),short=!s.opened[0]&&down>0
  const naturals=[...new Set(pick.filter(i=>!wild(hand[i])).map(i=>hand[i].rank))]
  const all=[...pick].sort((a,b)=>a-b)
  if(naturals.length===1){
    const rank=naturals[0],group=positions(hand,rank)
    if(allowed(s,['meld',rank,all]))k.act((s.melds[0][rank]?'Add ':'Meld ')+plural(all.length,'card'),['meld',rank,all],'meld-'+rank)
    if(all.length===1&&group.length>1&&allowed(s,['meld',rank,group]))k.act('Meld all '+label(rank),['meld',rank,group],'all-'+rank)
  }else if(!naturals.length&&pick.length)for(const rank of Object.keys(s.melds[0]).map(Number))if(allowed(s,['meld',rank,all]))k.act('Add to '+label(rank),['meld',rank,all],'meld-'+rank)
  if(short)k.act('Take back','back','back','')
  k.act('Discard',pick.length===1&&allowed(s,['discard',pick[0]])?['discard',pick[0]]:null,'discard','')
  const only=pick.length===1
  k.say(short?'First meld: '+down+' of '+min+' points. Add more or take it back.':
    only&&!allowed(s,['discard',pick[0]])?'You need '+plan(s).need+' canastas before you play your last card.':
    pick.length>1&&naturals.length>1?'A meld uses one rank, plus wild cards.':
    pick.length>1&&!moves0(k)?'That meld is not allowed. Use two natural cards or more, and at most three wild.':
    !s.opened[0]?'Meld at least '+min+' points to open, or choose a discard.':'Meld what you like, then discard one card.')
}
const moves0=k=>[...k.moves.querySelectorAll('button')].some(b=>/^(meld|all)-/.test(b.id))
export const clicks=(s,m)=>m[0]==='meld'?[...m[2].map(i=>'hand-'+i),'meld-'+m[1]]:m[0]==='discard'?['hand-'+m[1],'discard']:[m]
