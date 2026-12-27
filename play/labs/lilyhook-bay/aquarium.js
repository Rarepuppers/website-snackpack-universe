import * as T from "./vendor/three.module.min.js";
import paintings from "./assets/rooms.js";

// Small vector plates share the room shader and are decoded only on first use.
function plate(body){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 120 80">'+body+'</svg>';
  return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
}
const tin=plate(`
  <defs><linearGradient id="enamel"><stop stop-color="#753331"/><stop offset=".25" stop-color="#fc7551"/><stop offset=".65" stop-color="#df4631"/><stop offset="1" stop-color="#882321"/></linearGradient></defs>
  <g stroke="#512d27" stroke-width="3">
    <path fill="url(#enamel)" d="M10 22h100v37c0 22-100 22-100 0Z"/>
    <path fill="#ffbc58" d="M7 18h106v8c0 21-106 21-106 0Z"/>
    <ellipse fill="#ffdc89" cx="60" cy="18" rx="53" ry="15"/>
    <ellipse fill="#cd7938" stroke="#fff1b0" cx="60" cy="17" rx="41" ry="10"/>
    <path fill="#fff4cb" d="M45 55q17-20 39 0-22 19-39 0l-10 7V47Z"/>
    <circle cx="72" cy="54" r="1.8"/>
  </g>
  <path stroke="#ffecac" fill="none" stroke-width="2" d="M16 60q4 6 22 8M15 29l11 4"/>
`);
const chart=plate(`
  <g transform="rotate(4 60 40)" stroke-linejoin="round">
    <rect x="6" y="7" width="108" height="70" rx="3" fill="#462218" opacity=".45"/>
    <rect x="5" y="4" width="108" height="69" rx="3" fill="#ffdf96" stroke="#96572f" stroke-width="2"/>
    <path fill="#479996" d="M11 10h96v57H11z"/>
    <path fill="#87ae5a" stroke="#ffebaf" stroke-width="4" d="M12 12h45L45 23 28 24 32 35 12 45ZM106 65H62l9-14 18 2 5-17 12-5ZM49 38l11-10 13 6-7 8Z"/>
    <path d="M24 53Q64 67 83 23" stroke="#fff5cd" fill="none" stroke-width="3" stroke-dasharray="5 4"/>
    <path d="M76 16l14 14m0-14L76 30" stroke="#a8301c" stroke-width="5"/>
    <circle cx="59" cy="6" r="5" fill="#c43f28" stroke="#782c20"/>
  </g>
`);

export const furnishings=[
  {id:"fern",name:"Desk fern",price:40,image:paintings.fern},
  {id:"lamp",name:"Harbour lamp",price:75,image:paintings.lamp},
  {id:"stand",name:"Brass stand",price:100},
  {id:"tin",name:"Bait Tin",price:40,image:tin},
  {id:"chart",name:"Bay Chart",price:60,image:chart},
  {id:"mist",name:"Sea mist backdrop",price:60},
];

