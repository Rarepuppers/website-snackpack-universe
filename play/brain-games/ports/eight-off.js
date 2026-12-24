import {bare,columns,dealt} from './columns.js'
import {pack} from './kit.js'
export const theme='felt'
export const {start,legal,advance,choose,draw,auto,clicks}=columns({
  // The last four cards start in the spare spaces.
  setup(){
    const c=pack(),spare=c.splice(0,4),b=bare(dealt(8,c),8)
    b.cells=[...spare,null,null,null,null]
    return b
  },
  fits:(c,t)=>c.suit===t.suit&&c.rank===t.rank-1,empty:c=>c.rank===13,runs:true,
})
