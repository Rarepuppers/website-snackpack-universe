import {bare,columns,dealt} from './columns.js'
export const theme='felt'
export const {start,legal,advance,choose,draw,auto,clicks}=columns({
  // Kings start at the bottom of their columns, so they never block a lower card.
  setup:()=>bare(dealt(13).map(c=>[...c.filter(x=>x.rank===13),...c.filter(x=>x.rank<13)])),
  fits:(c,t)=>c.rank===t.rank-1,across:7,
})
