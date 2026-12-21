// Four waters. Distant paint, three-dimensional fronds and tide-lit rock.
import * as T from "./vendor/three.module.min.js";
export const scenery=`
    uniform sampler2D shelf,forest,wreck;
    uniform float depth,aspect,tide,sunlight,pan;
    vec3 scenery(vec2 p){
      vec2 scale=vec2(min(.99,aspect*1.85),min(.91,.54/aspect));
      vec2 uv=(p-.5)*scale+.5;
      uv.x+=pan*.009;
      float d=depth+(1.-p.y)*7.-3.5;
      vec3 a=texture2D(shelf,uv+vec2(0.,.038-.005*depth)).rgb;
      vec3 b=texture2D(forest,uv+vec2(0.,.004*(27.-depth))).rgb;
      vec3 c=texture2D(wreck,uv+vec2(0.,.004*(54.-depth))).rgb;
      return mix(mix(a,b,smoothstep(9.,22.,d)),c,smoothstep(32.,48.,d));
    }`;
export function cove(scene,low){
  const u={shelf:{value:null},forest:{value:null},wreck:{value:null},depth:{value:0},aspect:{value:1},
    tide:{value:0},sunlight:{value:1},pan:{value:0},rim:{value:0},abyss:{value:false}};
  const back=new T.Mesh(new T.PlaneGeometry(54,86),new T.ShaderMaterial({
    uniforms:u,
    vertexShader:`varying vec4 clip;
      void main(){clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip;}`,
    fragmentShader:`varying vec4 clip;
    ${scenery}
    void main(){
      vec2 p=.5+.5*clip.xy/clip.w;
      vec3 rgb=scenery(p);
      float x=p.x-.33*p.y;
      float rays=pow(.5+.5*sin(29.*x+.78*sin(tide*.35+9.*x)),5.);
      rgb+=vec3(.05,.065,.04)*rays*sunlight*p.y*(1.-smoothstep(11.,40.,depth));
      rgb*=mix(vec3(.28,.4,.58),vec3(.88,.94,.93),sunlight);
      gl_FragColor=vec4(rgb,1.);
    }`
  }));
  back.position.set(0,-43,-3.15);scene.add(back);
  const maps=["shelf","forest","wreck"];
  let current=null,ready=0,generation=0;
  function load(id){
    const token=++generation;
    current=id;ready=0;
    const plates=id==="kelp"?window.LilyCove:window.LilyWaters?.[id];
    for(const key of maps){
      u[key].value?.dispose();
      u[key].value=null;
    }
    if(plates?.length!==3)return;
    for(const [i,key] of maps.entries()){
      const tex=new T.TextureLoader().load(plates[i],()=>{if(token===generation)ready++});
      tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
      tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
      u[key].value=tex;
    }
  }

  // Each blade has a curved spine, raised midrib and a zero-weight holdfast.
  const groups={};
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,uniforms:u,
    vertexShader:`attribute float bend;uniform float tide,rim;varying vec3 paint;
    void main(){
      vec3 v=position;
      v.x+=sign(v.x)*rim;
      v.x+=bend*(.16*sin(.86*tide+v.y*.72)+.055*sin(1.8*tide+v.y*2.));
      v.z+=bend*.06*sin(1.3*tide+v.x);
      paint=color;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
    }`,
    fragmentShader:`varying vec3 paint;uniform float sunlight;
      void main(){gl_FragColor=vec4(paint*mix(vec3(.28,.39,.56),vec3(1.),sunlight),1.);}`
  });
  let rng=window.LilyhookBay.mulberry32(451);
  function grove(id,group,side,y,height,n,deep){
    const pos=[],color=[],bend=[],indices=[];
    // Taper the supporting rock into the side wall below each holdfast.
    const channel=id==="reef" || id==="river";
    for(let layer=0;layer<3;layer++){
      const start=pos.length/3;
      const top=y+.2-layer*.14;
      const length=1.35+.9*Math.sin(y*side+layer);
      for(let row=0;row<5;row++){
        const f=row/4;
        for(let j=0;j<=12;j++){
          const t=j/12;
          const lip=channel?4.69+.19*Math.sin(t*12+y+layer)+.08*Math.sin(34*t+f*5):4.14;
          const x=lip+.17*layer+t*3.8+f*f*(1.14+.42*Math.sin(y));
          pos.push(side*x,top-length*f+.08*Math.sin(t*9+layer)+.24*t,-1.09+layer*.11-.69*f*f);
          const k=(1-f*.74)*(1-t*.44)*(1-.13*layer);
          const rock=id==="reef"?(deep?[.27,.34,.51]:[.27,.55,.59]):id==="river"?[.29,.43,.31]:id==="lily"?[.46,.45,.21]:id==="lantern"?[.39,.46,.42]:id==="deep"?[.17,.27,.51]:deep?[.39,.37,.49]:[.35,.52,.43];
          color.push(...rock.map(v=>v*k));
          bend.push(0);
          if(j&&row){
            const n=start+row*13+j;
            indices.push(n-14,n-13,n-1,n-1,n-13,n);
          }
        }
      }
    }
    function blade(x,base,z,dx,dy,width,hue){
      const steps=low?5:10, phase=rng()*6.28;
      const col=new T.Color(hue).convertLinearToSRGB();
      const first=pos.length/3;
      for(let j=0;j<=steps;j++){
        const f=j/steps, wave=Math.sin(f*Math.PI);
        const cx=x+dx*(.65*f+.35*f*f)+.09*wave*Math.sin(phase+5*f);
        const cy=base+dy*f+.15*wave;
        const radius=width*Math.pow(wave,.68)*(.94+.09*Math.sin(phase+18*f));
        for(let k=-1;k<=1;k++){
          const shade=(.5+.48*f)*(k===0?1.15:k===side?.95:.74);
          pos.push(cx+k*radius,cy-k*radius*dx/(dy+.1),z+wave*(k===0?.095:.025)+.08*f*Math.sin(phase+7*f));
          color.push(col.r*shade,col.g*shade,col.b*shade);
          bend.push(f*f);
        }
        if(j)for(let k=0;k<2;k++){
          const a=first+(j-1)*3+k;
          indices.push(a,a+1,a+3,a+3,a+1,a+4);
        }
      }
    }
    // Flared sponge with a rolled lip, recessed throat and shaded inner wall.
    function sponge(x,z,h,lean){
      const count=low?7:12;
      const first=pos.length/3;
      const profile=[[0,.11],[.36,.12],[.87,.19],[1,.24],[.99,.19],[.83,.14],[.81,0]];
      profile.forEach(([f,r],j)=>{
        const c=new T.Color(["#22274f","#564598","#886ec5","#83eee9","#52acae","#2e2b60","#161537"][j]).convertLinearToSRGB();
        for(let i=0;i<count;i++){
          const a=i*2*Math.PI/count,light=.75+.23*Math.sin(a+.7);
          pos.push(x+lean*f*f+r*Math.cos(a),y+h*f+r*.26*Math.sin(3*a),z+r*Math.sin(a));
          color.push(c.r*light,c.g*light,c.b*light);bend.push(.12*f*f);
          const l=first+j*count+i,m=first+j*count+(i+1)%count;
          if(j)indices.push(l-count,m-count,l,l,m-count,m);
        }
      });
    }
    for(let i=0;i<n;i++){
      const x=side*((channel?4.69:4.75)+rng()*(channel?.72:1.25)), z=-1.26+rng()*.23;
      const h=height*(.52+.48*rng()),lean=-side*(.12+rng()*.82);
      if(id==="river"){
        blade(x,y,z,.52+rng()*.88,h,.058+rng()*.06,i%3?"#75a23c":"#c3cc5a");
      }else if(id==="reef"){
        const hue=deep?"#e06f5c":i%2?"#eca276":"#ce89bc";
        blade(x,y,z,lean*.5,h,.085,hue);
        for(let j=0;j<4;j++){
          const f=.32+.135*j;
          blade(x+lean*.5*f,y+h*f,z+.03,(j%2?1:-1)*.24,h*.31,.052,hue);
        }
      }else if(id==="deep"){
        sponge(x,z,h,lean*.65);
      }else if(id==="lily"){
        blade(x,y,z,lean,h,.13+rng()*.15,deep?"#bf8a39":i%2?"#aabc44":"#61974b");
        if(i%3===0)blade(x,y,z,-lean*.7,h*.59,.22,"#c0b63b");
      }else if(id==="lantern"){
        blade(x,y,z,lean,h,.043,"#638774");
        for(let j=0;j<5;j++){
          const f=.4+j*.12;
          blade(x+lean*f,y+h*f,z+.06,(j%2?1:-1)*(.26+rng()*.25),.28+rng()*.38,.13,
            j===4?"#f6959c":deep?"#ac587a":"#71997e");
        }
      }else if(height>4){
        blade(x,y,z,lean,h,.065,"#958040");
        for(let j=1;j<8;j++){
          const f=j/9;
          blade(x+lean*f,y+h*f,z+.12,(j%2?-side:side)*(.44+rng()*.68),.54+rng()*.92,.13+rng()*.16,
            j%3===0?"#b19b35":"#79953d");
        }
      }else blade(x,y,z,lean,h,.09+rng()*.08,deep?"#ac6997":i%2?"#9cbe38":"#57974a");
    }
    const geo=new T.BufferGeometry();
    for(const [name,arr,size] of [["position",pos,3],["color",color,3],["bend",bend,1]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,size));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    geo.boundingSphere.radius+=2;
    group.add(new T.Mesh(geo,material));
  }
  function prepare(id){
    if(id==="reef" || id==="river")rng=window.LilyhookBay.mulberry32(id==="reef"?390:563);
    const group=groups[id]=new T.Group();scene.add(group);group.visible=false;
    for(const side of [-1,1]){
      for(const d of [10,17,25,33,41,50,60]){
        const [h,n]=id==="reef"?[1.05,4]:id==="river"?[1.36,8]:id==="kelp"?[d<18?2.1:d<45?9:2.5,d<18?23:d<45?4:11]:
          id==="deep"?[d<35?1.2:2.2,d<35?3:6]:id==="lantern"?[d<20?4:2.3,5]:[d<30?2.7:1.6,10];
        const offset=id==="kelp"?0:rng()*3-1.5;
        grove(id,group,side,-d+offset,h,n,d>=45);
      }
    }
  }
  for(const id of ["kelp","lily","lantern","deep"])prepare(id);
  back.visible=false;
  function update(id,cam,time,weather,calm){
    if(id&&id!==current){
      if(!groups[id])prepare(id);
      load(id);
    }
    back.visible=!!id&&ready===3;
    for(const key in groups)groups[key].visible=back.visible&&key===id;
    u.abyss.value=back.visible&&id==="deep";
    if(!back.visible)return false;
    const group=groups[id];
    u.depth.value=Math.max(0,-cam.position.y+2.2);
    const edge=(cam.position.z+1.3)*Math.tan(cam.fov*Math.PI/360)*cam.aspect;
    u.rim.value=Math.max(0,edge-5.55);
    group.position.x=cam.position.x*.8;
    // Rim displacement is outward only. The original bounds still allow vertical culling.
    u.aspect.value=cam.aspect;u.pan.value=cam.position.x;
    u.tide.value=calm?0:time;
    u.sunlight.value=id==="deep"?.8:weather==="night"?.18:weather==="rain"?.68:1;
    return true;
  }
  return {update,uniforms:u};
}
