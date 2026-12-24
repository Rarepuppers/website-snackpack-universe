// One mahjong table for the Hong Kong, Sichuan and Riichi pages.
// A rule set supplies its tiles, scoring and payments.
import {best,names,range,shuffle} from './kit.js'
import {shanten,suit,tally,waits} from './mahjong-hands.js'
export const winds=['East','South','West','North']
const kanji='東南西北中發　'
export const title=t=>t<27?(t%9+1)+' '+['dots','bamboo','characters'][suit(t)]:t<31?winds[t-27]:['Red dragon','Green dragon','White dragon'][t-31]
export const short=t=>t<27?(t%9+1)+['●','❙','萬'][suit(t)]:t<31?'ESWN'[t-27]:['Red','Green','White'][t-31]
export function make(g){
  const extra=g.extra||{}
  const sort=h=>h.sort((a,b)=>a-b)
  const hands=s=>g.hands(s.mode)
  function start(mode,old){
    const wall=shuffle(range(g.kinds).flatMap(t=>[t,t,t,t])),dead=g.dead?wall.splice(0,14):[],round=old?old.round+1:0
    const s={mode,round,dealer:round%4,wall,dead,kongs:0,hands:range(4).map(()=>sort(wall.splice(0,13))),melds:[[],[],[],[]],thrown:[[],[],[],[]],
      scores:old?.scores||Array(4).fill(g.bank||0),out:[],gains:[0,0,0,0],turn:round%4,phase:'throw',drawn:null,tile:null,from:null,missed:[0,0,0,0],first:0,log:'',result:'',...g.setup?.(mode)}
    // Unclaimed riichi stakes wait for the next winner.
    if(old?.pot)s.pot=old.pot
    s.log=(s.dealer?names[s.dealer]+' deals':'You deal')+' and '+(s.dealer?'starts.':'start.')
    if(g.before?.(s))return s
    take(s)
    return s
  }
  const seat=(s,p)=>(p-s.dealer+4)%4
  const live=s=>range(4).filter(p=>!s.out.includes(p))
  const after=(s,p)=>{for(let i=1;i<5;i++)if(!s.out.includes((p+i)%4))return (p+i)%4}
  function take(n,spare){
    const p=n.turn
    if(!n.wall.length)return finish(n)
    const t=spare&&n.dead.length?n.dead.pop():n.wall.pop()
    // The dead wall stays at fourteen tiles.
    if(spare&&n.dead.length)n.dead.splice(10,0,n.wall.shift())
    n.hands[p].push(t)
    n.drawn=t
    n.spare=!!spare
    if(!n.ready?.[p])n.missed[p]=0
    n.phase='throw'
    n.tile=null
    n.from=null
  }
  const score=(s,p,t,own)=>g.score(s,{p,tiles:own?s.hands[p]:[...s.hands[p],t],melds:s.melds[p],last:t,own,seat:seat(s,p)})
  const wins=(s,p,t,own)=>{
    const c=tally(own?s.hands[p]:[...s.hands[p],t])
    if(g.banned?.(s,p,c)||shanten(c,s.melds[p].length,extra)>=0)return null
    if(!own&&g.furiten?.(s,p))return null
    return score(s,p,t,own)
  }
  /** What seat p may do with a discard. */
  function claims(s,p){
    if(p===s.from||s.out.includes(p))return []
    const t=s.tile,h=s.hands[p],c=tally(h),out=[]
    if(wins(s,p,t))out.push('win')
    if(s.ready?.[p]||!s.wall.length||g.blocked?.(s,p,t))return out
    if(c[t]>2)out.push('kong')
    if(c[t]>1)out.push('pung')
    if(g.chow&&p===after(s,s.from)&&t<27)for(const d of [-2,-1,0]){
      const a=t+d,need=[a,a+1,a+2].filter(x=>x!==t)
      if(a>=0&&suit(a)===suit(t)&&suit(a+2)===suit(t)&&need.every(x=>c[x]))out.push('chow-'+a)
    }
    return out
  }
  /** What the player holding fourteen tiles may do. */
  function turns(s){
    const p=s.turn,h=s.hands[p],c=tally(h),out=[]
    if(s.drawn!==null&&wins(s,p,s.drawn,true))out.push('win')
    if(s.ready?.[p])return [...out,h.lastIndexOf(s.drawn)]
    if(s.wall.length&&s.kongs<4&&s.drawn!==null)for(let t=0;t<34;t++)if(!g.blocked?.(s,p,t)&&(c[t]===4||c[t]&&s.melds[p].some(m=>m.type==='pung'&&m.tiles[0]===t)))out.push('kong-'+t)
    const must=g.must?.(s,p),tiles=h.flatMap((t,i)=>must&&!must(t)?[]:[i])
    if(g.riichi&&!s.melds[p].some(m=>m.type!=='hidden')&&s.wall.length>3&&s.scores[p]>=1000)for(const i of new Set(tiles.map(i=>h.indexOf(h[i])))){
      c[h[i]]--
      if(shanten(c,s.melds[p].length,extra)===0)out.push('riichi-'+h[i])
      c[h[i]]++
    }
    return [...out,...tiles]
  }
  const mine=s=>s.phase==='claim'?claims(s,0):[]
  function legal(s){
    if(s.result)return []
    if(s.phase==='between')return ['next']
    if(g.phases?.[s.phase])return g.phases[s.phase].moves(s)
    if(s.phase==='claim'){const o=mine(s);return o.length?[...o,'pass']:['auto']}
    return turns(s)
  }
  const auto=s=>g.phases?.[s.phase]||s.phase==='between'?false:s.phase==='claim'?!mine(s).length:s.turn>0||!!s.ready?.[0]&&!turns(s).includes('win')
  const pace=s=>s.phase==='claim'?650:s.out.includes(0)?300:750
  // ---- the computer
  const left=s=>{
    const c=Array(34).fill(4),p=s.turn
    for(const t of [...s.hands[p],...s.thrown.flat(),...s.melds.flat().flatMap(m=>m.tiles)])c[t]--
    return c
  }
  function toss(s,p,h=s.hands[p],melds=s.melds[p].length){
    const c=tally(h),seen=left(s),must=g.must?.(s,p,h),kinds=[...new Set(h)].filter(t=>!must||must(t))
    const rate=t=>{
      c[t]--
      const now=shanten(c,melds,extra)
      let open=0
      if(now<3)for(let x=0;x<34;x++)if(seen[x]>0&&(c[x]||x<27&&[-2,-1,1,2].some(d=>suit(x+d)===suit(x)&&c[x+d]))&&!g.banned?.(s,p,tally([x]))){
        c[x]++
        if(shanten(c,melds,extra)<now)open+=seen[x]
        c[x]--
      }
      c[t]++
      const value=t>26?(c[t]>1?3:0):4-Math.abs(4-t%9)*.5
      // Stay clear of tiles that a ready rival has not shown.
      const risk=s.ready?range(4).filter(q=>q!==p&&s.ready[q]&&!s.thrown[q].includes(t)).length*(now>1?30:4):0
      return -now*100+open-value*.6-risk+(g.lean?.(s,p,t)||0)
    }
    return best(kinds,rate)
  }
  function answer(s,p){
    const o=claims(s,p)
    if(o.includes('win'))return 'win'
    if(!o.length||g.shy?.(s,p,s.tile))return 'pass'
    const melds=s.melds[p].length,c=tally(s.hands[p]),now=shanten(c,melds,extra)
    let pick='pass',low=now
    for(const m of o){
      const use=m==='kong'?[s.tile,s.tile,s.tile]:m==='pung'?[s.tile,s.tile]:[0,1,2].map(d=>+m.slice(5)+d).filter(t=>t!==s.tile)
      use.forEach(t=>c[t]--)
      const then=shanten(c,melds+1,extra)
      use.forEach(t=>c[t]++)
      if(then<low||m==='pung'&&s.tile>30&&then<=now&&pick==='pass'){low=then;pick=m}
    }
    return pick
  }
  function choose(s){
    const o=legal(s)
    if(g.phases?.[s.phase])return g.phases[s.phase].choose(s)
    if(s.phase==='claim')return o[0]==='auto'?'auto':answer(s,0)
    if(o.length===1)return o[0]
    if(o.includes('win'))return 'win'
    const p=s.turn,c=tally(s.hands[p]),kong=o.find(m=>{
      if(!String(m).startsWith('kong-'))return false
      const t=+m.slice(5),n=c[t],melds=s.melds[p].length,before=shanten(c,melds,extra)
      c[t]=0
      const then=shanten(c,melds+(n===4?1:0),extra)
      c[t]=n
      return then<=before
    })
    if(kong&&!s.ready?.some(Boolean))return kong
    const t=toss(s,p)
    return o.includes('riichi-'+t)?'riichi-'+t:s.hands[p].indexOf(t)
  }
  // ---- play
  const say=(p,verb)=>p?names[p]+' '+verb+(verb.endsWith('s')?'es':'s'):'You '+verb
  function settle(n,list,from){
    for(const [p,r] of list){
      const pay=g.pay(n,p,r,from)
      pay.forEach((v,q)=>{n.scores[q]+=v;n.gains[q]+=v})
      n.out.push(p)
      n.wins=[...(n.wins||[]),{p,from,names:r.names,text:r.text,tile:n.tile??n.drawn}]
      n.log=say(p,'win')+(from===null?' with a self-drawn '+title(n.drawn):' on '+(from?names[from]+'’s ':'your ')+title(n.tile))+'. '+r.names.join(', ')+'. '+r.text+'.'
    }
    if(!g.many||live(n).length<2)return finish(n,true)
    const last=list.at(-1)[0]
    n.turn=after(n,last)
    return take(n)
  }
  function finish(n,won){
    if(!won&&!n.wins)n.log='The wall is empty. '+(g.empty?.(n)||'Nobody wins this hand.')
    n.tile=null
    n.drawn=null
    if(n.round>=hands(n)-1){
      const top=Math.max(...n.scores)+(n.pot||0),first=n.scores.flatMap((v,p)=>v+(n.pot||0)===top?[p]:[])
      // Stakes nobody claimed go to the leader.
      if(n.pot){first.forEach(p=>{n.scores[p]+=n.pot/first.length});n.pot=0}
      n.result=first.length>1?(first.length>3?'A draw':first.map(p=>p?names[p]:'You').join(' and ')+' share first')+' on '+n.scores[first[0]]+(n.scores[first[0]]===1?' point.':' points.'):(first[0]?names[first[0]]+(hands(n)>1?' finishes first with ':' wins with '):'You win with ')+top+' points'+(first[0]?'.':'!')
    }else n.phase='between'
    n.turn=0
  }
  function drop(n,p,i,ready){
    const [t]=n.hands[p].splice(i,1)
    sort(n.hands[p])
    if(ready){n.ready[p]=n.first+1;n.fresh[p]=true;n.scores[p]-=1000;n.pot+=1000}
    else if(n.fresh)n.fresh[p]=false
    n.thrown[p].push(t)
    n.first++
    n.tile=t
    n.from=p
    n.drawn=null
    n.phase='claim'
    n.log=(ready?say(p,'call')+' riichi and '+(p?'drops ':'drop '):say(p,'drop')+' ')+title(t)+'.'
  }
  function advance(s,m){
    if(!legal(s).includes(m))return s
    if(m==='next')return start(s.mode,s)
    const n=structuredClone(s),p=s.turn
    if(g.phases?.[s.phase]){g.phases[s.phase].apply(n,m);take(n);return n}
    if(s.phase==='claim'){
      const order=range(3,1).map(i=>(s.from+i)%4),want=Object.fromEntries(order.map(q=>[q,q?answer(s,q):m==='auto'?'pass':m]))
      const winners=order.filter(q=>want[q]==='win')
      if(winners.length){settle(n,(g.many?winners:winners.slice(0,1)).map(q=>[q,wins(s,q,s.tile)]),s.from);return n}
      // Passing a winning tile matters in Riichi.
      for(const q of order)if(claims(s,q).includes('win'))n.missed[q]=1
      const q=order.find(x=>['pung','kong'].includes(want[x]))??order.find(x=>want[x].startsWith('chow'))
      if(q===undefined){n.turn=after(s,s.from);take(n);return n}
      const type=want[q],t=s.tile,use=type==='kong'?[t,t,t]:type==='pung'?[t,t]:[0,1,2].map(d=>+type.slice(5)+d).filter(x=>x!==t)
      for(const x of use)n.hands[q].splice(n.hands[q].indexOf(x),1)
      n.melds[q].push({type:type.split('-')[0],tiles:sort([...use,t]),from:s.from})
      n.thrown[s.from].pop()
      if(n.fresh)n.fresh.fill(false)
      n.turn=q
      n.tile=null
      n.from=null
      n.drawn=null
      n.phase='throw'
      n.log=say(q,'call')+' '+type.split('-')[0]+' with '+title(t)+'.'
      if(type==='kong'){n.kongs++;take(n,true)}
      return n
    }
    if(m==='win'){settle(n,[[p,wins(s,p,s.drawn,true)]],null);return n}
    if(typeof m==='string'&&m.startsWith('kong')){
      const t=+m.slice(5),old=n.melds[p].find(x=>x.type==='pung'&&x.tiles[0]===t)
      n.hands[p]=sort(n.hands[p].filter(x=>x!==t))
      if(old){old.type='kong';old.tiles.push(t)}else n.melds[p].push({type:'hidden',tiles:[t,t,t,t]})
      n.kongs++
      if(n.fresh)n.fresh.fill(false)
      n.log=say(p,'make')+' a kong of '+title(t)+'.'
      take(n,true)
      return n
    }
    const riichi=typeof m==='string'
    drop(n,p,riichi?n.hands[p].lastIndexOf(+m.slice(7)):m,riichi)
    return n
  }
  // ---- drawing
  function tile(k,parent,t,o={}){
    const node=k.cell(parent,'',{...o,cls:'mj m'+suit(t)+(t>30?' d'+(t-31):'')+' '+(o.cls||''),label:o.label||title(t)})
    if(t<27){k.text(node,t%9+1,'mj-n');k.text(node,['●','❙❙','萬'][suit(t)],'mj-s')}
    else{k.text(node,kanji[t-27],'mj-n');k.text(node,t<31?'ESWN'[t-27]:['Red','Grn','Wht'][t-31],'mj-s')}
    return node
  }
  function draw(s,k){
    const over=s.phase==='between'||s.result,active=s.phase==='claim'?s.from:s.turn
    for(const p of [1,2,3])k.seat(p,names[p]+' '+winds[seat(s,p)][0]+' · '+s.scores[p]+(s.ready?.[p]?' · Riichi':''),{on:active===p&&!over,idle:s.out.includes(p)&&!over})
    k.stat('You '+winds[seat(s,0)][0]+' · '+s.scores[0])
    k.stat('Wall · '+s.wall.length)
    if(hands(s)>1)k.stat('Hand '+(s.round+1)+'/'+hands(s))
    g.stats?.(s,k)
    if(over){
      k.standings(s.result?'Final score':'Hand over',range(4).sort((a,b)=>s.scores[b]-s.scores[a]).map(p=>[p,names[p],(s.gains[p]>0?'+':'')+s.gains[p],s.scores[p]]))
      for(const w of s.wins||[]){
        k.box('sc-info',names[w.p]+' · '+w.names.join(', ')+' · '+w.text)
        const row=k.box('mj-row')
        for(const x of s.melds[w.p])for(const t of x.tiles)tile(k,row,t)
        const shown=[...s.hands[w.p]]
        if(w.from===null)shown.splice(shown.lastIndexOf(w.tile),1)
        for(const t of shown)tile(k,row,t)
        tile(k,row,w.tile,{cls:'last'})
      }
      k.log(s.log)
      if(!s.result){k.say('Ready for the next hand?');k.act('Next hand','next','next')}
      return
    }
    const river=k.box('mj-river')
    for(const p of [1,2,3,0]){
      const spot=k.box('mj-spot','',river)
      k.text(spot,names[p],'mj-who')
      const row=k.box('mj-row small','',spot)
      s.thrown[p].slice(-12).forEach((t,i,a)=>tile(k,row,t,{cls:s.phase==='claim'&&s.from===p&&i===a.length-1?'last':''}))
      if(s.melds[p].length){
        const set=k.box('mj-row small melds','',spot)
        for(const m of s.melds[p]){const x=k.box('mj-set','',set);m.tiles.forEach((t,i)=>m.type==='hidden'&&p&&(i===0||i===3)?k.text(x,'','mj back'):tile(k,x,t))}
      }
    }
    k.log(s.log)
    const own=!s.turn&&s.phase==='throw',o=own||mine(s).length||g.phases?.[s.phase]?legal(s):[],h=s.hands[0],hold=own&&s.drawn!==null?h.lastIndexOf(s.drawn):-1
    const row=k.box('mj-row hand')
    h.forEach((t,i)=>{
      const can=own&&o.includes(i)&&!s.ready?.[0],on=k.picked[0]===i
      tile(k,row,t,{id:'tile-'+i,...(can?on?{move:i}:{tap:()=>k.pick([i])}:{}),cls:(on?'chosen ':'')+(can?'playable':own?'dim':'')+(i===hold?' drawn':'')})
    })
    if(s.out.includes(0)){k.say('You are out. The others play on.');return}
    const c=tally(h),n=s.melds[0].length
    if(h.length%3===1){const w=waits(c,n,extra).filter(t=>!g.banned?.(s,0,tally([t])));k.box('sc-info',w.length?'Ready! Waiting for '+w.map(short).join(' '):'')}
    if(g.phases?.[s.phase])return g.phases[s.phase].draw(s,k)
    if(s.phase==='claim'){
      if(!o.length)return
      k.say((s.from?names[s.from]:'You')+' dropped '+title(s.tile)+'. Do you want it?')
      for(const m of o)k.act(m==='win'?'Win!':m==='pass'?'Pass':m.startsWith('chow')?'Chow '+[0,1,2].map(d=>+m.slice(5)%9+d+1).join(''):m[0].toUpperCase()+m.slice(1),m,m,m==='pass'?'':'primary')
      return
    }
    if(!own)return
    const picked=k.picked[0]!==undefined?h[k.picked[0]]:null
    k.say(s.ready?.[0]&&!o.includes('win')?'You called riichi. Drawing on.':picked!==null?'Tap '+title(picked)+' again to drop it.':g.ask?.(s)||'Tap a tile twice to drop it.')
    if(o.includes('win'))k.act('Win!','win','win')
    if(s.ready?.[0]&&o.includes('win'))k.act('Keep playing',o.at(-1),'tile-skip','')
    for(const m of o)if(typeof m==='string'&&m.startsWith('kong'))k.act('Kong '+short(+m.slice(5)),m,m,'')
    const calls=o.filter(m=>typeof m==='string'&&m.startsWith('riichi'))
    for(const m of calls)if(picked===null?calls.length<4:+m.slice(7)===picked)k.act('Riichi · drop '+short(+m.slice(7)),m,m)
  }
  return {start,legal,advance,choose,draw,auto,pace,claims,wins,clicks:(s,m)=>typeof m==='number'?['tile-'+m,'tile-'+m]:[m]}
}
