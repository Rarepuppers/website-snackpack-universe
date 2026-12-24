import {bare,columns,dealt} from './columns.js'
import {pack} from './kit.js'
export const theme='felt'
export const {start,legal,advance,choose,draw,auto,clicks}=columns({
  setup(mode){
    const cards=pack()
    if(mode==='citadel')return bare(dealt(8,cards))
    const b=bare(dealt(8,cards.filter(c=>c.rank>1)))
    b.homes.forEach(h=>{h.top=1;h.count=1})
    return b
  },
  fits:(c,t)=>c.rank===t.rank-1,empty:()=>true,
})
