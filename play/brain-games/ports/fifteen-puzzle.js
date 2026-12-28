export function legal(board){
  const blank=board.indexOf(0)
  return [blank-4,blank+4,blank-1,blank+1].filter(i=>i>=0&&i<16&&
    (Math.abs(i-blank)===4||Math.floor(i/4)===Math.floor(blank/4)))
}
export const won=board=>board.every((v,i)=>v===(i+1)%16)
function slide(board,i){
  const next=board.slice()
  next[board.indexOf(0)]=board[i]
  next[i]=0
  return next
}
export function start(mode){
  const daily=globalThis.BoardDay?.index('fifteen-puzzle',1000000)
  let seed=(daily||0)+997
  const roll=daily==null?Math.random:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  let board=Array.from({length:16},(_,i)=>(i+1)%16)
  const seen=new Set([board.join()]),route=[]
  // Keep a reversible path and reject loops, including immediate backtracks.
  const depth=mode==='easy'?12:mode==='hard'?120:48
  while(route.length<depth){
    const choices=legal(board).filter(i=>!seen.has(slide(board,i).join()))
    if(!choices.length){
      seen.delete(board.join())
      board=slide(board,board.indexOf(route.pop()))
      continue
    }
    const i=choices[Math.floor(roll()*choices.length)]
    route.push(board[i])
    board=slide(board,i)
    seen.add(board.join())
  }
  return {board,route,history:[],initial:board,solution:route}
}
export function move(s,i){
  if(won(s.board)||!legal(s.board).includes(i))return s
  const tile=s.board[i],back=s.route.at(-1)===tile
  const route=back?s.route.slice(0,-1):[...s.route,tile]
  return {...s,board:slide(s.board,i),route,history:[...s.history,[tile,back]]}
}
export function undo(s){
  if(!s.history.length)return s
  const [tile,back]=s.history.at(-1)
  return {...s,board:slide(s.board,s.board.indexOf(tile)),history:s.history.slice(0,-1),
    route:back?[...s.route,tile]:s.route.slice(0,-1)}
}
