import {routes} from "./seed-post.js";

// Small, merged vertex-colour meshes in the same units as the base tray.
export function seedModels(B,defs,{part,box,cyl,sph,ring}){
  const twig="#895237",honey="#e7ac50",paper="#fff2ca",green="#579659",mint="#9ed772",blue="#47b9ca",pink="#fa805a",ink="#473041";
  const make=(list,glow)=>{
    const add=(g,c,x,y,z,opts={})=>part(list,g,c,{x,y,z,...opts});
    const block=(w,h,d,c,x,y,z,rz=0)=>add(box(w,h,d),c,x,y,z,{rz});
    const disk=(r,h,c,y,x=0,z=0)=>add(cyl(r,r*.91,h),c,x,y,z);
    const oval=(w,h,d,c,x,y,z,rz=0,ry=0)=>add(sph(1,7,5),c,x,y,z,{sx:w,sy:h,sz:d,rz,ry});
    const rim=(r,y,c,x=0,z=0,up=false)=>add(ring(r,.007,6,22),c,x,y,z,{rx:up?0:1.57});
    const foot=()=>{disk(.098,.022,twig,.011);disk(.08,.012,honey,.028)};
    const stick=(x,h,z=0)=>block(.018,h,.018,twig,x,h/2,z);
    const star=(x,y,z,r,c)=>{for(let i=0;i<5;i++){
      const t=i*1.257;
      oval(r*.23,r*.58,.012,c,x-Math.sin(t)*r*.46,y+Math.cos(t)*r*.46,z,t);
    }};
    return {
      plant(n,form){
        const c=[blue,honey,pink,"#9d84ed"][n];
        disk(.012,.265,green,.14);
        for(const sign of [-1,1]){
          oval(.028,.105,.022,sign>0?green:mint,sign*.055,.095,0,-sign*.65);
          oval(.026,.066,.018,mint,sign*.038,.18,0,-sign*.76);
        }
        if(form<0){oval(.038,.056,.038,c,0,.26,0);return;}
        if(n===0){
          if(form)block(.125,.014,.014,green,.06,.267,0);
          const x=form?.12:0,y=form?.223:.29;
          add(cyl(form?.035:.088,form?.088:.035,.086),c,x,y,0);
          rim(.086,y+(form?-.043:.043),paper,x);
          if(form)oval(.018,.032,.018,honey,x,.169,0);
          else disk(.07,.008,"#a6ecff",.334);
        }else if(n===1){
          for(let i=0;i<6;i++){
            const w=(6-i)*(form?.024:.008);
            block(w,.023,.024,i%2?paper:honey,w/2,.18+i*.022,0);
          }
          oval(.022,.045,.018,pink,0,.337,0);
        }else if(n===2){
          if(form){
            add(cyl(.043,.115,.099,10),paper,0,.27,0);
            rim(.115,.22,pink);
          }else star(0,.263,0,.116,pink);
          oval(.036,.036,.036,honey,0,form?.208:.26,.014);
        }else{
          for(let i=-3;i<=3;i++){
            const a=i*(form?.38:.12),x=Math.sin(a)*.122;
            oval(.012,.099,.012,i%2?c:blue,x,.228+.07*Math.cos(a),0,-a);
            oval(.015,.019,.015,paper,x+.091*Math.sin(a),.228+.16*Math.cos(a),0);
          }
        }
      },
      leafplate(){foot();add(cyl(.137,.09,.03),green,0,.045,0);rim(.132,.06,mint);disk(.101,.006,blue,.061);},
      twigpost(){foot();stick(0,.23);block(.2,.12,.13,twig,0,.235,0);block(.155,.075,.01,paper,0,.233,.07);block(.11,.012,.01,ink,0,.25,.079);block(.02,.142,.02,pink,.108,.29,0);block(.063,.038,.018,pink,.13,.35,0);},
      spiraltile(){disk(.116,.025,"#ce8960",.013);for(let i=0;i<30;i++)oval(.011,.006,.011,paper,.003*i*Math.cos(i*.39),.027,.003*i*Math.sin(i*.39));},
      pennant(){foot();stick(0,.35);for(let i=0;i<4;i++)block(.033,.1-i*.02,.01,i%2?paper:pink,.017+i*.032,.28+i*.01,0);},
      corkboat(){for(let i=-2;i<=2;i++)block(.25,.045,.045,i%2?honey:twig,0,.025,i*.045);stick(0,.214);block(.106,.095,.012,paper,.054,.15,0);block(.106,.02,.015,pink,.054,.155,0);},
      splitdock(){for(let i=-2;i<=2;i++)block(.046,.029,.25,i%2?honey:twig,.05*i,.099,0);for(const x of [-.106,.106])for(const z of [-.108,.108]){stick(x,.16,z);rim(.015,.14,paper,x,z);}},
      mooring(){foot();rim(.081,.105,honey,0,0,true);block(.032,.07,.03,twig,0,.035,0);},
      foldmap(){for(let i=-1;i<=1;i++){block(.086,.169,.012,i?paper:"#fae4a7",i*.084,.088,0);oval(.01,.01,.01,pink,i*.084,.088+i*.03,.01);}block(.215,.011,.009,blue,0,.083,.008,.34);},
      startin(){disk(.094,.132,blue,.07);disk(.101,.024,honey,.145);star(0,.077,.097,.049,paper);for(let i=-2;i<=2;i++)oval(.008,.008,.009,ink,.038*i,.144,.101-.007*i*i);},
      coolingsill(){for(const x of [-.12,.12])stick(x,.15);block(.31,.027,.169,paper,0,.149,0);for(let i=-3;i<=3;i++)block(.014,.013,.14,twig,.038*i,.168,0);},
      blind(){for(const x of [-.14,.14])stick(x,.355);block(.33,.024,.024,twig,0,.36,0);for(let i=-3;i<=3;i++){block(.04,.168,.012,i%2?pink:paper,i*.04,.262,0);oval(.02,.02,.008,i%2?pink:paper,i*.04,.18,0);}},
      crumblight(){foot();part(glow,cyl(.063,.08,.12),"#ffd577",{y:.09});disk(.086,.022,honey,.16);rim(.041,.194,twig,0,0,true);star(0,.09,.077,.036,twig);},
      claydish(){disk(.128,.045,"#c66643",.025);for(let i=1;i<=4;i++)rim(.029*i,.052,i===4?paper:honey);disk(.02,.011,blue,.052);},
      cottonkite(){foot();stick(0,.29);block(.155,.155,.015,pink,0,.284,0,.785);block(.012,.22,.012,paper,0,.284,.012);block(.222,.012,.012,honey,0,.284,.012);for(let i=0;i<3;i++)oval(.029,.014,.012,blue,0,.065+i*.045,0);},
      rainchain(){foot();stick(-.071,.451);block(.145,.018,.02,twig,0,.444,0);for(let i=0;i<6;i++)rim(.039,.401-i*.061,i%2?blue:honey,.04,0,true);},
      cloudtile(){block(.245,.025,.21,blue,0,.014,0);for(let i=-1;i<=1;i++)oval(.048,.012,i?.045:.07,paper,i*.05,.034,0);for(let i=-2;i<=2;i++)block(.043,.01,.024,"#356b97",.044*i,.031,.075+.012*Math.sin(i*2));}
    };
  };
  for(const [n,r] of routes.entries())r.pieces.forEach((id,i)=>{
    const tags=i===0?["plant"]:id==="corkboat"?["float"]:id==="crumblight"?["light"]:[];
    defs[id]={name:r.names[i],tags,radius:[.18,.17,.19,.15,.17][i],sound:i?"wood":"leaf"};
    if(id==="crumblight")defs[id].light={color:"#ffb442",y:.1,power:.75};
    if(id==="coolingsill")defs[id].sockets=[[0,.176,0]];
    if(i)B[id]=(l,g)=>make(l,g)[id]();
    else{
      B[id]=(l,g)=>make(l,g).plant(n,-1);
      for(const form of [0,1])B[id+form]=(l,g)=>make(l,g).plant(n,form);
    }
  });
}
