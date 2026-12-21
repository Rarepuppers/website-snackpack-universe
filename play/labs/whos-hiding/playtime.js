const pointer='whoshiding_active_seeker';
export const webKey=(id,key)=>id?'seeker'+id+'_'+key:key;
export function selectedSlot(){
  try { return [1,2].find(id=>String(id)===localStorage.getItem(pointer))??0; }
  catch { return 0; }
}
export function readLocal(id,key){
  try { return JSON.parse(localStorage.getItem(webKey(id,key))); } catch { return null; }
}
export function activeClock(running,credit,checkpoint){
  let last=performance.now(), input=last, dirty=0;
  function tick(){
    const now=performance.now(), delta=Math.min(now,input+60000)-last;
    last=now;
    if(delta>0 && !document.hidden && running()){
      credit(delta);
      dirty+=delta;
      if(dirty>=15000){ dirty=0; checkpoint(); }
    }
  }
  for(const event of ['pointerdown','keydown','wheel']) addEventListener(event,()=>{tick();input=last},true);
  document.addEventListener('visibilitychange',()=>{last=performance.now()});
  setInterval(tick,1000);
  return tick;
}
