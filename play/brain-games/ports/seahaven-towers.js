import {bare,columns,dealt} from './columns.js'
import {pack} from './kit.js'
export const theme='felt'
export const {start,legal,advance,choose,draw,auto,clicks}=columns({
  setup(){
    const c=pack(),[x,y]=c.splice(0,2),b=bare(dealt(10,c),4)
    b.cells[1]=x
    b.cells[2]=y
    return b
  },
  fits:(c,t)=>c.suit===t.suit&&c.rank===t.rank-1,empty:c=>c.rank===13,runs:true,
})
