export function create({table,stats,status,play,el,button,action,finish,portrait},r){
  let dispatch
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!table.querySelector('.bc-pad')||document.querySelector('dialog').open)return
    if(!/^(\d|Backspace|Enter)$/.test(e.key))return
    if(e.key==='Enter'&&e.target.closest('button,a,summary'))return
    e.preventDefault()
    dispatch(e.key)
  })
  function draw(s){
    table.className='code-board'
    const n=s.secret.length,done=r.over(s)
    dispatch=k=>{const next=r.enter(s,k);if(next!==s){play(next);if(next.input.length===n)document.getElementById("guess").focus({preventScroll:true})}}
    portrait(stats,0)
    el(stats,'span','',n+' different digits')
    el(stats,'span','',10-s.guesses.length+' tries left')
    const log=el(table,'div','bc-log')
    log.setAttribute('aria-label','Guess history')
    log.setAttribute('role','region')
    for(const guess of ['Guess',...s.guesses]){
      const row=el(log,'div','bc-row')
      const {bulls,cows}=r.score(s.secret,guess)
      el(row,'b','',guess)
      el(row,'span','bull',guess==='Guess'?'Bulls':bulls)
      el(row,'span','cow',guess==='Guess'?'Cows':cows)
    }
    if(!s.guesses.length)el(log,'div','bc-intro','A bull is in the right place.\nA cow belongs somewhere else.')
    if(log.scrollHeight>log.clientHeight){
      log.tabIndex=0
      log.scrollTop=log.scrollHeight
    }
    const slots=el(table,'div','bc-slots')
    const text=done?s.secret:s.input
    for(let i=0;i<n;i++)el(slots,'span',i===text.length?'next':'',text[i]||'·')
    if(done)return finish(s.guesses.at(-1)===s.secret?'Solved in '+s.guesses.length+' of 10 tries!':'The number was '+s.secret+'.')
    const pad=el(table,'div','bc-pad')
    for(const k of '1234567890'){
      const b=button(pad,k,s.input.includes(k)||s.input.length===n?null:()=>dispatch(k))
      b.id='digit-'+k
    }
    status.textContent=s.guesses.length?'Bulls · right place. Cows · wrong place.':'Guess the secret number. It can begin with zero.'
    action('Erase',s.input?()=>dispatch('Backspace'):null,'').id='erase'
    action('Check guess',s.input.length===n?()=>dispatch('Enter'):null).id='guess'
  }
  return {start:r.start,draw}
}
