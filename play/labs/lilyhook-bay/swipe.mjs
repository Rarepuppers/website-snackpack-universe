// Scope the gesture to explicitly opted-in sheets. Vertical scrolling stays native.
export function swipeBack(panel,back){
  let touch, blockUntil=0;
  const cancel=()=>{touch=null;};
  window.addEventListener("pointerdown",e=>{
    cancel();
    if(!e.isPrimary || !panel.contains(e.target) || !panel.hasAttribute("data-swipe") ||
       e.clientX<24 || e.button!==0 ||
       e.target.closest("button,select,input,textarea,label,a,summary,canvas,[role=button],.tabs,.chips,.bobs"))return;
    touch={id:e.pointerId,x:e.clientX,y:e.clientY,max:0};
  },true);
  function track(e){
    if(touch?.id!==e.pointerId)return;
    const x=e.clientX-touch.x,y=Math.abs(e.clientY-touch.y);
    if(Math.max(Math.abs(x),y)>=16 && (x<2*y || x<touch.max-12))return cancel();
    touch.max=Math.max(x,touch.max);
    return x;
  }
  window.addEventListener("pointermove",track,true);
  window.addEventListener("pointerup",e=>{
    const x=track(e);
    if(!touch || touch.id!==e.pointerId)return;
    cancel();
    if(x>=72 && panel.hasAttribute("data-swipe")){
      blockUntil=performance.now()+320;
      back();
    }
  },true);
  window.addEventListener("click",e=>{
    if(e.detail && performance.now()<blockUntil){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  for(const event of ["pointercancel","blur","resize"])window.addEventListener(event,cancel,true);
  return cancel;
}
