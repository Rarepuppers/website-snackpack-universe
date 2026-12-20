// Kelp Cove. Distant paint, three-dimensional fronds and tide-lit rock.
import * as T from "./vendor/three.module.min.js";
export function cove(scene,low){
  const u={shelf:{value:null},forest:{value:null},wreck:{value:null},depth:{value:0},aspect:{value:1},
    tide:{value:0},sunlight:{value:1},pan:{value:0},rim:{value:0}};
  const back=new T.Mesh(new T.PlaneGeometry(54,86),new T.ShaderMaterial({
    uniforms:u,
    vertexShader:`varying vec4 clip;
      void main(){clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip;}`,
    fragmentShader:`varying vec4 clip;
    uniform sampler2D shelf,forest,wreck;
    uniform float depth,aspect,tide,sunlight,pan;
    void main(){
      vec2 p=.5+.5*clip.xy/clip.w;
      vec2 scale=vec2(min(.99,aspect*1.85),min(.91,.54/aspect));
      vec2 uv=(p-.5)*scale+.5;
      uv.x+=pan*.009;
      float d=depth+(1.-p.y)*7.-3.5;
      vec3 a=texture2D(shelf,uv+vec2(0.,.038-.005*depth)).rgb;
      vec3 b=texture2D(forest,uv+vec2(0.,.004*(27.-depth))).rgb;
      vec3 c=texture2D(wreck,uv+vec2(0.,.004*(54.-depth))).rgb;
      vec3 rgb=mix(mix(a,b,smoothstep(9.,22.,d)),c,smoothstep(32.,48.,d));
      float x=p.x-.33*p.y;
      float rays=pow(.5+.5*sin(29.*x+.78*sin(tide*.35+9.*x)),5.);
      rgb+=vec3(.05,.065,.04)*rays*sunlight*p.y*(1.-smoothstep(11.,40.,depth));
      rgb*=mix(vec3(.28,.4,.58),vec3(.88,.94,.93),sunlight);
      gl_FragColor=vec4(rgb,1.);
    }`
  }));
  back.position.set(0,-43,-3.15);scene.add(back);
  let ready=0,requested=false;
  function load(){
    requested=true;
    for(const [i,key] of ["shelf","forest","wreck"].entries()){
      const tex=new T.TextureLoader().load(window.LilyCove[i],()=>ready++);
      tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
      tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
      u[key].value=tex;
    }
  }

  // Each blade has a curved spine, raised midrib and a zero-weight holdfast.
  const group=new T.Group();scene.add(group);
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
  const rng=window.LilyhookBay.mulberry32(451);
  function grove(side,y,height,n,deep){
    const pos=[],color=[],bend=[],indices=[];
    // Taper the supporting rock into the side wall below each holdfast.
    for(let layer=0;layer<3;layer++){
      const start=pos.length/3;
      const top=y+.2-layer*.14;
      const length=1.35+.9*Math.sin(y*side+layer);
      for(let row=0;row<5;row++){
        const f=row/4;
        for(let j=0;j<=12;j++){
          const t=j/12;
          const x=4.14+.17*layer+t*3.8+f*f*(1.14+.42*Math.sin(y));
          pos.push(side*x,top-length*f+.08*Math.sin(t*9+layer)+.24*t,-1.09+layer*.11-.69*f*f);
          const k=(1-f*.74)*(1-t*.44)*(1-.13*layer);
          color.push((deep?.39:.35)*k,(deep?.37:.52)*k,(deep?.49:.43)*k);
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
    for(let i=0;i<n;i++){
      const x=side*(4.75+rng()*1.25), z=-1.26+rng()*.23;
      const h=height*(.52+.48*rng()),lean=-side*(.12+rng()*.82);
      if(height>4){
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
  for(const side of [-1,1]){
    for(const d of [10,17,25,33,41,50,60])grove(side,-d, d<18?2.1:d<45?9:2.5,d<18?23:d<45?4:11,d>=45);
  }
  back.visible=group.visible=false;
  return (active,cam,time,weather,calm)=>{
    if(active&&!requested&&window.LilyCove)load();
    back.visible=group.visible=active&&ready===3;
    if(!back.visible)return false;
    u.depth.value=Math.max(0,-cam.position.y+2.2);
    const edge=(cam.position.z+1.3)*Math.tan(cam.fov*Math.PI/360)*cam.aspect;
    u.rim.value=Math.max(0,edge-5.55);
    group.position.x=cam.position.x*.8;
    // Rim displacement is outward only. The original bounds still allow vertical culling.
    u.aspect.value=cam.aspect;u.pan.value=cam.position.x;
    u.tide.value=calm?0:time;
    u.sunlight.value=weather==="night"?.18:weather==="rain"?.68:1;
    return true;
  };
}
