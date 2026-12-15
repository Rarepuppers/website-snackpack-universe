// Reuse the colony illustration at a touch-friendly scale. Only the final
// action changes the jar. The mask and pointer state live with the sheet.
import {patch} from "./glass-art.js";

export const tweezers = '<svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true"><g stroke="#724226" stroke-linejoin="round" stroke-width="1.5"><path fill="#db9859" d="M5 3Q1 6 6 10L31 31L28 24L11 4Z"/><path fill="#f4bc76" d="M5 3Q1 6 4 11L16 28L23 33L9 7Z"/><path d="M10 15l3-2m-1 5 3-2m1-5 2-3m1 5 2-3" stroke="#995937"/></g><path fill="#629440" d="M27 18Q21 7 33 5Q34 14 27 18"/></svg>';

const cloth = '<svg viewBox="0 0 68 58" aria-hidden="true"><path d="M4 15Q4 8 13 9L54 4Q60 3 62 12L66 42Q67 49 59 51L15 55Q7 56 7 49Z" fill="#529b82" stroke="#285d54" stroke-width="2"/><path d="M4 15Q2 6 12 6L54 2Q61 2 61 8L64 37Q65 44 57 45L13 49Q6 49 6 43Z" fill="#a1e5c9" stroke="#285d54" stroke-width="2"/><path d="M10 12L55 8L58 39L13 43Z" stroke="#478570" stroke-width="2" stroke-dasharray="3 3" fill="none"/><path d="M29 34Q18 14 37 18Q48 30 29 34" fill="#45936d"/><path d="M26 36L35 22" stroke="#fffbd2" stroke-width="2"/><path fill="#fffbd2" d="M46 14l2 5 5 1-5 2-2 5-2-5-5-2 5-1Z"/></svg>';

export function mountCloth(root,film,event,finish,cancel){
  const canvas=root.querySelector("canvas"),c=canvas.getContext("2d",{willReadFrequently:true});
  const pad=root.querySelector(".cloth-pad");
  pad.innerHTML=cloth;
  patch(c,"film",0,film.trail,event);
  const dots=[],pixels=c.getImageData(0,0,256,256).data;
  for(let y=2;y<256;y+=4)for(let x=2;x<256;x+=4)
    if(pixels[(y*256+x)*4+3]>40)dots.push([x,y]);
  const total=dots.length;
  let id,last;
  function rub(e){
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)*256/r.width,y=(e.clientY-r.top)*256/r.height;
    if(x<0||x>256||y<0||y>256){last=null;return;}
    pad.style.left=(11+78*x/256)+"%";pad.style.top=(5+78*y/256)+"%";
    const [a,b]=last||[x,y],dx=x-a,dy=y-b;
    let hit=false;
    for(let i=dots.length-1;i>=0;i--){
      const u=dots[i][0]-a,v=dots[i][1]-b;
      const t=Math.min(1,Math.max(0,(u*dx+v*dy)/(dx*dx+dy*dy||1)));
      if((u-t*dx)**2+(v-t*dy)**2<=40**2){dots.splice(i,1);hit=true;}
    }
    last=[x,y];
    if(!hit)return;
    c.globalCompositeOperation="destination-out";
    c.lineWidth=80;c.lineCap="round";
    c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke();
    if(dots.length<=total*.4){id=null;finish();}
  }
  canvas.addEventListener("touchend",e=>{if(e.cancelable)e.preventDefault();},{passive:false});
  canvas.onpointerdown=e=>{
    if(id!=null||e.button!==0)return;
    id=e.pointerId;canvas.setPointerCapture(id);rub(e);
  };
  canvas.onpointermove=e=>{if(e.pointerId===id)rub(e);};
  canvas.onpointerup=e=>{if(e.pointerId===id){rub(e);id=last=null;}};
  canvas.onpointercancel=e=>{if(e.pointerId===id)cancel();};
}
