// One table for the trick games. A game supplies its deal, card order, bidding and scoring.
// Hooks may change the copy of the state they are given; the caller never sees a mutation.
import {best,glyph,high,names,total,who} from './kit.js'
import {table,trumpText} from './tricks.js'
export const deck=ranks=>[...'CDSH'].flatMap(suit=>ranks.map(rank=>({rank,suit,id:suit+rank+'.0'})))
export function make(g){
  const players=g.players||4
  const suitOf=(c,s)=>g.suitOf?g.suitOf(c,s):c.suit
  const rank=(c,s)=>g.rank?g.rank(c,s):high(c)
  /** How strong a card is in this trick. Off-suit cards cannot win. */
  const power=(c,led,s)=>{
    const suit=suitOf(c,s)
    return suit===s.trump?200+rank(c,s):suit===led?rank(c,s):-1
  }
  const ledSuit=s=>s.trick.length?suitOf(s.trick[0].c,s):null
  const winner=s=>s.trick.reduce((w,x)=>power(x.c,ledSuit(s),s)>power(w.c,ledSuit(s),s)?x:w)
  const team=p=>g.team?g.team(p):p
  const human=(s,p=s.turn)=>g.human?g.human(s,p):p===0
  function playable(s){
    const hand=s.hands[s.turn],all=hand.map((_,i)=>i)
    if(g.playable)return g.playable(s,all)
    const own=all.filter(i=>suitOf(hand[i],s)===ledSuit(s))
    return s.trick.length&&own.length?own:all
  }
  const legal=s=>s.result?[]:s.phase==='between'?['next']:s.phase==='took'?['collect']:s.phase==='play'?playable(s):g.moves(s)
  const sort=(hand,s)=>hand.sort((a,b)=>{
    const x=suitOf(a,s),y=suitOf(b,s)
    return x===y?rank(b,s)-rank(a,s):x===s.trump?-1:y===s.trump?1:'TSHCD'.indexOf(x)-'TSHCD'.indexOf(y)
  })
  function fresh(s){
    const n={...s,trick:[],took:null,seen:[],phase:'play',tricks:Array(players).fill(0),won:Array(players).fill(0)}
    g.deal(n)
    n.hands.forEach(h=>sort(h,n))
    return n
  }
  const start=mode=>fresh({mode,round:0,dealer:Math.floor(Math.random()*players),scores:Array(g.team?2:players).fill(0),trump:null,result:''})
  function advance(s,m){
    if(!legal(s).some(x=>String(x)===String(m)))return s
    if(m==='next')return fresh({...s,round:s.round+1,dealer:(s.dealer+1)%players})
    const n=structuredClone(s),p=s.turn
    if(m==='collect'){
      const w=s.took,cards=s.trick.map(x=>x.c)
      n.tricks[w]++
      n.won[w]+=total(cards,c=>g.value?.(c,s)||0)
      n.trick=[]
      n.phase='play'
      n.turn=w
      g.collect?.(n,cards,w,s)
      n.hands.forEach(h=>sort(h,n))
      if(n.hands.every(h=>!h.length)||g.done?.(n))g.end(n)
      return n
    }
    if(s.phase!=='play'){
      g.move(n,m,p)
      n.hands.forEach(h=>sort(h,n))
      return n
    }
    const [c]=n.hands[p].splice(m,1)
    g.lead?.(n,c,p)
    n.trick.push({p,c})
    n.seen.push(c.id)
    n.log=who(p,'play')+' '+glyph(c)+'.'
    n.turn=(p+1)%players
    if(n.trick.length===players){
      n.phase='took'
      n.took=winner(n).p
      n.turn=n.took
      n.log=who(n.took,'take')+' the trick.'
    }
    return n
  }
  function choose(s){
    const options=legal(s)
    if(s.phase!=='play')return options.length===1||s.phase==='took'?options[0]:g.think(s,options)
    if(options.length===1)return options[0]
    const p=s.turn,hand=s.hands[p],led=ledSuit(s),want=g.want?.(s,p)??1
    const strong=i=>power(hand[i],led||suitOf(hand[i],s),s),worth=i=>g.value?.(hand[i],s)||0
    const boss=c=>g.cards(s).every(x=>suitOf(x,s)!==suitOf(c,s)||rank(x,s)<=rank(c,s)||s.seen.includes(x.id)||hand.some(h=>h.id===x.id))
    const length=i=>hand.filter(c=>suitOf(c,s)===suitOf(hand[i],s)).length
    if(!led){
      if(want<0)return best(options,i=>-strong(i)-worth(i)*3)
      const trumps=hand.filter(c=>suitOf(c,s)===s.trump).length
      return best(options,i=>boss(hand[i])?100+length(i)+(suitOf(hand[i],s)===s.trump&&trumps<4?-20:0):-strong(i)*.6-worth(i)*3+length(i)*2)
    }
    const top=winner(s),wins=options.filter(i=>strong(i)>power(top.c,led,s)),loses=options.filter(i=>!wins.includes(i))
    const last=s.trick.length===players-1,pot=total(s.trick,x=>g.value?.(x.c,s)||0)
    if(want<0){
      if(loses.length)return best(loses,i=>worth(i)*50+rank(hand[i],s))
      return best(wins,i=>last?strong(i)-worth(i)*50:-strong(i)-worth(i)*50)
    }
    const friend=team(top.p)===team(p)||g.friends?.(s,p,top.p)
    if(friend&&(last||boss(top.c)||!wins.some(i=>boss(hand[i]))))return best(loses.length?loses:options,i=>(last||boss(top.c)?worth(i)*9:-worth(i)*9)-strong(i)*.2)
    if(!wins.length)return best(options,i=>-worth(i)*9-strong(i)*.2-rank(hand[i],s)*.1)
    if(last)return best(wins,i=>worth(i)*4-strong(i)*.3)
    if(g.value&&!pot&&loses.length&&!wins.some(i=>boss(hand[i])))return best(loses,i=>-worth(i)*9-rank(hand[i],s)*.2)
    return best(wins,i=>boss(hand[i])?50-(strong(i)>=200?30:0):strong(i)>=200?-strong(i)*.1:strong(i)*.5-worth(i)*2)
  }
  function draw(s,k){
    const over=s.phase==='between'||s.result
    for(let p=1;p<players;p++)k.seat(p,names[p]+(g.note?.(s,p)?' · '+g.note(s,p):''),{on:s.turn===p&&!over&&s.phase!=='took'})
    if(g.stat)k.stat(g.stat(s))
    if(over){
      k.standings(s.result?'Final score':'Hand over',(g.rows?g.rows(s):s.scores.map((v,i)=>[i,g.team?i?names[1]+(players>3?' and '+names[3]:''):'You and '+names[2]:names[i],g.detail?.(s,i)||'',v+' pts'])))
      k.log(s.log)
      if(!s.result){k.say(g.goal?.(s)||'Ready for the next hand?');k.act('Next hand','next','next')}
      return
    }
    if(s.phase==='play'||s.phase==='took'){
      table(s,k,g.middle?g.middle(s):trumpText(s.trump),players)
      if(s.up)k.face(k.box('k-centre'),s.up)
    }else{
      const row=k.box('k-centre')
      g.centre?.(s,k,row)
    }
    k.log(s.log)
    const mine=human(s),at=g.active?.(s)??0,options=mine&&s.phase==='play'?legal(s):[]
    if(g.show?.(s)!=null){
      const p=g.show(s),row=k.box('shed-hand tight')
      k.box('sc-info',names[p]+'’s cards')
      s.hands[p].forEach((c,i)=>k.face(row,c,{id:'hand-'+p+'-'+i,move:at===p&&options.includes(i)?i:undefined}))
    }
    const row=k.box('shed-hand'),pick=g.picks?.(s)
    s.hands[0].forEach((c,i)=>k.face(row,c,pick&&mine?{id:'hand-'+i,tap:()=>k.toggle(i,pick),on:k.picked.includes(i),cls:k.picked.includes(i)?'chosen':''}:{id:'hand-'+i,move:at===0&&options.includes(i)?i:undefined}))
    if(g.info)k.box('sc-info',g.info(s))
    if(s.phase==='took')return k.say(s.log)
    if(!mine)return
    if(s.phase==='play')return k.say(!s.trick.length?'Your lead.':s.hands[s.turn].some(c=>suitOf(c,s)===ledSuit(s))?'Follow suit if you must. Playable cards glow.':'You have none of that suit. Playable cards glow.')
    k.say(g.ask(s))
    if(pick){
      const list=[...k.picked].sort((a,b)=>a-b)
      return k.act(g.pickLabel,list.length===pick?['put',...list]:null,'put')
    }
    for(const m of legal(s))k.act(g.label(m,s),m,String(m),m==='pass'?'':g.wide?'':'k-num')
  }
  return {start,legal,advance,choose,draw,auto:s=>s.phase==='took'||s.phase!=='between'&&!s.result&&!human(s),pace:s=>s.phase==='took'?1100:520,clicks:(s,m)=>m?.[0]==='put'?[...m.slice(1).map(i=>'hand-'+i),'put']:[String(m)]}
}
/** Shared end of a hand: finish, or wait for the next one. */
export function settle(n,done,text){
  if(done)n.result=text
  else n.phase='between'
}
export const winText=(n,labels)=>{
  const top=Math.max(...n.scores),first=n.scores.flatMap((v,i)=>v===top?[i]:[]),rest=[...n.scores].sort((a,b)=>b-a)
  if(first.length===n.scores.length)return 'A draw at '+top+'.'
  if(first.length>1)return new Intl.ListFormat('en-GB').format(first.map(i=>labels[i]))+' share the win on '+top+'.'
  return (first[0]?labels[first[0]]+' win'+(labels[first[0]].includes(' and ')?'':'s')+'. ':labels[0]==='You'?'You win! ':labels[0]+' win! ')+top+' – '+rest[1]+'.'
}
export const sides=['You and Beakon','Panda and Honey']
