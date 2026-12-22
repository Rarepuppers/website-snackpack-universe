// Axial coordinates on a rhombus. Player one crosses rows, player two columns.
export function start(mode){
  const size=mode==='large'?9:7
  return {size,mode,board:Array(size*size).fill(0),turn:1,last:-1,path:[]}
}
function neighbours(i,n){
  const x=i%n,y=Math.floor(i/n)
  return [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]
    .map(([dx,dy])=>[x+dx,y+dy]).filter(([a,b])=>a>=0&&a<n&&b>=0&&b<n)
    .map(([a,b])=>a+b*n)
}
// Shortest crossing costs one per vacant cell. A zero cost proves a win.
export function route({board,size:n},who){
  const cost=board.map(()=>Infinity),parent=[],queue=new Set()
  const edge=i=>who===1?Math.floor(i/n):i%n
  function visit(i,d,from){
    if(board[i]&&board[i]!==who)return
    d+=board[i]?0:1
    if(d>=cost[i])return
    cost[i]=d
    parent[i]=from
    queue.add(i)
  }
  board.forEach((_,i)=>{if(edge(i)===0)visit(i,0,-1)})
  while(queue.size){
    let i
    for(const j of queue)if(i==null||cost[j]<cost[i])i=j
    queue.delete(i)
    if(edge(i)===n-1){
      const path=[]
      for(let j=i;j!==-1;j=parent[j])path.push(j)
      return {cost:cost[i],path}
    }
    for(const j of neighbours(i,n))visit(j,cost[i],i)
  }
  return {cost:Infinity,path:[]}
}
export function place(s,i){
  if(s.path.length||s.board[i]!==0)return s
  const n={...s,board:s.board.slice(),last:i,turn:3-s.turn}
  n.board[i]=s.turn
  const r=route(n,s.turn)
  if(!r.cost)n.path=r.path
  return n
}
export function choose(s){
  let best=-Infinity,choice
  s.board.forEach((v,i)=>{
    if(v)return
    const trial={...s,board:s.board.slice()}
    trial.board[i]=s.turn
    const a=route(trial,s.turn).cost,b=route(trial,3-s.turn).cost
    trial.board[i]=3-s.turn
    const block=route(trial,3-s.turn).cost===0
    const score=!a?1000:block?500:b-a+neighbours(i,s.size).filter(j=>s.board[j]).length*.09+Math.random()*.08
    if(score>best){best=score;choice=i}
  })
  return choice
}
