export {range,random,mix,near} from './engine.js?v=5'
export function grid(ctx,n,cls=''){
 const g=ctx.node(ctx.board,'div','tiles '+cls)
 g.style.setProperty('--n',n)
 return g
}
export function tile(ctx,g,text,action,selected=false,cls='',label=''){
 const n=ctx.button(g,text,action,cls,label)
 ctx.pressed(n,selected)
 return n
}
export function action(ctx,text,fn,prime=false){
 return ctx.button(ctx.tools,text,fn,prime?'primary':'')
}
export function badge(ctx,text){return ctx.node(ctx.board,'div','badge',text)}
export function end(ctx,win,text){
 if(!win)ctx.lose(text)
 return win
}
export function choose(ctx,list,fn){
 const row=ctx.node(ctx.board,'div','hand')
 list.forEach((v,i)=>fn(row,v,i))
 return row
}
