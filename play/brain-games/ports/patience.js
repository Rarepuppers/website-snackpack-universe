// One player, one pack: undo, hints and giving up work the same in every game here.
// A game supplies setup, moves, apply, worth, won and draw. Apply may change its copy.
import {best,plural} from './kit.js'
export function make(g){
  /** One quick game with a little guesswork. True when it is won. */
  function solves(board,mode){
    let b=structuredClone(board),last=null
    const quiet=Array.isArray
    for(let i=0,idle=0;i<260&&idle<(g.patience||14);i++){
      const open=g.moves(b,mode).filter(m=>m!=='home'&&!(last&&quiet(m)&&String(m)===String([last[2],last[1],last[0]])))
      if(!open.length)return false
      const m=best(open,x=>g.worth(x,b)+Math.random()*(g.noise??12))
      idle=quiet(m)&&m.length===3&&String(m[2])[0]!=='h'?idle+1:0
      b=g.apply(b,m,mode)
      if(g.won(b))return true
      last=m
    }
    return false
  }
  /** Shuffles are test-played, and one that was just won is dealt. Runs out of time now and then. */
  function setup(mode){
    let b=g.setup(mode)
    if(!g.tested)return b
    for(const until=performance.now()+(g.tested===true?250:g.tested);performance.now()<until;b=g.setup(mode))for(let i=0;i<4;i++)if(solves(b,mode))return b
    return b
  }
  const start=mode=>({mode,turn:0,board:setup(mode),history:[],moves:0,hint:null,log:'',result:''})
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  const list=s=>s.result?[]:g.moves(s.board,s.mode)
  const legal=s=>s.result?[]:[...list(s),...(s.history.length?['undo']:[]),'hint','stop']
  function advance(s,m){
    if(!legal(s).some(x=>same(x,m)))return s
    if(m==='hint'){const h=choose(s);return {...s,hint:h,log:h==='stop'?g.stuck?.(s.board)||'No moves left. Undo or finish here.':g.tell?.(h,s.board)||'Try the glowing card.'}}
    if(m==='undo')return {...s,board:s.history.at(-1),history:s.history.slice(0,-1),moves:s.moves-1,hint:null,log:''}
    if(m==='stop')return {...s,hint:null,result:g.over(s.board)}
    const board=g.apply(structuredClone(s.board),m,s.mode),n={...s,board,history:[...s.history.slice(-29),s.board],moves:s.moves+1,hint:null,log:board.log||''}
    if(g.won(board))n.result='You did it! '+(g.cheer?.(board)||'Finished in '+plural(n.moves,'move')+'.')
    else if(g.ends&&!g.moves(board,s.mode).length)n.result=g.over(board)
    return n
  }
  function choose(s){
    const seen=new Set(s.history.map(x=>JSON.stringify(x))),fresh=list(s).filter(m=>g.worth(m,s.board)>-50&&!seen.has(JSON.stringify(g.apply(structuredClone(s.board),m,s.mode))))
    return s.moves<250&&fresh.length?best(fresh,m=>g.worth(m,s.board)):'stop'
  }
  function draw(s,k){
    k.stat(g.stat(s.board))
    k.stat('Moves · '+s.moves)
    g.draw(s.board,k,s.hint,list(s),s.mode)
    if(s.log)k.log(s.log)
    if(s.result)return
    k.say(g.ask(s.board,k))
    if(!g.noUndo)k.act('Undo',s.history.length?'undo':null,'undo','')
    k.act('Hint','hint','hint','')
    g.actions?.(s.board,k,list(s))
    k.act('Finish here','stop','stop','')
  }
  return {start,legal,advance,choose,draw,auto:()=>false,clicks:g.clicks}
}
