// Historical Round Bowl prototype. Current game and review builds share aquarium.js.
import * as T from "../vendor/three.module.min.js";

export function study(images) {
  let pick=0,apply=()=>{},loaded=0;
  const panel=document.createElement("nav");
  panel.id="room-picker";
  panel.setAttribute("aria-label","Room comparison");
  panel.style.cssText="position:absolute;top:calc(var(--safe-top) + 60px);display:flex;left:50%;transform:translateX(-50%);border-radius:22px;padding:4px;background:#103b42;pointer-events:auto;white-space:nowrap";
  document.querySelector("#tank-ui").append(panel);
  document.querySelector("#tank-switch").hidden=true;
  document.querySelector("#tank-back").hidden=true;
  document.head.insertAdjacentHTML("beforeend",`<style>
    #room-picker button{background:transparent;border-radius:19px;color:#fff4e3;font-size:14px;font-weight:800;padding:8px 12px;border:0}
    #room-picker button[aria-pressed=true]{color:#133c40;background:#ffda88}
    #tray{position:fixed;z-index:7;bottom:0;left:50%;transform:translateX(-50%);width:min(100%,480px);background:#fff6e7;border-radius:20px 20px 0 0;padding:8px 10px calc(10px + var(--safe-bottom));box-shadow:0 -4px 20px #00323a30}
    #tray div{display:flex;gap:5px}
    #tray button{flex:1;border-radius:12px;background:#ede0c8;color:#214449;font-size:13px;min-height:38px}
    #tray button[aria-pressed=true],#tray #save-edit{color:white;background:#156d70}
    #tray button:disabled{opacity:.45}
    #tray .shelf{overflow-x:auto;padding:6px 0}
    #tray .shelf button{flex:0 0 92px;line-height:1.1;padding:4px;font-size:12px}
    #tray img{display:block;margin:auto;width:60px;height:42px;object-fit:contain}
    @media(orientation:landscape){#tray{width:24%;left:0;transform:none}#tray button{font-size:11px;padding:3px}}
    #tank-hint{font-size:13px}
    .tank-actions{gap:5px!important;padding:0 6px!important}
    .tank-actions button{font-size:clamp(11px,3.4vw,15px)!important;padding:11px 9px!important}
    body.relax #room-picker{display:none}
    @media(orientation:landscape){#room-picker{top:5px!important}#tank-hint{display:none!important}}
  </style>`);
  const textures=images.map(src=>{
    const map=new T.TextureLoader().load(src,()=>{if(++loaded===2)panel.dataset.ready="true";apply();});
    map.colorSpace=T.SRGBColorSpace;
    return map;
  });
  for(const [i,label] of ["Original","Sunroom","Book nook"].entries()){
    const button=document.createElement("button");
    button.textContent=label;
    button.setAttribute("aria-pressed",String(i===0));
    button.onclick=()=>{
      pick=i;
      for(const b of panel.children)b.setAttribute("aria-pressed",String(b===button));
      apply();
    };
    panel.append(button);
  }

  // The plate and hand-built leaves are stationary. Fish, lighting, ripples
  // and the refractive shell are still part of the live tank.
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{plate:{value:textures[0]},aspect:{value:1},night:{value:0},foot:{value:new T.Vector2()}},
    vertexShader:"varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader:`varying vec2 v;
      uniform sampler2D plate;
      uniform float aspect,night;
      uniform vec2 foot;
      void main(){
        vec2 uv=v;
        uv.y=(uv.y-.5)*min(1.,.5625/aspect)+.5;
        uv.x=(uv.x-.5)*min(1.,aspect/.5625)+.5;
        vec3 c=texture2D(plate,uv).rgb;
        vec2 p=vec2((v.x-.5)*aspect,v.y-foot.x)/foot.y;
        float shadow=exp(-dot(p*vec2(1.2,5.),p*vec2(1.2,5.)));
        float contact=exp(-dot(p*vec2(2.3,10.),p*vec2(2.3,10.)));
        c*=1.-.61*shadow-.38*contact;
        // Darker central backdrop keeps the window sill behind the water legible.
        vec2 centre=p-vec2(0.,.97);
        float wet=(1.-smoothstep(.65,.96,length(centre)))*(1.-smoothstep(1.34,1.49,p.y));
        c=mix(c, mix(vec3(.017,.22,.23),vec3(.006,.061,.106),night),wet*mix(.87,.64,night));
        c+=vec3(.11,.22,.18)*exp(-pow(abs(length(p*vec2(1.,4.))-.65)*6.,2.));
        gl_FragColor=vec4(c*mix(1.04,.9,night),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  backdrop.frustumCulled=false;
  backdrop.renderOrder=-999;
  const group=new T.Group();
  const lip=(radius,y,width,color,opacity)=>{
    const m=new T.Mesh(new T.TorusGeometry(radius,width,8,96),new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
    m.position.y=y;m.rotation.x=Math.PI/2;group.add(m);
  };
  lip(1.25,2.04,.026,0xfff9dc,.65);
  lip(1.98,1.268,.018,0xabffed,.72);
  lip(.91,-2.22,.065,0x49776a,.7);
  // Tapered, folded blades form a single double-sided mesh.
  const coords=[],colors=[],indices=[];
  let seed=84;
  const rand=()=>((seed=seed*16807%2147483647)-1)/2147483646;
  for(const side of [-1,1])for(let i=0;i<37;i++){
    const x=side*(.45+rand()*.62),z=-.35-rand()*.58;
    const height=.5+rand()*1.95, lean=side*(.24+rand()*.8), width=.045+.11*rand(), phase=rand()*5;
    for(let j=0;j<=10;j++){
      const u=j/10, bend=Math.sin(u*5+phase)*u*.22;
      const mid=x+lean*u+bend;
      const r=width*Math.pow(Math.sin(u*Math.PI),.65);
      for(const k of [-1,0,1]){
        const b=coords.length/3;
        coords.push(mid+k*r,-1.99+height*u,z+Math.sin(u*4+phase)*.12+(k===0?r*.65:0));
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
  group.add(new T.Mesh(foliage,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})));
  const plinth=new T.Mesh(new T.CylinderGeometry(1.09,1.14,.11,64),new T.MeshStandardMaterial({color:0x493223,roughness:.5}));
  plinth.position.y=-2.28;group.add(plinth);
  lip(1.12,-2.26,.019,0xeebf78,.9);
  const sand=new T.Mesh(new T.SphereGeometry(1,48,20),new T.MeshStandardMaterial({color:0xb19b75,roughness:.95}));
  sand.position.y=-2.05;sand.scale.set(1.18,.17,1.18);group.add(sand);
  const point=new T.Vector3();
  return {
    setup({room,shape,old,sun,water,top}){
      room.add(backdrop);
      shape.group.add(group);
      const original=new T.Color(0x9fe0da);
      const gravel=shape.gravel, base=gravel.instanceColor.array.slice();
      apply=()=>{
        old.forEach(o=>{if(o)o.visible=!pick});
        backdrop.visible=group.visible=!!pick;
        backdrop.material.uniforms.plate.value=textures[pick-1]||textures[0];
        backdrop.material.uniforms.night.value=Number(pick===2);
        sun.color.set(pick===2?0xffc17a:pick?0xfff2d6:0xffe0b0);
        water.opacity=pick?.31:.12;
        water.color.set(pick===2?0x258aa5:pick?0x279d9d:0x6cc3c0);
        top.color.copy(original);
        if(pick)top.color.set(pick===2?0x488999:0x9ce1d0);
        gravel.scale.setScalar(pick?.82:1);
        gravel.position.y=pick?-.30:0;
        if(pick)for(let i=0;i<gravel.count;i++)gravel.setColorAt(i,new T.Color([0xc4af8c,0xeddbbd,0xaa9478,0x827865,0xf6ebd1][i%5]));
        else gravel.instanceColor.array.set(base);
        gravel.instanceColor.needsUpdate=true;
      };
      apply();
    },
    frame(cam){
      if(!pick)return;
      cam.updateMatrixWorld();
      const uniforms=backdrop.material.uniforms;
      uniforms.aspect.value=cam.aspect;
      const bottom=point.set(0,-2.20,0).project(cam).y*.5+.5;
      uniforms.foot.value.set(bottom,point.set(2.4,0,0).project(cam).x*.5*cam.aspect);
    }
  };
}

// Reversible editing in the review sandbox. Save affects this session only.
export function decorateBowl({BB,save,R}){
  const tank=save.tanks.bowl;
  let slot=0, draft=tank.deco.slice();
  const history=[];
  const tray=document.createElement("section"),actions=document.querySelector(".tank-actions");
  tray.id="tray";
  document.body.appendChild(tray);
  actions.hidden=true;
  const render=()=>R.setTank("bowl",tank.fish,draft);
  const end=commit=>{
    if(commit)tank.deco=draft;
    else R.setTank("bowl",tank.fish,tank.deco);
    actions.hidden=false;tray.remove();
    window.removeEventListener("keydown",escape,true);
  };
  const escape=e=>{if(e.key==="Escape"){e.stopImmediatePropagation();end(false)}};
  window.addEventListener("keydown",escape,true);
  function draw(){
    const scroll=tray.querySelector(".shelf")?.scrollLeft||0;
    tray.innerHTML=`<div class="places-row">${["Left","Right","Back"].map((n,i)=>`<button data-anchor="${i}" aria-pressed="${i===slot}">${n}</button>`).join("")}</div>
      <div class="shelf"><button data-item="">Empty</button>${BB.DECOS.filter(d=>save.decos[d.id]).map(d=>`<button data-item="${d.id}" aria-pressed="${draft[slot]===d.id}"><img alt="" src="${R.thumb(d.id,false)}">${d.name}</button>`).join("")}</div>
      <div><button id="cancel-edit">Cancel</button><button id="undo-edit" ${history.length?"":"disabled"}>Undo</button><button id="save-edit">Save</button></div>`;
    tray.querySelector(".shelf").scrollLeft=scroll;
    tray.querySelectorAll("[data-anchor]").forEach(b=>b.onclick=()=>{slot=+b.dataset.anchor;draw()});
    tray.querySelectorAll("[data-item]").forEach(b=>b.onclick=()=>{
      const item=b.dataset.item||null;
      if(item===draft[slot])return;
      history.push(draft.slice());
      const other=item?draft.indexOf(item):-1;
      if(other>=0)draft[other]=draft[slot];
      draft[slot]=item;
      render();draw();
    });
    tray.querySelector("#undo-edit").onclick=()=>{draft=history.pop();render();draw()};
    tray.querySelector("#save-edit").onclick=()=>end(true);
    tray.querySelector("#cancel-edit").onclick=()=>end(false);
  }
  draw();
}
