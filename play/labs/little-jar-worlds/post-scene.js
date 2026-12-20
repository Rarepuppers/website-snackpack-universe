import * as T from "./vendor/three.module.min.js";
import {buildProp,setGrowth} from "./props.js";

// A tabletop miniature. Share the renderer, never the live jar or its timeline.
// Only the render target and the little stage belong to this scene.
export function miniature(renderer,models,r,i,canvas,{still,reply,paused,done}){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-.72,.72,.405,-.405,.01,10);
  camera.position.set(.36,.86,1.95);camera.lookAt(0,.16,0);
  const night=r.moods[i]>=2;
  scene.background=new T.Color(night?"#30495e":r.paper);
  const light=new T.DirectionalLight(night?"#ffddad":"#fff5dc",2.6);
  light.position.set(-2,4,3);
  scene.add(light,new T.HemisphereLight("#fff9ed","#e0c6be",1.8));
  const own=[];
  function disk(x,y,z,w,h,d,c){
    const mesh=new T.Mesh(new T.SphereGeometry(1,16,9),new T.MeshStandardMaterial({color:c}));
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);scene.add(mesh);own.push(mesh);
    return mesh;
  }
  function piece(key,x,z,scale=1){
    const o=buildProp(key);o.position.set(x,0,z);o.scale.setScalar(scale);scene.add(o);return o;
  }
  const water=r.id==="ferry"||r.id==="rain"&&i;
  disk(0,-.132,0,.77,.129,.59,water?"#58b9bd":r.id==="rain"?"#82ac5a":"#daa066");
  disk(-.22,-.08,-.05,.4,.09,.36,r.to?"#fcc589":"#a0c65f");
  for(let n=0;n<9;n++){
    const x=(n-4)*.151;
    disk(x,.012,-.245,.061,.047+n%3*.018,.06,n%2?"#74a86a":"#a3c96c");
    if(n%3===0)piece(r.id==="mist"?"cactus":"fern",x,-.265,.6);
  }
  const plant=piece(r.pieces[0],-.19,-.01);
  plant.userData.form=i;setGrowth(plant,r.pieces[0],2,1.23);
  const first=piece(r.pieces[1],.055,.115,.89);
  const second=piece(r.pieces[2],-.46,.025,.85);
  const actor=models[r.actors[i]].clone();
  actor.visible=true;actor.scale.setScalar(1.44);scene.add(actor);
  // Never animate the source visitor’s wing references.
  const wings=models[r.actors[i]].userData.wings||[];
  const moving=wings.map(w=>actor.children[models[r.actors[i]].children.indexOf(w)]).filter(Boolean);
  const drops=Array.from({length:12},(_,j)=>disk(0,0,0,.014,.014,.014,night?"#ffef9a":"#94f8ff"));
  if(reply){
    piece(r.pieces[4],.46,-.13,.95);
    piece(({rain:"log",ferry:"books",stars:"moonflower",mist:"vine"})[r.id],.21,-.23,.62);
  }
  const w=canvas.width,h=canvas.height,ctx=canvas.getContext("2d");
  const rt=new T.WebGLRenderTarget(w,h);
  rt.texture.colorSpace=T.SRGBColorSpace;
  const pixels=new Uint8Array(w*h*4),image=ctx.createImageData(w,h);
  let elapsed=0,stop=false,last=0,frame;
  function render(t){
    const u=still?1:t,a=Math.sin(u*Math.PI),step=Math.min(1,u*2);
    actor.position.set(.48-.24*step,.012,.087);
    actor.rotation.y=r.id==="stars"||r.id==="mist"?-.36:-.84;
    actor.rotation.z=0;
    if(r.id==="rain"){
      plant.rotation.z=-a*.4;
      if(i){actor.position.set(.43-.47*step,.39+.08*a,.074);actor.rotation.y=-1.26;}
      else actor.rotation.z=.26*a;
    }else if(r.id==="ferry"){
      first.position.x=-.19+.52*u;
      first.rotation.z=.064*Math.sin(u*13);
      if(i)actor.position.set(first.position.x-.13,.024,.26);
      else{actor.position.x=first.position.x+.197;actor.position.y=.026*Math.abs(Math.sin(u*13));}
    }else if(r.id==="stars"){
      actor.position.set(.45-.35*step,.32+.064*Math.sin(6*u),.106);
      plant.rotation.y=.48*a;
    }else{
      actor.rotation.z=i?0:.39*a;
      if(i)actor.position.x=.49-.38*u;
      second.rotation.z=.13*a;
    }
    moving.forEach((wing,j)=>wing.rotation.z=(j?1:-1)*(.43+.3*Math.sin(u*60)));
    drops.forEach((d,j)=>{
      const q=j/12,theta=q*6.283;
      d.visible=q<=u;
      if(r.id==="rain"&&!i)d.position.set(.08+.119*q*Math.cos(theta*2),.18+.14*q*Math.sin(theta*2),.18);
      else if(r.id==="rain")d.position.set(.03+.15*Math.cos(theta),.02,.117+.131*Math.sin(theta));
      else if(r.id==="ferry"&&!i){
        d.visible=j<3&&q<=u;
        d.position.set(-.26+.11*j,.014,.13+.038*(j%2));
        d.scale.set(.016,.006,.034);
      }
      else if(r.id==="ferry")d.position.set(first.position.x-.32*q,.014,.123+(j%2?1:-1)*.16*q);
      else if(r.id==="stars"){
        const rad=j%2?.075:.145;
        d.position.set(.253+rad*Math.cos(theta),.319+rad*Math.sin(theta),.039);
      }else d.position.set(-.176+.36*q,.4-.337*q*q,.13);
    });
    const prev=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,camera);
      renderer.readRenderTargetPixels(rt,0,0,w,h,pixels);
    }finally{renderer.setRenderTarget(prev)}
    for(let y=0;y<h;y++)image.data.set(pixels.subarray(y*w*4,(y+1)*w*4),(h-1-y)*w*4);
    ctx.putImageData(image,0,0);
  }
  function dispose(){
    if(stop)return;
    stop=true;cancelAnimationFrame(frame);rt.dispose();
    for(const m of own){m.geometry.dispose();m.material.dispose();}
  }
  function tick(now){
    if(stop)return;
    if(!canvas.isConnected){dispose();return;}
    if(document.hidden||paused()){last=0;}
    else if(!last||now-last>=49){
      if(last)elapsed+=Math.min(120,now-last);
      last=now;
      const u=still?1:Math.min(1,elapsed/5800);
      render(u);
      if(u===1){dispose();done();return;}
    }
    frame=requestAnimationFrame(tick);
  }
  tick(performance.now());
  return {dispose,finish(){if(!stop){render(1);dispose();done();}}};
}

export function edge(canvas,r){
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height,s=Math.max(3,w/90);
  c.save();c.fillStyle=r.ink;c.strokeStyle=r.ink;c.lineWidth=.55*s;
  c.strokeRect(s,s,w-2*s,h-2*s);
  for(let side=0;side<2;side++){
    c.translate(w,h);c.rotate(Math.PI);
    for(let x=3*s;x<w;x+=5*s){
      c.beginPath();
      if(r.id==="rain"){
        for(let j=0;j<37;j++)c.lineTo(x+s*j*.038*Math.cos(j*.32),2*s+s*j*.038*Math.sin(j*.32));
        c.stroke();
      }else if(r.id==="ferry"){
        c.moveTo(x-2*s,s);c.lineTo(x,s*2.8);c.lineTo(x+2*s,s);c.fill();
      }else{
        c.arc(x,s,1.6*s,0,Math.PI);c.fill();
        if(r.id==="mist"){c.beginPath();c.arc(x+s,1.5*s,1.6*s,0,Math.PI);c.fill();}
      }
    }
  }
  c.restore();
}
