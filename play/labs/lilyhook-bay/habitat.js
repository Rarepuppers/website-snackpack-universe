// Sculpt each shelf in local coordinates and bake it into one indexed draw.
// All scenery lives behind the swimming lane. No contact or economy hooks.
import * as T from "./vendor/three.module.min.js";

export function habitat(scene,low){
  const round=new T.SphereGeometry(1,low?6:9,low?4:6);
  const block=new T.BoxGeometry(2,2,2);
  const clay=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,emissive:0x123537,emissiveIntensity:.44});
  function sculpt(build){
    const pos=[],norm=[],rgb=[],idx=[];
    function part(x,y,z,w,h,d,color,roll=0,box=false){
      const geo=box?block:round, base=pos.length/3;
      const c=new T.Color(color), v=new T.Vector3(), axis=new T.Vector3(0,0,1);
      for(let i=0;i<geo.attributes.position.count;i++){
        v.fromBufferAttribute(geo.attributes.position,i);
        const shade=.76+.24*v.y;
        pos.push(...v.set(v.x*w,v.y*h,v.z*d).applyAxisAngle(axis,roll).add(new T.Vector3(x,y,z)).toArray());
        v.fromBufferAttribute(geo.attributes.normal,i);
        norm.push(...v.set(v.x/w,v.y/h,v.z/d).normalize().applyAxisAngle(axis,roll).toArray());
        rgb.push(c.r*shade,c.g*shade,c.b*shade);
      }
      for(const n of geo.index.array)idx.push(base+n);
    }
    build(part);
    const g=new T.BufferGeometry();
    for(const [name,arr] of [["position",pos],["normal",norm],["color",rgb]])g.setAttribute(name,new T.Float32BufferAttribute(arr,3));
    g.setIndex(idx);
    return new T.Mesh(g,clay);
  }

  const shelves=new T.Group();
  scene.add(shelves);
  let location;
  function populate(id){
    if(location===id)return;
    location=id;
    for(const s of shelves.children)s.geometry.dispose();
    shelves.clear();
    const sea=id==="kelp",deep=id==="deep",garden=id==="lantern";
    const stone=deep?"#514d72":garden?"#677977":"#457574";
    const leaf=deep?"#9486be":sea?"#669a56":garden?"#5e957b":"#80a952";
    const rand=window.LilyhookBay.mulberry32(window.LilyhookBay.hashSeed(id));
    for(let i=0;i<10;i++){
      const bank=sculpt(p=>{
        // Coordinates point into the screen from the left bank.
        p(-1,-.7,0,2.55,.99,.47,stone,.14);
        p(-.7,-.14,.08,2.16,.33,.48,deep?"#79748d":"#c8a977",.05);
        for(let k=0;k<4;k++)p(-1.7+k*.63,.08,.17,.54,.12+rand()*.39,.31,stone,rand()-.5);
        if(i===8 && !sea){
          // A dark recess and a scalloped stone arch.
          p(0,.85,-.1,1.18,1.04,.22,"#183945");
          for(let k=0;k<7;k++){
            const a=k*Math.PI/6;
            p(1.19*Math.cos(a),.35+1.42*Math.sin(a),.15,.52,.44,.39,stone,a);
          }
        }else if((sea||deep)&&i===7){
          // Planks and a silted-in sea chest, with no pickup sparkle.
          if(sea){
            p(.84,.28,.57,.48,.26,.2,"#975536",-.1,true);
            p(.87,.53,.57,.49,.19,.2,"#be7851",-.1);
            for(const x of [.54,1.13])p(x,.37,.78,.046,.31,.035,"#e0b466",-.1,true);
            p(.84,.4,.82,.09,.07,.03,"#f1d69b",-.1,true);
          }
          for(let k=-2;k<=2;k++)p(k*.66,.59,.1,.12,.7+rand()*.6,.14,"#745954",-k*.19,true);
          for(let k=0;k<3;k++)p(-.12,.14+k*.29,.27,1.48,.11,.09,k===1?"#ac7656":"#865f46",.08,true);
          p(-.5,1.55,0,.1,1.6,.1,"#6b5146",.3,true);
          p(-.76,2.4,0,.96,.07,.08,"#996e50",-.23,true);
        }else{
          for(let k=0;k<(low?3:6);k++){
            const h=(.25+rand()*.55)*(sea?2.2:deep?.66:1.1);
            const x=-1.4+k*.24;
            p(x,h+.13,.16,.11,h,.1,k%2?leaf:deep?"#587aaa":"#317766",.54-k*.21);
            if(garden||deep)p(x-(.54-k*.21)*h,h*2+.07,.15,.15,.12,.12,garden?"#f29598":"#80cbcf");
          }
          if(!low && !sea && !deep && i<4){
            for(let j=0;j<4;j++){
              const x=-.48+j*.35, h=1+rand();
              p(x,h,.03,.038,h,.04,leaf,.07);
              p(x-.16,h*2,.03,.36,.09,.18,"#93bc71",.09);
              if(garden)p(x-.16,h*2+.13,.05,.125,.16,.12,"#ec98ab");
            }
          }
          if(sea && i===5){
            // Branching sea fan.
            for(let k=-2;k<=2;k++){
              p(.28+.16*k,.69,.24,.075,.67,.06,"#dc826a",-k*.27);
              p(.28+.32*k,1.18,.24,.23,.06,.06,"#f1aa83",k*.37);
            }
          }else if(i%3===0){
            for(let k=-2;k<=2;k++)p(.76+k*.07,.25,.39,.08,.23,.08,"#f7cca6",-k*.31);
          }else if(sea && i===4){
            for(const sign of [-1,1]){
              p(.68+sign*.37,.41,.38,.15,.12,.08,"#db7753",sign*.5);
              p(.68+sign*.12,.39,.49,.046,.065,.04,"#24363c");
            }
            p(.68,.27,.38,.32,.2,.15,"#ce6a49");
          }else if(!sea&&!deep){
            p(.62,.2,.37,.32,.1,.09,"#c9946b");
            p(.56,.33,.38,.18,.18,.14,"#936b54");
            p(.56,.33,.52,.09,.09,.03,"#ecc485");
          }
        }
        if(!low)for(let k=0;k<7;k++)p(rand()*2.8-1.5,rand()*.1,.51,.12,.065,.09,k%2?stone:"#ebc69c");
      });
      bank.position.set(i%2?4.22:-4.22,-4-i*6,-2.14);
      // Mirror the bank without hiding front details.
      bank.scale.x=i%2?-1:1;
      shelves.add(bank);
    }
  }

  let creature,kind;
  function visitor(name){
    return sculpt(p=>{
      const ink="#183e50",ivory="#ffe0ac";
      if(name==="hammerhead" || name==="pup"){
        const hammer=name==="hammerhead",blue=hammer?"#43788b":"#75a8b3";
        p(0,0,0,1.17,.32,.31,blue);
        p(.1,-.118,.048,1.03,.217,.279,"#e0f3e6");
        p(-.98,.03,0,.55,.16,.12,blue,-.06);
        p(-1.46,.29,0,.105,.49,.07,blue,.66);
        p(-1.43,-.14,0,.103,.33,.066,blue,-.78);
        p(-.19,.35,0,.15,.39,.075,blue,.44);
        for(const sign of [-1,1])p(.05,-.23,.24*sign,.43,.085,.15,blue,.52);
        if(hammer){
          p(.93,.035,0,.205,.151,1.03,blue);
          for(const sign of [-1,1])p(.98,.04,sign*.89,.23,.147,.17,"#6596a0");
        }
        for(const sign of [-1,1]){
          const x=hammer?1.02:.79,z=(hammer?.99:.2)*sign;
          p(x,.052,z,.071,.076,.064,ink);
          p(x+.018,.071,z+.052*sign,.019,.022,.016,"#fffdfa");
          for(let j=0;j<3;j++)p(.38+j*.069,.01,.28*sign,.013,.081,.014,"#416975",-.21);
        }
      }else if(name==="maris"){
        const skin="#c37d5d",hair="#413785";
        // Curled indigo hair, gold rain cape and waterproof mail pouch.
        for(let j=-2;j<=2;j++)p(j*.22,.38-.07*j*j,-.2,.32,.4,.22,hair);
        p(0,-.47,0,.32,.42,.25,"#19a99c");
        p(-.23,-.78,0,.18,.34,.15,"#25ae98",-.94);
        for(const sign of [-1,1])p(-.6,-.88+sign*.13,0,.3,.12,.09,"#7ee5ca",-.56*sign);
        p(0,-.2,.08,.45,.39,.28,"#ffbc34");
        p(0,.41,.07,.5,.48,.43,skin);
        p(-.19,.77,.28,.4,.17,.18,hair,.26);
        p(.29,.72,.28,.29,.14,.17,hair,-.54);
        for(let k=0;k<5;k++)p(-.38+.09*Math.cos(k*1.257),.69+.09*Math.sin(k*1.257),.45,.065,.07,.04,"#ffe399");
        p(-.38,.69,.51,.065,.07,.04,"#fb8256");
        for(const sign of [-1,1]){
          p(sign*.19,.4,.47,.054,.074,.05,ink);
          p(sign*.19,.43,.52,.015,.015,.01,"#ffffff");
          p(sign*.28,.29,.42,.065,.038,.02,"#ff9280");
          p(sign*.36,-.19,.26,.12,.2,.1,skin,-sign*.44);
        }
        p(.02,.23,.47,.06,.035,.02,ink);
        p(0,-.24,.4,.22,.14,.035,ivory,0,true);
        p(0,-.23,.44,.045,.045,.02,"#e65c4f");
      }else if(name==="squid"){
        p(0,.65,0,.44,.86,.28,"#b77592",-.12);
        for(const side of [-1,1])p(side*.36,1,0,.18,.4,.09,"#de9a94",side*.58);
        for(let k=-2;k<=2;k++)p(k*.18,-.48,0,.075,.61+(k%2)*.12,.06,"#e2aa90",k*.22);
        for(const side of [-1,1])p(side*.19,.21,.26,.075,.1,.05,ink);
      }else if(name==="newt"){
        for(let i=0;i<7;i++)p(-.45-i*.18,.29*Math.sin(i*.53),0,.24,.2-i*.023,.13,"#608c79",-.22);
        p(0,0,0,.72,.26,.18,"#79a075");
        p(.63,.02,0,.36,.27,.22,"#99ae6d");
        for(const x of [-.43,.39])p(x,-.24,.12,.09,.25,.08,ivory,-.65);
        p(.76,.1,.2,.055,.055,.04,ink);
      }else if(name==="cleaner"){
        // Two shrimp on a coral ledge, white feelers waving for customers.
        p(0,-.52,-.1,1.05,.3,.34,"#6f8f86");
        for(let i=-3;i<=3;i++)p(i*.26,-.27,-.06,.16,.15,.2,i%2?"#ffb699":"#e08273");
        for(const [x,y,s] of [[-.05,.02,1],[.62,-.02,.6]]){
          for(let i=0;i<6;i++){
            const u=x-i*.15*s,v=y+.17*s*Math.sin(.5+i*.55);
            p(u,v,.1,.13*s,.14*s-i*.011*s,.1*s,"#d63b32");
            p(u,v+.1*s,.12,.125*s,.045*s,.09*s,ivory);
          }
          for(let i=0;i<4;i++)p(x-.05*s-i*.12*s,y-.12*s,.16,.014,.12*s,.02,"#f3a08c",-.3);
          for(const lean of [.25,.75])p(x+(.09+.36*Math.cos(lean))*s,y+(.12+.36*Math.sin(lean))*s,.12,.36*s,.014,.014,"#ffffff",lean);
          p(x+.09*s,y+.13*s,.21,.032*s,.036*s,.03,ink);
        }
      }else if(name==="shrimp"){
        for(let i=0;i<6;i++)p(.45-i*.25,.32*Math.sin(i*.82),0,.24,.28-i*.024,.16,i%2?ivory:"#cf826b");
        for(let i=0;i<4;i++)p(.35-i*.19,-.19,.09,.026,.21,.04,"#ecbc94",-.53);
        p(.56,.08,.16,.06,.06,.05,ink);
        p(.98,.32,0,.65,.018,.02,ivory,.46);
      }else{
        const blob=name==="blobfish", skin=blob?"#cf9090":"#47748c";
        p(-.88,0,0,.46,.18,.1,skin,.4);
        p(-.88,0,0,.46,.18,.1,skin,-.4);
        p(0,0,0,.97,.65,.4,skin);
        p(-.25,-.22,.38,.42,.17,.07,blob?"#a66076":"#4c97a5",.34);
        p(.46,.12,.36,.14,.14,.08,ivory);
        p(.47,.12,.42,.087,.087,.05,ink);
        p(.75,-.2,.24,.23,.036,.08,ink,.1);
        if(blob)p(.86,0,.18,.23,.18,.21,"#e5a798");
        else{
          for(let i=0;i<12;i++)p(.42+.55*Math.cos(i*.27),.56+.69*Math.sin(i*.27),0,.09,.105,.05,skin);
          p(.97,.54,.02,.17,.18,.12,"#b6e2bb");
        }
      }
    });
  }
  // A single foreground mesh marks a resting place. Reuse it across casts.
  let shelter,style;
  function restingPlace(kind){
    return sculpt(p=>{
      // The ledge continues into the near bank, behind the collision lane.
      for(let i=0;i<6;i++){
        const x=.35+i*.68;
        p(x,-.64-.08*i,-.22,.96,.43+.07*i,.28,i%2?"#526140":"#486055",-.13);
        p(x,-.38-.025*i,-.14,.89,.18,.22,kind==="sand"?"#d4ae72":"#879445",-.08);
        for(let j=0;j<3;j++)p(x+.18*j,-.29-.08*j,-.02,.16,.09,.07,j===1?"#b3ac69":"#728553");
      }
      if(kind==="cave"){
        // Dark recess behind the fish. The near rim overlaps its tail only
        // when it slips behind the lip. Local +X always points into the bank.
        // Carry the rock face out of frame, tapering into the shelf below.
        for(let i=0;i<7;i++){
          const x=.66+i*.39;
          p(x,-.78-i*.28,-.63,.69,.78+i*.23,.38,i%2?"#396066":"#36596b",-.22);
          p(x,-.52-i*.21,-.24,.48,.33+i*.12,.19,i%2?"#54777a":"#446875",.35);
          if(i>1)p(x,.13+i*.14,-.61,.57,.34+i*.14,.23,i%2?"#4c787a":"#356570",.1);
        }
        p(.12,.03,-.97,.79,.54,.19,"#102d43");
        for(let i=0;i<=10;i++){
          const t=i*Math.PI/10;
          p(.12+.71*Math.cos(t),.015+.47*Math.sin(t),-.72,
            .21,.16+i%3*.025,.13,i%2?"#507678":"#3f6471",t-.8);
        }
        p(.41,.06,-.025,.55,.37,.095,"#365963");
        p(.46,.24,.05,.58,.16,.085,"#679787",.08);
        for(let i=0;i<6;i++){
          const x=.14+i*.15;
          p(x,.41,.04,.05,.12+i%3*.05,.04,i%2?"#ec967d":"#efad71",.21*Math.sin(i));
          p(x-.58,-.225,.04,.16,.095,.08,i%2?"#aea679":"#638b89");
        }
      }else if(kind==="grass" || kind==="stickleback" || kind==="dace"){
        for(let i=-3;i<=3;i++){
          const len=.42+.15*Math.cos(i*4);
          p(i*.12,-.11+.06*Math.cos(i*3),0,.083,len,.06,i%2?"#629445":"#93b95e",-.13*i);
          p(i*.12-.02,-.1,.055,.018,len*.8,.018,"#bdda78",-.13*i);
        }
      }else if(kind==="sand"){
        for(let i=-3;i<=3;i++)p(i*.125,-.15+.055*Math.sin(i*1.4),0,.216,.22,.09,i%2?"#eac28b":"#ffda95");
        for(let i=0;i<13;i++)p(.55*Math.cos(i*5),-.18+.12*Math.sin(i*4),.09,.034,.02,.016,"#fff1b4");
      }else if(["clown","butterfly","tang","hawkfish","parrotfish"].includes(kind)){
        for(let i=-5;i<=5;i++){
          const h=.27+.12*Math.sin(i*4);
          p(i*.13,0,0,.079,h,.055,"#d77578",-.09*i);
          p(i*.13+h*Math.sin(.09*i),h*.94,.03,.097,.092,.09,"#ffb699");
        }
      }else{
        p(0,0,0,.83,.58,.28,"#576460");
        if(kind==="goby")p(.16,-.17,.24,.48,.38,.13,"#173a40");
        for(let i=-2;i<=2;i++)p(i*.32,.33-.066*i*i,.21,.25,.2,.15,i%2?"#99a076":"#88958a");
      }
    });
  }
  return function update(water,g,time,calm,live){
    const a=g?.tactic,spot=g?.bank,peek=a?.side!=null;
    if(shelter)shelter.visible=false;
    if(peek || spot){
      const key=peek?a.kind:spot.id;
      if(style!==key){
        if(shelter){scene.remove(shelter);shelter.geometry.dispose();}
        style=key;shelter=restingPlace(key);scene.add(shelter);
      }
      shelter.visible=true;
      if(peek){
        const size=a.len||1;
        shelter.scale.set(a.side*size,size,1);
        shelter.position.set(a.x+a.side*size*(key==="cave"?.19:key==="sand"?.46:.35),-a.d,-.36);
      }else{
        shelter.scale.set(Math.sign(spot.x)*1.23,1.23,1.23);
        shelter.position.set(spot.x,-spot.d-.38,-1.32);
      }
    }
    shelves.visible=!live;
    populate(water.id);
    const encounter=g?.sighting;
    if(creature)creature.visible=false;
    if(!encounter)return;
    if(kind!==encounter.kind){
      if(creature){scene.remove(creature);creature.geometry.dispose();}
      kind=encounter.kind;creature=visitor(kind);scene.add(creature);
    }
    creature.visible=true;
    const t=calm?0:time;
    creature.position.set(2.35*encounter.side+.42*Math.sin(t*.84),-encounter.depth+.23*Math.sin(t*1.3),-1.05);
    creature.rotation.z=.1*Math.sin(t*1.42);
    if(kind==="cleaner"){creature.position.y=-encounter.depth;creature.rotation.z=.025*Math.sin(t*2.2);}
    creature.scale.x=-encounter.side;
    if(kind==="hammerhead" || kind==="pup"){
      const size=kind==="pup"?.67:1;
      creature.scale.set(-encounter.side*size,size,size);
      // Begin the crossing when the camera reaches the animal, even on deep lines.
      const approach=(encounter.depth-g.start)/g.dropSpeed;
      creature.position.x=encounter.side*(calm?1.35:Math.max(-5.6,Math.min(4,1.65-(g.t-approach)*1.45)));
      creature.rotation.y=kind==="hammerhead"?.68*encounter.side:0;
      creature.rotation.x=kind==="hammerhead"?.77:0;
    }
    if(kind==="maris"){
      // Animation state stays in the renderer and does not touch replay data.
      if(creature.userData.cast!==g){
        creature.userData={cast:g,seen:null};
      }
      const state=creature.userData;
      const distance=Math.abs(g.hook.d-encounter.depth);
      if(state.seen===null && distance<3)state.seen=time;
      if(state.seen===null && !calm)creature.position.x+=encounter.side*Math.max(0,distance-3)*.68;
      if(state.seen!==null){
        const age=time-state.seen, dash=Math.max(0,age-.52);
        creature.visible=age<1.85;
        if(!calm){
          creature.position.x+=encounter.side*dash*dash*5;
          creature.position.y+=dash*.95+.16*Math.sin(age*6);
          creature.rotation.z=-encounter.side*Math.min(.98,dash*2.6);
        }
      }
    }
    return creature.visible ? creature : null;
  };
}
