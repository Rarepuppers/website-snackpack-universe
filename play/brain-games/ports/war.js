import {glyph,high,names,pack,plural,shuffle} from './kit.js'
export const theme='felt'
const last={quick:26,full:300}
export function start(mode){
  const c=pack()
  return {mode,turn:0,hands:[c.slice(0,26),c.slice(26)],pot:[],up:[null,null],round:0,phase:'',log:'Turn over a card each. The higher one wins both.',result:''}
}
export const legal=s=>s.result?[]:[s.phase==='show'?'take':'flip']
export const auto=s=>s.phase==='show'
export const pace=()=>1000
export const choose=s=>legal(s)[0]
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const n=structuredClone(s)
  if(m==='flip'){
    // After a tie each player adds up to three hidden cards first.
    if(s.phase==='war')for(const h of n.hands)for(let i=0;i<3&&h.length>1;i++)n.pot.push(h.pop())
    n.up=n.hands.map(h=>h.pop())
    n.pot.push(...n.up)
    const [a,b]=n.up.map(high)
    if(a===b&&n.hands[0].length&&n.hands[1].length){n.phase='war';n.log='Both show '+glyph(n.up[0]).slice(0,-1)+'. This means war! Three hidden cards each, then turn again.';return n}
    n.took=a===b?n.hands[0].length?0:1:a>b?0:1
    n.phase='show'
    n.log=(n.took?names[1]+' wins ':'You win ')+plural(n.pot.length,'card')+'.'
    return n
  }
  n.hands[n.took]=[...shuffle(n.pot),...n.hands[n.took]]
  n.pot=[]
  n.up=[null,null]
  n.phase=''
  n.round++
  const [a,b]=n.hands.map(h=>h.length)
  if(!a||!b||n.round>=last[s.mode])n.result=a===b?'A draw at 26 cards each.':(a>b?'You win! ':'Panda wins. ')+a+' cards to '+b+'.'
  return n
}
export function draw(s,k){
  k.seat(1,'Panda · '+s.hands[1].length)
  k.stat('You · '+s.hands[0].length)
  k.stat('Battle '+Math.min(last[s.mode],s.round+1)+(s.mode==='quick'?'/26':''))
  const area=k.box('wr-area')
  for(const p of [1,0]){
    const row=k.box('k-centre','',area)
    k.back(row,s.hands[p].length)
    if(s.up[p])k.face(row,s.up[p],{cls:s.phase==='show'&&s.took===p?'chosen':''})
    else k.text(row,'','pt-slot')
  }
  if(s.pot.length>2)k.box('sc-info',s.pot.length+' cards at stake')
  k.log(s.log)
  if(s.result||s.phase==='show')return s.result||k.say(s.log)
  k.say(s.phase==='war'?'War! Turn the deciding card.':'Turn over your next card.')
  k.act(s.phase==='war'?'Settle the war':'Turn card','flip','flip')
}
