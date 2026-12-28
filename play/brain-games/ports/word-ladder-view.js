export function create({el,button,action,stats,table,status,play,draw,finish},r){
  let index=null,tip='',type
  document.addEventListener('keydown',e=>{
    if(!table.querySelector('.wl-keys')||document.querySelector('dialog').open||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
    if(/^[a-z]$/i.test(e.key))type(e.key.toUpperCase())
    else if(['ArrowLeft','ArrowRight'].includes(e.key)){
      index=index===null?0:(index+(e.key==='ArrowRight'?1:4))%5
      draw()
      document.querySelector('#letter-'+index).focus()
    }else return
    e.preventDefault()
  })
  function clear(){index=null;tip=''}
  function render(s){
    table.className='ladder'
    const word=s.steps.at(-1),won=word===s.goal,n=s.steps.length-1
    for(const t of [s.date?s.date+' UTC':'Practice','Best route · 4','Moves · '+n])el(stats,'span','',t)
    function tiles(text,cls,interactive){
      const row=el(table,'div','wl-tiles '+cls)
      ;[...text].forEach((letter,i)=>{
        if(!interactive){el(row,'span','',letter);return}
        const b=button(row,letter,()=>{index=i;tip='';draw()},i===index?'picked':letter===s.goal[i]?'match':'')
        b.id='letter-'+i
        b.setAttribute('aria-label','Change letter '+(i+1)+', '+letter)
        b.setAttribute('aria-pressed',String(i===index))
      })
    }
    el(table,'b','wl-label','Goal')
    tiles(s.goal,'wl-goal',false)
    const trail=el(table,'div','wl-trail',s.steps.slice(0,-1).join('  →  ')||'Change one letter at a time')
    trail.scrollTop=trail.scrollHeight
    tiles(word,'wl-current',!won)
    if(won)return finish(n===4?'Perfect ladder · four moves!':'Ladder complete in '+n+' moves!')
    type=letter=>{
      if(index===null){status.textContent='Select a letter in the lower word first.';return}
      const next=word.slice(0,index)+letter+word.slice(index+1)
      const result=r.move(s,next)
      if(result===s){
        status.textContent=next===word?'Pick a different letter.':s.steps.includes(next)?'Already visited. Use Undo to go back.':next+' is outside the word list. Try another letter.'
        return
      }
      clear()
      play(result)
    }
    const keys=el(table,'div','wl-keys')
    for(const letters of ['QWERTYUIOP','ASDFGHJKL','ZXCVBNM']){
      const row=el(keys,'div','')
      for(const k of letters)button(row,k,()=>type(k)).id='key-'+k
    }
    status.textContent=tip||(index===null?'Select a letter in the lower word.':'Choose a replacement for '+word[index]+'.')
    action('Undo',n?()=>{clear();play({...s,steps:s.steps.slice(0,-1)})}:null,'')
    action('Hint',()=>{
      const next=r.hint(s)
      if(next&&!s.steps.includes(next)){
        index=[...word].findIndex((c,i)=>next[i]!==c)
        tip='Try '+next+'.'
      }else tip='Try undoing your last move to rejoin the route.'
      draw()
    })
  }
  return {start(mode){clear();return r.start(mode,window.BoardDay?.date)},draw:render}
}
