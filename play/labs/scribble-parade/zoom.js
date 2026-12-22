// Zoom only the display. Paint, masks, saved pictures and 3D projection stay at 1024.
export function zoomPaper(canvas, abortStroke) {
  const paper = canvas.parentElement;
  const layer = document.createElement("div");
  layer.id = "zoomLayer";
  paper.prepend(layer);
  layer.append(canvas,document.getElementById("twinkle"));
  const reset = document.createElement("button");
  reset.id="fit"; reset.ariaLabel="Fit whole page";reset.textContent="1×";
  paper.append(reset);
  const contacts = new Map();
  let scale=1, x=0, y=0, pinch;
  function render() {
    const limit = paper.clientWidth*(1-scale);
    x=Math.max(limit,Math.min(x,0)); y=Math.max(limit,Math.min(y,0));
    layer.style.transform="translate("+x+"px,"+y+"px) scale("+scale+")";
    reset.hidden=scale===1;
  }
  function fit(){ scale=1;x=y=0;render(); }
  reset.onclick=fit; fit();
  window.addEventListener("resize",fit);
  function pair() {
    const [a,b]=contacts.values(), r=paper.getBoundingClientRect();
    return {d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),
      x:(a.clientX+b.clientX)/2-r.left,y:(a.clientY+b.clientY)/2-r.top};
  }
  canvas.addEventListener("pointerdown", e=>{
    if(e.pointerType!=="touch")return;
    contacts.set(e.pointerId,e);
    canvas.setPointerCapture(e.pointerId);
    if(contacts.size<2)return;
    e.stopImmediatePropagation();
    if(contacts.size===2){
      abortStroke();
      const a=pair();pinch={...a,scale,dx:a.x-x,dy:a.y-y};
    }
  },true);
  canvas.addEventListener("pointermove", e=>{
    if(!contacts.has(e.pointerId))return;
    contacts.set(e.pointerId,e);
    if(!pinch)return;
    e.stopImmediatePropagation();
    if(contacts.size!==2)return;
    const a=pair();
    scale=Math.min(4,Math.max(1,pinch.scale*a.d/pinch.d));
    x=a.x-pinch.dx*scale/pinch.scale; y=a.y-pinch.dy*scale/pinch.scale;render();
  },true);
  for(const name of ["pointerup","pointercancel","lostpointercapture"]) canvas.addEventListener(name,e=>{
    if(!contacts.delete(e.pointerId)||!pinch)return;
    e.stopImmediatePropagation();
    if(!contacts.size)pinch=null;
  },true);
  return fit;
}
