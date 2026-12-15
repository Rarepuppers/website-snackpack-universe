// Optional large print, isolated from the portable save. If the WebView
// has no persistent IndexedDB, the compact journal pair still works.
export async function printStore(slot,record){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open("jar-prints",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("prints");
    req.onsuccess=()=>resolve(req.result);
    req.onerror=req.onblocked=()=>reject(Error("No local album"));
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction("prints",record?"readwrite":"readonly");
      const store=tx.objectStore("prints");
      const op=record?store.put(record,slot):store.get(slot);
      tx.oncomplete=()=>resolve(op.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close()}
}
export function printFrame(source){
  const out=document.createElement("canvas");
  const scale=Math.min(1,1440/source.height,960/source.width);
  out.width=Math.round(source.width*scale);out.height=Math.round(source.height*scale);
  out.getContext("2d").drawImage(source,0,0,out.width,out.height);
  return out;
}
export function pair(canvas,left,right,labels,border){
  const w=Math.min(left.width||left.naturalWidth,right.width||right.naturalWidth,780);
  const h=Math.round(w*Math.min(left.height/left.width,right.height/right.width,2.3));
  const gap=Math.round(w*.055);
  canvas.width=w*2+gap*3;canvas.height=h+gap*(labels?4:2);
  const ctx=canvas.getContext("2d");
  ctx.fillStyle=border?"#15544b":"#fff3d8";ctx.fillRect(0,0,canvas.width,canvas.height);
  if(border)for(let i=0;i<44;i++){
    const x=(i+.5)*canvas.width/44;
    for(const y of [gap*.5,canvas.height-gap*.5]){
      ctx.fillStyle=i%3?"#92d0bf":"#ffcf70";
      ctx.beginPath();ctx.ellipse(x,y,gap*.15,gap*.29,.43,0,Math.PI*2);ctx.fill();
    }
  }
  for(const [i,pic] of [left,right].entries()){
    const x=gap+i*(w+gap),s=Math.min(w/pic.width,h/pic.height);
    ctx.drawImage(pic,x+(w-pic.width*s)/2,gap+(h-pic.height*s)/2,pic.width*s,pic.height*s);
    if(labels){
      ctx.textAlign="center";ctx.fillStyle=border?"#fff6db":"#26543d";ctx.font="bold "+gap*1.2+"px Georgia";
      ctx.fillText(i?"Now":"Then",x+w/2,h+gap*2.5);
    }
  }
}
