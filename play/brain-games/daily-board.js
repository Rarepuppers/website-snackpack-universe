// Bridge the existing collections to the UTC challenge hub. Regular saves stay independent.
;(()=>{
 const date=new URLSearchParams(location.search).get('daily')
 if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||date<'1970-01-01')return
 const number=Date.parse(date)/86400000
 const supported='akari binairo star-battle shikaku tents bridges peg-solitaire magic-square skyline fifteen-puzzle word-ladder cryptogram'.split(' ')
 const slug=()=>document.documentElement.dataset.only||location.hash.slice(1)||location.pathname.split('/').filter(Boolean).at(-1)
 const valid=id=>supported.includes(id)&&slug()===id
 const index=(id,length)=>valid(id)?number%length:undefined
 let started=performance.now()
 document.addEventListener('visibilitychange',()=>{started=performance.now()})
 window.BoardDay={number,date,index,suffix:id=>valid(id)?'.daily.'+date:'',mark(id,i,n,done){
  if(date!==SnackPackDaily.today()||index(id,n)!==i)return
  if(id==='bridges')id='hashi'
  if(SnackPackDaily.state().games[id])return
  const previous=SnackPackDaily.log().resume[id]
  const elapsed=(previous?.date===date?previous.ms||0:0)+performance.now()-started
  started=performance.now()
  if(done)SnackPackDaily.record(id,'Solved')
  SnackPackDaily.progress(id,location.href,done,elapsed)
  if(done)document.querySelector('#day-return')?.replaceChildren('✓ Daily complete · Back to challenges')
 }}
 document.addEventListener('DOMContentLoaded',()=>{
   if(!valid(slug()))return
   const main=document.querySelector('main')
   main.classList.add('game-stage')
   const link=document.createElement('a')
   link.id='day-return';link.href='/play/daily/'
   link.textContent='‹ Daily challenges · '+date
   link.style.cssText='display:block;text-align:center;padding:6px;background:#fff4d4;color:#284c40;border-radius:12px;font-weight:bold'
   const holder=document.createElement('div')
   holder.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap'
   const invite=document.createElement('button')
   invite.textContent='Challenge a friend'
   invite.style.cssText='font:600 13px system-ui;padding:8px;border-radius:12px;background:#245849;color:white;border:none'
   invite.onclick=async()=>{
     try{await navigator.clipboard.writeText(location.href);invite.textContent='Link copied ✓'}
     catch{window.prompt('Copy your challenge link',location.href)}
   }
   holder.append(link,invite)
   main.prepend(holder)
 })
})()
