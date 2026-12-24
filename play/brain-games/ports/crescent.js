import {aces,columns} from './columns.js'
import {pack,range} from './kit.js'
export const theme='felt'
export const {start,legal,advance,choose,draw,auto,clicks}=columns({
  // Too long to test-play in a moment.
  tested:false,
  setup(){
    // One ace and one king of each suit start the homes. Aces build up and kings build down.
    const cards=pack(2).filter(c=>!(c.id.endsWith('.0')&&(c.rank===1||c.rank===13)))
    const homes=[...aces().map(h=>({...h,top:1,count:1})),...[...'CDSH'].map(suit=>({suit,step:-1,top:13,count:1}))]
    return {columns:range(16).map(i=>cards.slice(i*6,i*6+6)),cells:[],homes,redeals:3}
  },
  fits:(c,t)=>c.suit===t.suit&&Math.abs(c.rank-t.rank)===1,piles:true,redealName:'Shift',
  redeal(b){b.columns=b.columns.map(c=>c.length>1?[c.at(-1),...c.slice(0,-1)]:c)},
})
