import {glyph,high,pack,range,who} from './kit.js'
import {deck,make} from './trick-base.js'
export const theme='felt'
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  players:2,cards:()=>deck(range(13,1)),
  deal(n){
    const c=pack()
    n.hands=[c.splice(0,13),c.splice(0,13)]
    n.up=c.pop()
    n.stock=c
    n.trump=n.up.suit
    n.counted=[0,0]
    n.turn=1-n.dealer
    n.log='Win this trick to take the '+glyph(n.up)+'.'
  },
  // In the first half only a good face-up card is worth winning.
  want:(s,p)=>!s.up||s.up.suit===s.trump||high(s.up)>=10?1:-1,
  collect(n,cards,w,was){
    if(!was.up){n.counted[w]++;n.log=who(w,'win')+' a trick that counts.';return}
    n.hands[w].push(n.up)
    n.hands[1-w].push(n.stock.pop())
    n.up=n.stock.pop()||null
    n.log=who(w,'take')+' the '+glyph(was.up)+'.'+(n.up?'':' The stock is gone. Every trick counts now.')
  },
  end(n){const [a,b]=n.counted;n.scores=n.counted;n.result=(a>b?'You win! ':'Panda wins. ')+a+' – '+b+'.'},
  note:s=>s.hands[1].length+' cards',stat:s=>s.up?'Stock '+(s.stock.length+1):'Final 13 tricks',
  info:s=>s.up?'First half · build your hand':'Tricks · You '+s.counted[0]+' · Panda '+s.counted[1],
})