export function aquarium(low){
  let current="",texture,active,serial=0;
  const loader=new T.TextureLoader();
  // The plate and hand-built leaves are stationary. Fish, lighting, ripples
  // and the refractive shell are still part of the live tank.
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{mist:{value:0},roundTank:{value:1},plate:{value:null},ratio:{value:.5},aspect:{value:1},night:{value:0},foot:{value:new T.Vector2()}},
    vertexShader:"varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader:`varying vec2 v;
      uniform sampler2D plate;
      uniform float mist,roundTank,ratio,aspect,night;
      uniform vec2 foot;
      void main(){
        vec2 uv=v;
        uv.y=(uv.y-.5)*min(1.,ratio/aspect)+.5;
        uv.x=(uv.x-.5)*min(1.,aspect/ratio)+.5;
        vec3 c=texture2D(plate,uv).rgb;
        float fog=mist*smoothstep(.43,.77,uv.y);
        c=mix(c,mix(vec3(.14,.44,.50),vec3(.03,.13,.22),night),fog*.55);
        vec2 p=vec2((v.x-.5)*aspect,v.y-foot.x)/foot.y;
        float shadow=exp(-dot(p*vec2(1.2,5.),p*vec2(1.2,5.)));
        float contact=exp(-dot(p*vec2(2.3,10.),p*vec2(2.3,10.)));
        c*=1.-.61*shadow-.38*contact;
        // Darker central backdrop keeps the window sill behind the water legible.
        vec2 centre=p-vec2(0.,.97);
        float wet=(1.-smoothstep(.65,.96,length(centre)))*(1.-smoothstep(1.34,1.49,p.y));
        wet*=roundTank;
        c=mix(c, mix(vec3(.017,.22,.23),vec3(.006,.061,.106),night),wet*mix(.87,.64,night));
        c+=roundTank*vec3(.11,.22,.18)*exp(-pow(abs(length(p*vec2(1.,4.))-.65)*6.,2.));
        gl_FragColor=vec4(c*mix(1.04,.9,night),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  backdrop.frustumCulled=false;
  backdrop.renderOrder=-999;
  function garden(id){
    const group=new T.Group();
    const lip=(radius,y,width,color,opacity)=>{
      const m=new T.Mesh(new T.TorusGeometry(radius,width,8,96),new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
      m.position.y=y;m.rotation.x=Math.PI/2;group.add(m);
    };
    if(id==="bowl"){
      lip(1.25,2.04,.026,0xfff9dc,.65);
      lip(1.98,1.268,.018,0xabffed,.72);
      lip(.91,-2.22,.065,0x49776a,.7);
    }
    // Tapered, folded blades form a single double-sided mesh.
    const coords=[],colors=[],indices=[];
    let seed=84;
    const rand=()=>((seed=seed*16807%2147483647)-1)/2147483646;
    for(const side of [-1,1])for(let i=0;i<(low?15:37);i++){
      const x=side*(.45+rand()*.62),z=-.35-rand()*.58;
      const height=.5+rand()*1.95, lean=side*(.24+rand()*.8), width=.045+.11*rand(), phase=rand()*5;
      for(let j=0;j<=10;j++){
        const u=j/10, bend=Math.sin(u*5+phase)*u*.22;
        const mid=x+lean*u+bend;
        const r=width*Math.pow(Math.sin(u*Math.PI),.65);
        for(const k of [-1,0,1]){
          const b=coords.length/3;
          coords.push((id==="bowl"?mid:mid*.82+side*.18)+k*r,-1.99+height*u,z+Math.sin(u*4+phase)*.12+(k===0?r*.65:0));
          const shade=(.35+.65*u)*(k===0?1.25:.9);
          colors.push((i%3?.09:.4)*shade,.64*shade,.24*shade);
          if(j>0&&k!==-1)indices.push(b-4,b-3,b,b-4,b,b-1);
        }
      }
    }
    const foliage=new T.BufferGeometry();
    foliage.setAttribute("position",new T.Float32BufferAttribute(coords,3));
    foliage.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    foliage.setIndex(indices);foliage.computeVertexNormals();
    const plants=new T.Mesh(foliage,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,color:{bowl:0xffffff,galleon:0xf9d477,abyss:0x66aaff,zen:0xccffad}[id]}));
    group.add(plants);
    if(id!=="bowl"){
      plants.position.y=-.12;
      if(id==="abyss")plants.scale.set(.79,1,.8);
      else plants.scale.set(id==="zen"?1.19:1.34,1,1);
      const width=id==="zen"?4.9:5.5;
      const bed=new T.Mesh(id==="abyss"?new T.CylinderGeometry(2,2,.18,48):new T.BoxGeometry(width,.18,id==="zen"?2.3:2.5),
        new T.MeshStandardMaterial({color:id==="abyss"?0x322d58:id==="zen"?0xb1aa91:0xb58c58}));
      bed.position.y=-2.2;
      group.add(bed);
      return group;
    }
    const plinth=new T.Mesh(new T.CylinderGeometry(1.09,1.14,.11,64),new T.MeshStandardMaterial({color:0x493223,roughness:.5}));
    plinth.position.y=-2.28;group.add(plinth);
      lip(1.12,-2.26,.019,0xeebf78,.9);
    const sand=new T.Mesh(new T.SphereGeometry(1,48,20),new T.MeshStandardMaterial({color:0xb19b75,roughness:.95}));
    sand.position.y=-2.05;sand.scale.set(1.18,.17,1.18);group.add(sand);
    return group;
  }
  // Screen-aligned desk pieces sit outside the swimming lane, including during orbit.
  const deskPieces={};
  // Build lightweight materials for idle compilation. Images stay lazy until equipped.
  for(const {id:key,image} of furnishings){
    if(!image)continue;
    const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      transparent:true,depthTest:false,depthWrite:false,
      uniforms:{image:{value:null},place:{value:new T.Vector4()},lamp:{value:Number(key==="lamp")}},
      vertexShader:`varying vec2 v;uniform vec4 place;
      void main(){v=uv;gl_Position=vec4(position.xy*place.zw+place.xy,0.,1.);}`,
      fragmentShader:`varying vec2 v;uniform sampler2D image;uniform float lamp;
      void main(){
        vec4 c=texture2D(image,v);
        vec2 p=(v-vec2(.5,.04))*vec2(4.,29.);
        float shadow=.67*exp(-dot(p,p));
        float aura=lamp*.25*exp(-12.*dot(v-.5,v-.5));
        gl_FragColor=vec4(mix(vec3(1.,.44,.075)*aura/(aura+shadow+.001),c.rgb,c.a),max(c.a,aura+shadow));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    }));
    m.frustumCulled=false;
    m.renderOrder=999;
    m.visible=false;
    deskPieces[key]=m;
  }
  function decorate(items={}){
    const {shape,id}=active;
    for(const [key,m] of Object.entries(deskPieces)){
      if(items[key] && !m.parent){
        const map=loader.load(furnishings.find(f=>f.id===key).image);
        map.colorSpace=T.SRGBColorSpace;
        map.generateMipmaps=false;
        map.minFilter=T.LinearFilter;
        m.material.uniforms.image.value=map;
        active.room.add(m);
      }
      m.visible=!!items[key];
    }
    if(!shape.display){
      const circular=!!shape.floor.r;
      const radius=id==="bowl"?1.48:2.55;
      const base=id==="bowl"?-2.33:id==="zen"?-2.33:-2.57;
      shape.display=new T.Group();
      for(const [offset,height,color] of [[0,.09,0xf5c374],[-.11,.15,0x49261a],[-.2,.045,0xffdc96]]){
        const g=circular?new T.CylinderGeometry(radius,radius,height,64):new T.BoxGeometry(shape.size[0]+.78,height,shape.size[1]+.62);
        const m=new T.Mesh(g,new T.MeshStandardMaterial({color,metalness:.16,roughness:.42}));
        m.position.y=base+offset;shape.display.add(m);shape.procedural.push(m);
      }
      shape.group.add(shape.display);
    }
    shape.display.visible=!!items.stand;
    backdrop.material.uniforms.mist.value=Number(!!items.mist);
    if(shape.liner)shape.liner.material.opacity=items.mist?.95:.81;
  }
  const point=new T.Vector3();
  function painted(id,evening){
    const room=id==="panorama"?"galleon":id;
    return paintings[low?room+"Small":room][Number(evening)];
  }
  // One in-flight decode per plate. Never evict the currently displayed
  // texture, even if an earlier request finishes after a room change.
  const plates=new Map();
  function prime(id,evening){
    const src=painted(id,evening);
    let task=plates.get(src);
    if(task){plates.delete(src);plates.set(src,task);return task;}
    task={};
    plates.set(src,task);
    task.ready=loader.loadAsync(src).then(map=>{
      map.generateMipmaps=false;
      map.minFilter=T.LinearFilter;
      map.colorSpace=T.SRGBColorSpace;
      task.map=map;
      if(plates.get(src)!==task){map.dispose();return null;}
      return map;
    }).catch(()=>{plates.delete(src);return null;});
    return task;
  }
  function trim(){
    for(const [src,entry] of plates){
      if(plates.size<=(low?4:5))break;
      if(entry.map===texture)continue;
      plates.delete(src);
      entry.map?.dispose();
    }
  }
  function light(evening){
    if(!active)return;
    const {id,sun,water,top,old}=active;
    const key=id+evening;

    const u=backdrop.material.uniforms;
    sun.color.set(evening?0xffc17a:0xfff2d6);
    water.opacity=id==="bowl"?.25:.32;
    water.color.set(id==="abyss"?0x243683:id==="zen"?0x438b73:evening?0x258aa5:0x279d9d);
    top.color.set(evening?0x488999:0x9ce1d0);
    if(key===current)return;
    current=key;
    // Keep the previous painting until the new one has decoded. Discard stale loads.
    const ticket=++serial;
    const use=map=>{
      if(ticket!==serial)return;
      if(!map){current="";backdrop.visible=false;old.forEach(o=>{if(o)o.visible=true});return;}
      texture=map;
      u.plate.value=map;
      u.ratio.value=map.image.width/map.image.height;
      u.night.value=Number(evening);
      old.forEach(o=>{if(o)o.visible=false});
      backdrop.visible=true;
      trim();
    };
    const entry=prime(id,evening);
    if(entry.map)use(entry.map);
    else entry.ready.then(use);
  }
  backdrop.visible=false;
  return {
    backdrop,accessory:deskPieces.lamp,prime,light,decorate,
    setup(scene,evening,items){
      active=scene;
      const {room,shape,id}=scene;
      room.add(backdrop);
      if(!shape.planted){
      shape.planted=true;
      const plants=garden(id==="panorama"?"galleon":id);
      if(id==="panorama"){
        plants.scale.x=1.10;
        plants.position.x=-3;
        const right=plants.clone();
        right.position.x=3;right.scale.x=-1.10;
        shape.group.add(right);
      }
      shape.group.add(plants);
      shape.procedural.push(...plants.children);

      if(id==="bowl"){
        const gravel=shape.gravel;
        gravel.scale.setScalar(.82);
        gravel.position.y=-.30;
        const tones=[0xc4af8c,0xeddbbd,0xaa9478,0x827865,0xf6ebd1].map(c=>new T.Color(c));
        for(let i=0;i<gravel.count;i++)gravel.setColorAt(i,tones[i%5]);
        gravel.instanceColor.needsUpdate=true;
      }
      if(id==="zen"||id==="galleon"||id==="panorama"){
        // A translucent frosted back pane keeps the window from competing with fish.
        const liner=new T.Mesh(new T.PlaneGeometry(shape.size[0]-.14,shape.waterY+2.1),
          new T.MeshBasicMaterial({color:id==="zen"?0x236c60:0x145e71,transparent:true,depthWrite:false}));
        liner.position.set(0,(shape.waterY-2.1)/2,-shape.size[1]/2+.07);
        liner.renderOrder=-1;
        shape.group.add(liner);
        shape.procedural.push(liner);
        shape.liner=liner;
      }
      }
      backdrop.material.uniforms.roundTank.value=Number(id==="bowl");
      decorate(items);
      light(evening);
    },
    frame(cam){
      if(!active)return;
      cam.updateMatrixWorld();
      const u=backdrop.material.uniforms;
      u.aspect.value=cam.aspect;
      const bottom=point.set(0,active.id==="bowl"?-2.20:-2.52,0).project(cam).y*.5+.5;
      const wide=active.id==="panorama"||active.id==="galleon";
      const landscape=cam.aspect>1.4;
      const desk=Math.max(landscape?.20:wide&&cam.aspect<.7?.245:.09,bottom-.10);
      for(const [key,piece] of Object.entries(deskPieces)){
        if(!piece.visible)continue;
        if(key==="chart" || key==="tin"){
          const wall=key==="chart";
          const w=Math.min(wall?.24:.16, (wall?.26:.19)/cam.aspect);
          const h=w*cam.aspect/1.5;
          const y=wall ? 1-h-.02 : 2*desk-1+h;
          piece.material.uniforms.place.value.set(wall?1-w-.025:landscape?.63:-.37,y,w,h);
          continue;
        }
        const h=Math.min(.32,cam.aspect*.38);
        const w=h*(key==="lamp"?.94:1.19)/cam.aspect;
        const x=(key==="lamp"?1:-1)*(1-w*.81);
        piece.material.uniforms.place.value.set(x,2*desk-1+h,w,h);
      }
      u.foot.value.set(bottom,point.set(cam.position.x+(active.id==="panorama"?6:active.id==="galleon"?3:2.4),0,0).project(cam).x*.5*cam.aspect);
    }
  };
}
