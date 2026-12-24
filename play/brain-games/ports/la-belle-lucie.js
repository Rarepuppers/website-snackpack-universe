import {bare,columns,shuffle} from './columns.js'
import {pack,range} from './kit.js'
export const theme='felt'
const fans=cards=>range(Math.ceil(cards.length/3)).map(i=>cards.slice(i*3,i*3+3))
export const {start,legal,advance,choose,draw,auto,clicks}=columns({
  setup:mode=>({...bare(fans(pack())),redeals:mode==='kind'?3:2}),
  fits:(c,t)=>c.suit===t.suit&&c.rank===t.rank-1,fan:true,
  redeal(b){b.columns=fans(shuffle(b.columns.flat()))},
})
