import {studio} from "./atelier.js";
// All measurements are in jar units. Merge the coloured parts in props.js,
// so even the little books and pastry toppings share one draw per object.
export function install(B,P,{part,box,cyl,sph,cone,ico,leaf,ring}) {
  const oak="#98573d", honey="#e3a85e", ink="#303446", gold="#ffc658", cream="#ffedc5",
    red="#c95245", pine="#286457", rose="#e89493", mint="#83c4a5", indigo="#514275", blue="#529fa9";
  let body,glow;
  function add(id,name,radius,model,options={}) {
    P[id]={name,radius,tags:[],sound:"wood",...options};
    B[id]=(L,G)=>{body=L;glow=G;model();};
  }
  const small={small:true}, tap={action:true}, hang={hang:true}, food={...small,tags:["food"],sound:"soft"};
  const light=(color,y)=>({light:{color,y,power:.7},tags:["light"],sound:"glass"});
  function ball(x,y,z,w,h,d,color,rz=0,shine=false) {
    part(shine?glow:body,sph(1,7,5),color,{x,y,z,sx:w,sy:h,sz:d,rz});
  }
  function slab(x,y,z,w,h,d,color,rz=0,ry=0) {
    part(body,box(w,h,d),color,{x,y,z,rz,ry});
  }
  function drum(x,y,z,r,h,color,rx=0,top=r) {
    part(body,cyl(top,r,h,12),color,{x,y,z,rx});
  }
  const loop=(x,y,z,r,color)=>part(body,ring(r,.005,6,20),color,{x,y,z});
  const sides=[-1,1];
  const sockets=(y,x=.105)=>[[-x,y,0],[x,y,0]];
  function legs(w,h,d) {
    for(const x of sides) for(const z of sides) slab(w*x,h/2,d*z,.031,h,.031,oak);
  }
  function jar(color,top) {
    drum(0,.058,0,.06,.108,color,0,.057);
    drum(0,.119,0,.064,.022,top);
    slab(0,.061,.057,.069,.042,.008,cream);
    ball(0,.061,.063,.015,.015,.004,top);
  }
  function pleats(y,w,d,a,b) {
    for(let i=-3;i<=3;i++) slab(i*w/7,y,0,w/7+.0005,.017,d,i%2?a:b);
  }
  function hanging(length) {drum(0,-length/2,0,.005,length,honey);}
  add("armchair","Velvet chair",.255,()=>{
    legs(.136,.093,.12);
    ball(0,.125,0,.19,.078,.18,red);
    ball(0,.275,-.127,.21,.235,.071,"#b2473d");
    for(const s of sides) {
      ball(s*.18,.192,0,.055,.098,.19,red);
      ball(s*.061,.34,-.061,.014,.014,.011,gold);
    }
    ball(0,.182,.035,.151,.044,.148,"#dd7956");
  },{sockets:[[0,.22,.025]],tags:["seat"]});
  add("lamp","Reading lamp",.138,()=>{
    drum(0,.02,0,.098,.04,oak);
    drum(0,.174,0,.014,.304,honey);
    ball(0,.26,0,.042,.046,.042,gold);
    part(glow,cyl(.073,.126,.155,16),cream,{y:.348});
    drum(0,.425,0,.073,.014,red);
    ball(0,.45,0,.017,.022,.017,gold);
  },light("#ffcf79",.31));
  add("shelf","Bookshelf",.3,()=>{
    slab(0,.27,-.083,.51,.54,.026,oak);
    for(const s of sides) slab(s*.26,.27,0,.033,.54,.215,honey);
    for(const y of [.036,.272,.54]) slab(0,y,0,.558,.03,.217,honey);
    for(let i=0;i<9;i++) {
      const h=.12+.027*(i%4);
      slab((i-4)*.052,.051+h/2,0,.045,h,.136,[pine,red,cream,indigo][i%4]);
      slab((i-4)*.052,.089,.07,.044,.009,.008,gold);
    }
  },{sockets:[...sockets(.288),...sockets(.555)]});
  add("table","Side table",.18,()=>{
    drum(0,.035,0,.11,.053,oak,0,.06); drum(0,.147,0,.028,.195,oak);
    drum(0,.245,0,.177,.038,honey);
  },{sockets:sockets(.264,.078)});
  add("tea","Tea tin",.072,()=>jar(pine,gold),small);
  add("rug","Woven rug",.34,()=>{
    for(const [i,color] of [red,cream,indigo,gold].entries())
      ball(0,.011+i*.003,0,[.34,.307,.283,.076][i],.009,[.225,.19,.17,.06][i],color);
    for(const s of sides) for(let i=-3;i<=3;i++) slab(s*.289,.012,i*.036,.11,.009,.013,cream);
  });
  add("globe","Globe",.14,()=>{
    drum(0,.019,0,.084,.038,oak);drum(0,.084,0,.015,.128,honey);
    loop(0,.188,0,.134,gold);ball(0,.187,0,.112,.112,.112,blue);
    for(const s of sides) ball(s*.045,.185+s*.035,.086,.038,.054,.024,mint,.52);
  },small);
  add("player","Record player",.174,()=>{
    slab(0,.041,0,.285,.082,.225,oak);slab(0,.085,0,.27,.012,.21,honey);
    drum(-.025,.098,0,.093,.014,ink);drum(-.025,.107,0,.034,.007,red);
    drum(.103,.11,-.062,.017,.035,gold);slab(.085,.128,0,.012,.011,.143,cream,0,-.34);
  },{...tap,sound:"ceramic"});
  add("cushion","Star cushion",.105,()=>{
    ball(0,.049,0,.108,.053,.094,blue);ball(0,.101,0,.024,.009,.024,gold);
  },small);
  add("throw","Knitted throw",.13,()=>{
    pleats(.016,.23,.195,cream,red);
    for(let i=-3;i<=3;i++) slab(.033*i,-.012,.095,.034,.07,.019,i%2?cream:red);
  },small);
  add("clock","Mantel clock",.12,()=>{
    slab(0,.019,0,.218,.038,.098,oak);
    drum(0,.119,0,.108,.08,oak,Math.PI/2);drum(0,.119,.043,.087,.014,cream,Math.PI/2);
    slab(0,.146,.057,.01,.065,.01,ink);slab(.018,.128,.058,.054,.011,.011,red,.48);
  },small);
  add("bookends","Bookends",.13,()=>{
    for(const s of sides) {
      slab(s*.088,.052,0,.017,.104,.112,honey);
      slab(s*.064,.01,0,.075,.018,.11,oak);
      ball(s*.087,.116,0,.028,.028,.028,gold);
    }
  },small);
  add("glasses","Reading glasses",.113,()=>{
    for(const s of sides){ loop(.047*s,.045,0,.042,gold);slab(s*.087,.041,-.042,.009,.009,.091,oak); }
    slab(0,.05,0,.028,.009,.01,gold);
  },small);

  add("counter","Shop counter",.32,()=>{
    slab(0,.135,0,.53,.27,.218,mint);
    for(const x of [-.17,0,.17]) slab(x,.137,.111,.139,.197,.014,cream);
    slab(0,.279,0,.58,.04,.267,honey);
    slab(0,.025,0,.56,.05,.246,pine);
  },{sockets:sockets(.3,.143)});
  add("bread","Bread basket",.122,()=>{
    drum(0,.046,0,.081,.081,honey,0,.11);
    for(const s of [-1,0,1]) ball(s*.055,.12,0,.031,.099,.038,s?cream:gold,-s*.29);
  },food);
  add("bell","Shop bell",.088,()=>{
    drum(0,.016,0,.086,.03,oak);ball(0,.042,0,.073,.066,.073,gold);
    drum(0,.119,0,.018,.037,red);
  },{...tap,...small,sound:"glass"});
  add("dough","Soft dough",.081,()=>{
    ball(0,.042,0,.08,.052,.066,cream);ball(-.036,.08,0,.032,.01,.037,"#fff9ec");
  },food);
  add("oven","Tiny oven",.266,()=>{
    slab(0,.167,0,.44,.33,.28,rose);slab(0,.153,.145,.38,.215,.018,ink);
    slab(0,.151,.157,.33,.158,.014,"#743f31");
    slab(0,.052,.21,.4,.029,.19,cream);
    for(const s of sides) drum(s*.141,.3,.15,.024,.025,cream,Math.PI/2);
    slab(0,.299,.166,.143,.017,.028,honey);
  },{...tap,sockets:[[-.092,.069,.205],[.092,.069,.205]]});
  add("flour","Flour jar",.07,()=>jar(cream,blue),small);
  add("butter","Butter",.078,()=>{
    slab(0,.012,0,.135,.024,.098,cream);slab(0,.042,0,.106,.045,.071,"#ffcf42");
  },food);
  add("rack","Cooling rack",.24,()=>{
    legs(.18,.089,.086);
    for(const s of sides) slab(s*.18,.085,0,.023,.02,.22,ink);
    for(let i=-3;i<=3;i++) slab(0,.097,i*.035,.414,.014,.014,ink);
  },{sockets:sockets(.105)});
  add("jam","Berry jam",.07,()=>jar("#a72844",red),food);
  add("stand","Cake stand",.212,()=>{
    drum(0,.03,0,.114,.06,cream,0,.066);drum(0,.104,0,.029,.114,rose);
    drum(0,.168,0,.214,.029,cream);drum(0,.178,0,.213,.009,gold);
  },{sockets:sockets(.183,.096)});
  add("coffee","Coffee pot",.114,()=>{
    drum(0,.097,0,.086,.175,mint,0,.056);drum(0,.19,0,.066,.022,cream);
    ball(0,.211,0,.016,.019,.016,oak);
    loop(.082,.11,0,.05,oak);
    part(body,cyl(.017,.029,.12),mint,{x:-.085,y:.145,rz:.75});
  },{...small,...tap,sound:"ceramic"});
  add("board","Chalkboard",.164,()=>{
    for(const s of sides) slab(s*.113,.187,0,.024,.38,.027,honey);
    slab(0,.219,0,.246,.27,.025,oak);slab(0,.219,.013,.21,.234,.013,"#244b41");
    for(const y of [.166,.205]) slab(0,y,.026,y<.18?.105:.153,.009,.006,cream);
    for(const s of sides) ball(.017*s,.273,.023,.018,.032,.008,rose,-s*.62);
  },tap);
  add("awning","Striped awning",.22,()=>{
    hanging(.45);
    for(let i=-3;i<=3;i++){
      const c=i%2?red:cream;
      part(body,box(.09,.035,.233),c,{x:i*.089,y:-.465,rx:.26});
      ball(i*.089,-.511,.11,.045,.047,.015,c);
    }
  },hang);
  add("basket","Picnic basket",.141,()=>{
    loop(0,.135,0,.092,oak); slab(0,.064,0,.228,.126,.14,honey);
    slab(0,.105,0,.236,.031,.15,red);
  },small);
  add("cloth","Striped cloth",.218,()=>pleats(.017,.356,.252,rose,cream));
  add("loaf","Golden loaf",.091,()=>{
    ball(0,.051,0,.096,.061,.065,"#d98332");
    for(const x of [-.041,0,.041]) ball(x,.099,0,.009,.01,.035,cream,.21);
  },food);
  add("tart","Jam tart",.087,()=>{
    drum(0,.022,0,.068,.04,honey,0,.085);
    drum(0,.044,0,.073,.009,"#b7254a");
    for(const s of sides) slab(0,.052,0,.128,.009,.011,cream,0,s*.74);
  },food);

  function roots(c) {
    for(let i=-2;i<=2;i++){
      ball(i*.072,.075,0,.047,.127,.068,indigo,-i*.36);
      ball(i*.079,.174-Math.abs(i)*.018,0,.033,.062,.038,c,-i*.36,true);
    }
  }
  add("roots","Glowing roots",.235,()=>roots("#75efd0"),light("#78f3d0",.18));
  add("aurora","Aurora roots",.225,()=>{
    for (const s of sides) part(glow,cone(.045,.231),rose,{x:s*.082,y:.125,rz:-.22*s});
    roots("#b689ff");
  },light("#b689ff",.18));
  add("ladder","Rope ladder",.106,()=>{
    for (const s of sides) drum(s*.078,-.37,0,.007,.74,cream);
    for(let i=0;i<8;i++) slab(0,-.053-i*.095,0,.197,.022,.023,oak);
  },hang);
  add("perch","Moss perch",.15,()=>{
    drum(0,.252,0,.055,.504,oak,0,.031);
    slab(0,.494,0,.272,.036,.094,honey);ball(.06,.523,0,.072,.03,.055,pine);
  },{sockets:[[-.068,.52,0]]});
  add("paper","Paper lantern",.092,()=>{
    hanging(.32);ball(0,-.41,0,.098,.126,.098,rose,0,true);
    for(const y of [-.28,-.533]) drum(0,y,0,.042,.024,oak);
    drum(0,-.579,0,.013,.083,gold);
  },{...hang,...light("#ff9973",-.41)});
  add("bridge","Footbridge",.3,()=>{
    for(let i=-5;i<=5;i++) {
      const y=.121-i*i*.004;
      slab(.05*i,y,0,.048,.037,.213,i%2?honey:oak,-i*.13);
      if(i%2) for(const s of sides) drum(.05*i,y+.05,s*.087,.011,.126,red);
    }
    for(const s of sides) for(const j of sides)
      slab(s*.132,.178,j*.087,.282,.019,.021,red,-s*.354);
  });
  add("door","Acorn door",.144,()=>{
    slab(0,.114,0,.22,.224,.056,oak);ball(0,.22,0,.11,.11,.03,oak);
    for(let i=-2;i<=2;i++) slab(i*.037,.126,.029,.034,.25-i*i*.011,.022,pine);
    ball(.051,.119,.054,.018,.018,.018,gold);
  });
  add("fairy","Fairy lights",.19,()=>{
    for(let i=-4;i<=4;i++) {
      const y=-.21+i*i*.012;
      slab(i*.067,y,0,.077,.009,.01,oak,i*.32);
      ball(i*.067,y-.03,0,.022,.028,.022,i%2?cream:mint,0,true);
    }
  },{...hang,...light("#ffde93",-.19)});
  add("chime","Wind chime",.12,()=>{
    hanging(.21);part(body,cone(.105,.082),pine,{y:-.239});
    for(let i=-2;i<=2;i++) drum(i*.036,-.38,0,.011,.203+i*.028,gold);
  },{...hang,...tap,sound:"glass"});
  add("geode","Geode",.113,()=>{
    part(body,ico(.114,1),indigo,{y:.086,sy:.85});
    part(body,ico(.088,1),"#937fd8",{y:.092,z:.041,sz:.79});
    for(const s of [-1,0,1]) part(glow,ico(.033,0),cream,{x:s*.04,y:.089,z:.103,sy:1.65});
  },tap);
  add("star","Star lantern",.123,()=>{
    hanging(.25);
    for (let i=0;i<5;i++){
      const a=i*1.257;
      part(glow,cone(.063,.125,5),gold,{x:.066*Math.sin(a),y:-.36+.066*Math.cos(a),rz:-a});
    }
  },{...hang,...light("#ffd27d",-.36)});
  add("frame","Moon frame",.16,()=>{
    loop(0,.152,0,.148,gold);slab(0,.012,0,.22,.024,.134,indigo);
    for(let i=0;i<7;i++) ball(-.119+.068*Math.cos(i*.57),.14+.099*Math.sin(i*.57),.005,.022,.024,.017,cream);
  });
  add("hotel","Bug hotel",.16,()=>{
    slab(0,.142,0,.252,.274,.138,oak);
    for(const s of sides) slab(s*.081,.31,0,.208,.025,.2,red,-s*.53);
    for(let i=-1;i<=1;i++) for(let j=0;j<3;j++){
      drum(i*.069,.069+j*.075,.074,.033,.024,honey,Math.PI/2);
      drum(i*.069,.069+j*.075,.088,.018,.01,ink,Math.PI/2);
    }
  });
  add("bark","Bark chips",.154,()=>{
    for(let i=0;i<10;i++) slab(Math.cos(i*2.4)*.097,.019+i*.002,Math.sin(i*2.4)*.08,.089,.029,.032,i%2?honey:oak,0,i*.39);
  });
  add("leaves","Leaf pile",.16,()=>{
    for(let i=0;i<13;i++) leaf(body,[gold,oak,red][i%3],.082,.036,{x:.077*Math.cos(i),z:.072*Math.sin(i),y:.02+i*.004,ry:i,rx:.34});
  });
  add("birdbath","Birdbath",.164,()=>{
    drum(0,.11,0,.086,.222,cream,0,.045);drum(0,.246,0,.074,.076,cream,0,.164);
    drum(0,.286,0,.149,.009,blue);
  });
  add("seed_dish","Seed dish",.093,()=>{
    drum(0,.024,0,.064,.046,rose,0,.092);
    for(let i=0;i<12;i++) ball(.058*Math.cos(i),.05,.052*Math.sin(i),.014,.011,.023,i%2?honey:gold,i);
  },food);

  // Distinct silhouettes share a small botanical toolkit.
  const garden = {
    lavender:["Lavender",.31,"#ac81e7",5], violet:["Violets",.124,"#754dc6",5],
    daisy:["Daisies",.204,cream,3], orchid:["Orchid",.294,"#ed85c5",2],
    poppy:["Poppy",.216,"#eb4738",2], rose:["Rose",.244,"#d82d5f",3],
    moonflower:["Moonflower",.25,"#e4eeff",1],
  };
  for(const [id,[name,h,c,count]] of Object.entries(garden)) add(id,name,.125,()=>{
    for(let i=0;i<count;i++){
      const a=i*2.4,x=count===1?0:.066*Math.cos(a),z=count===1?0:.061*Math.sin(a),y=h*(1-.13*(i%3));
      drum(x,y/2,z,.005,y,pine);
      leaf(body,"#6c9c4d",.068,.023,{x:x+.021,y:y*.52,z,ry:1.5,rx:-.76});
      if(id==="lavender") {
        for(let k=0;k<5;k++) ball(x,y-k*.02,z,.014+k*.002,.016,.015,k%2?c:indigo);
      } else {
        const n=id==="daisy"?9:id==="orchid"?4:6,r=count===1?.053:count===5?.021:.031;
        for(let j=0;j<n;j++) {
          const b=6.283*j/n;
          ball(x+Math.cos(b)*r,y+Math.sin(b)*r,z,r*.72,r,r*.49,c,-b);
        }
        ball(x,y,z+.013,r*.68,r*.68,r*.57,id==="poppy"?ink:gold);
      }
    }
  },{tags:["plant"],sound:"leaf"});
  const foliage = {
    ivy:["Potted ivy",8,.091,.035,pine],pilea:["Pilea",6,.102,.072,mint],
    fittonia:["Fittonia",7,.094,.047,"#bb6265"],clover:["Clover",12,.058,.04,"#79b95e"],
    thyme:["Thyme",14,.069,.021,"#7b9442"],mint:["Mint",7,.119,.046,"#80cb73"],
    basil:["Basil",5,.151,.064,"#518643"],rosette:["Rosette",11,.072,.028,"#87b3a2"],
    maidenhair:["Maidenhair",10,.176,.028,"#70b446"],
  };
  for(const [id,[name,n,h,w,c]] of Object.entries(foliage)) add(id,name,.137,()=>{
    const pot=id==="ivy"||id==="basil"||id==="pilea";
    const y=pot?.088:.012;
    if(pot) drum(0,.046,0,.063,.091,id==="ivy"?honey:rose,0,.089);
    for(let i=0;i<n;i++){
      const a=i*2.4,d=h*(.44+(i%3)*.12);
      leaf(body,i%3?c:pine,h,w,{x:Math.sin(a)*d,z:Math.cos(a)*d,y:y+d,ry:a,rx:-.64});
      if(id==="fittonia") leaf(body,rose,h*.91,.006,{x:Math.sin(a)*d,z:Math.cos(a)*d,y:y+d+.01,ry:a,rx:-.64});
    }
  },{tags:["plant"],sound:"leaf",small:id==="ivy"});
  P.mint.small=true;
  const plant={tags:["plant"],sound:"leaf"};
  add("cactus","Cactus",.14,()=>{
    drum(0,.052,0,.078,.104,red,0,.102);
    ball(0,.21,0,.053,.165,.056,pine);
    for(const s of sides) ball(.066*s,.207+.036*s,0,.038,.083,.039,mint,-s*.48);
    ball(0,.381,0,.03,.022,.032,rose);
  },plant);
  add("moss_cap","Moss caps",.125,()=>{
    for(const s of [-1,0,1]){
      const h=.15+s*.048;
      drum(s*.077,h/2,0,.014,h,cream);ball(s*.077,h,0,.052,.038,.047,mint);
    }
  },plant);
  add("bush","Berry bush",.159,()=>{
    for(let i=0;i<6;i++){
      const x=.092*Math.sin(i),z=.082*Math.cos(i);
      ball(x,.109,z,.083,.103,.08,pine);ball(x,.187,z+.036,.024,.024,.024,red);
    }
  },plant);
  add("birch","Birch",.19,()=>{
    drum(0,.295,0,.041,.59,cream,0,.025);
    for(let i=0;i<7;i++) slab(i%2?.013:-.013,.041+i*.058,.033,.037,.016,.011,ink);
    ball(0,.57,0,.176,.239,.149,"#b3be44");
  },plant);
  add("bonsai","Bonsai",.21,()=>{
    drum(0,.046,0,.116,.09,blue,0,.144);
    for(const s of sides) {
      part(body,cyl(.018,.037,.231),oak,{x:s*.052,y:.172,rz:-s*.47});
      ball(s*.106,.284+s*.025,0,.13,.068,.109,pine);
    }
    ball(0,.358,0,.134,.066,.115,"#689f52");
  },plant);
  // Bank and canopy. The two fork tips and the ledge are real snap points.
  function twig(x,y,z,h,r,a,c=oak){
    part(body,cyl(r*.74,r,h,9),c,{x,y,z,rz:a});
  }
  function sprig(x,y,z,n=4){
    for(let i=0;i<n;i++){
      const a=i*2.4;
      ball(x+.029*Math.sin(a),y+i*.013,z+.024*Math.cos(a),.024,.052,.016,i%2?"#acd658":"#44955b",Math.sin(a)*1.1);
    }
  }
  add("branch","Forked branch",.184,()=>{
    twig(0,.091,0,.21,.045,.13);
    for(const s of sides){
      twig(.066*s,.228,0,.205,.029,-.78*s);
      drum(.137*s,.304,0,.025,.014,honey);
      sprig(s*.09,.21,.032);
    }
  },{sockets:sockets(.313,.137)});
  add("boulder","Shaded ledge",.23,()=>{
    for(const s of sides)part(body,ico(.102,1),"#685e61",{x:.117*s,y:.058,sz:1.22});
    part(body,ico(.15,1),"#a09c83",{y:.15,sx:1.67,sy:.48,sz:1.16});
    for(let i=0;i<9;i++)ball(.12*Math.sin(i),.185,.09*Math.cos(i),.055,.023,.045,i%2?"#769d43":"#90b04c");
  },{sockets:sockets(.22)});
  add("pod","Seed pod",.081,()=>{
    for(const s of sides)ball(.034*s,.084,0,.044,.1,.068,"#ba6838",-.28*s);
    for(let i=0;i<4;i++)ball(0,.068+i*.031,.056,.021,.022,.017,gold);
    sprig(0,.192,0,3);
  },{...plant,...tap});
  add("curlfern","Fiddlehead",.119,()=>{
    for(const s of sides){
      twig(.04*s,.14,0,.29,.009,0,pine);
      for(let i=0;i<8;i++)ball(s*(.04+.024*(i%2?1:-1)),.066+.026*i,0,.019,.049,.024,i%2?"#87bd41":"#4b9849",s*(i%2?-.89:.89));
      loop(.077*s,.284,0,.037,"#93c842");
      ball(.077*s,.284,0,.019,.019,.014,"#c9d951");
    }
  },plant);
  add("litter","Leaf litter",.164,()=>{
    for(let i=0;i<15;i++)part(body,sph(1,7,4),[red,honey,"#c27c39","#858936"][i%4],
      {x:.112*Math.sin(i*2.4),z:.084*Math.cos(i*2.4),y:.014+.006*(i%4),sx:.066,sy:.011,sz:.033,ry:i,rz:.14});
  },tap);
  function hollow(arc){
    for(let i=-5;i<=5;i++){
      const y=.083+(arc?.127*(1-i*i/25):0);
      part(body,ring(.066,.022,6,10),Math.abs(i)===5?honey:i%2?oak:"#744030",{x:i*.032,y,ry:Math.PI/2});
    }
    sprig(.074,arc?.242:.163,.023);
  }
  add("barktube","Hollow bark",.19,()=>hollow(false),tap);
  add("driftwood","Driftwood arch",.198,()=>hollow(true),{sockets:[[0,.3,0]]});
  const afloat={tags:["float","plant"],sound:"leaf"};
  add("duckweed","Duckweed",.113,()=>{
    for(let i=1;i<23;i++)ball(.021*Math.sqrt(i)*Math.sin(i*2.4),.008,.021*Math.sqrt(i)*Math.cos(i*2.4),.021,.007,.018,i%2?"#c2d956":"#65ab50");
  },afloat);
  add("watermint","Water mint",.102,()=>{
    for(let i=-1;i<=1;i++){
      twig(.049*i,.1,0,.21,.005,0,pine);
      sprig(.049*i,.092,0,6);
      for(let j=0;j<8;j++)ball(.049*i+.021*Math.sin(j),.21,.02*Math.cos(j),.016,.021,.016,j%2?"#e8b8ee":"#af74c1");
    }
  },plant);
  add("cattail","Cattails",.113,()=>{
    for(let i=-1;i<=1;i++){
      const h=.35+i*.069;
      twig(.052*i,h/2,0,h,.006,0,pine);
      ball(.052*i,h,0,.023,.084,.022,oak);
      for(const s of sides)ball(.052*i+.028*s,.115,.02,.016,.149,.014,"#7da83f",-.29*s);
    }
  },plant);
  add("halflog","Floating log",.195,()=>{
    twig(0,0,0,.345,.082,Math.PI/2);
    for(const s of sides)twig(s*.174,0,0,.008,.055,Math.PI/2,honey);
    sprig(.081,.081,0);
  },{tags:["float"],sockets:[[-.061,.076,0]]});
  add("waterbloom","Water blossom",.118,()=>{
    ball(0,.003,0,.119,.009,.11,pine);
    for(let i=0;i<12;i++)part(body,sph(1,8,6),i%2?rose:"#ffdee2",{x:.045*Math.sin(i*2.4),z:.045*Math.cos(i*2.4),y:.048,ry:i*2.4,rx:.93,sx:.026,sy:.067,sz:.023});
    ball(0,.075,0,.037,.032,.034,gold);
  },afloat);
  add("planter","Window planter",.185,()=>{
    slab(0,.17,-.06,.304,.31,.02,blue);
    for(const i of [-1,0,1])slab(i*.144,.17,-.04,.017,.32,.02,cream);
    slab(0,.061,.02,.34,.113,.14,red);
    slab(0,.12,.02,.36,.022,.15,honey);
    for(let i=-2;i<=2;i++){sprig(i*.064,.147,.024);ball(i*.064,.214,.03,.031,.028,.023,i%2?gold:rose);}
  },plant);
  add("pressframe","Pressed flower",.108,()=>{
    slab(0,.117,0,.194,.234,.038,oak);
    slab(0,.117,.021,.168,.201,.008,cream);
    sprig(0,.079,.034);
    for(let i=0;i<6;i++)ball(.027*Math.cos(i),.157+.027*Math.sin(i),.039,.018,.023,.008,rose,i);
    ball(0,.157,.046,.018,.019,.007,gold);
  },small);
  add("dryer","Herb rack",.225,()=>{
    for(const s of sides)twig(.198*s,.179,0,.358,.018,0);
    twig(0,.351,0,.457,.019,Math.PI/2,honey);
    for(let i=-1;i<=1;i++){twig(i*.114,.296,0,.11,.006,0,cream);sprig(i*.114,.181,0,7);}
    slab(0,.032,0,.46,.063,.197,oak);
  },{sockets:sockets(.065)});
  add("teapot","Tiny teapot",.175,()=>{
    ball(0,.091,0,.114,.096,.093,blue);
    loop(.102,.119,0,.057,gold);
    twig(-.112,.127,0,.131,.028,.91,blue);
    drum(0,.174,0,.068,.023,cream);
    ball(0,.199,0,.021,.021,.021,gold);
    for(let i=-2;i<=2;i++)ball(.031*i,.094,.093-.006*i*i,.009,.009,.009,cream);
  },{sockets:[[0,.222,0]]});

  // Bank, Hollow and windowsill sets. All surfaces use the shared AO bake.
  const petal=(a,x,y,z,length,width,angle,color)=>{
    leaf(body,color,length,width,{x:x+Math.sin(a)*length*.72,y,z:z+Math.cos(a)*length*.72,ry:a,rx:angle});
  };
  const daisyHead=(x,y,z,r,c)=>{
    for(let i=0;i<9;i++)petal(.698*i,x,y,z,r,.46*r,-.23,i%2?c:cream);
    ball(x,y+.009,z,r*.62,.014,r*.62,"#f4a122");
  };
  add("buttons","Button moss",.145,()=>{
    for(let i=0;i<29;i++){
      const a=i*2.4,d=.019*Math.sqrt(i),x=Math.sin(a)*d,z=Math.cos(a)*d;
      const y=.085-d*.55;
      ball(x,.017,z,.042,y,.041,["#599348","#89ad39","#b4c746"][i%3]);
      if(i%4===0)ball(x,y+.019,z,.009,.013,.009,"#dee768");
    }
  },{...plant,small:true});
  add("marigold","Marsh marigold",.155,()=>{
    for(let i=0;i<8;i++)petal(i*.785,0,.047,0,.082,.043,-.36,i%2?pine:"#689634");
    for(let i=-1;i<=1;i++){
      const y=.235-Math.abs(i)*.064;
      twig(i*.056,y/2,i*.035,y,.006,0,pine);
      daisyHead(i*.056,y,i*.035,.036,"#ffc430");
    }
  },plant);
  add("acorn","Acorn shelter",.175,()=>{
    drum(0,.091,0,.133,.17,honey,0,.151);
    ball(0,.06,.117,.072,.088,.034,"#40281f");
    for(let i=0;i<=10;i++)ball(.08*Math.cos(i*.314),.059+.092*Math.sin(i*.314),.128,.017,.016,.02,oak);
    ball(0,.188,0,.174,.075,.174,"#69412c");
    for(let j=0;j<2;j++)for(let i=0;i<17;i++){
      const a=i*.37+j*.16;
      ball(.151*Math.sin(a),.178+j*.033,.151*Math.cos(a),.028,.025,.028,i%2?oak:"#ad6442");
    }
    twig(0,.267,0,.086,.019,-.36,oak);
    petal(1.3,0,.278,0,.071,.028,-.25,"#91b640");
  },{});
  add("gauge","Water gauge",.075,()=>{
    slab(0,.234,0,.085,.468,.044,oak);
    slab(0,.24,.023,.065,.438,.006,cream);
    for(let i=0;i<17;i++)slab(-.012,.041+.024*i,.028,i%4?.023:.048,.006,.004,i%4?ink:red);
    ball(0,.478,0,.059,.032,.046,gold);
    loop(0,.524,0,.027,honey);
  });
  add("sedge","Ribbon sedge",.183,()=>{
    for(let i=0;i<18;i++){
      const a=i*2.4,d=.026+.004*i,h=.115+.039*(i%3);
      const x=Math.sin(a)*d,z=Math.cos(a)*d;
      leaf(body,i%3?"#74ad65":pine,h,.017,{x,y:h*.87,z,ry:a,rx:-1.33+.15*(i%4)});
      if(i%4===0)ball(x,h*1.78,z,.012,.045,.012,cream,-.21);
    }
  },plant);
  add("arch","Pumice arch",.246,()=>{
    for(let i=0;i<=10;i++){
      const a=i*Math.PI/10,x=.164*Math.cos(a),y=.037+.248*Math.sin(a);
      ball(x,y,0,.074,.077,.093,["#a59182","#88716a","#b9a98f"][i%3],a);
      for(let n=0;n<3;n++)ball(x+.027*(n-1),y+.024*Math.sin(i+n),.083,.012,.009,.006,"#66574f");
      if(i>=3&&i<8)ball(x,y+.057,0,.065,.03,.085,"#77984a");
    }
  },{sound:"stone"});
  add("skiff","Sunken skiff",.25,()=>{
    for(let i=-6;i<=6;i++){
      const w=.088-.00165*i*i;
      slab(i*.035,.008,0,.034,.022,w*2,oak);
      for(const side of sides){
        const h=side<0?.063:.022;
        slab(i*.035,h*.5,w*side,.039,h,.016,i%2?"#48898a":"#629e99");
        slab(i*.035,h,w*side,.038,.012,.02,honey);
      }
      if(Math.abs(i)===3)slab(i*.035,.05,0,.051,.014,.152,honey);
    }
    twig(-.115,.105,-.025,.214,.008,.31,oak);
    slab(-.118,.184,-.025,.085,.045,.01,red,.31);
  },{tags:["float"]});
  add("buoy","Brass buoy",.112,()=>{
    drum(0,.03,0,.109,.057,pine,0,.087);
    drum(0,.065,0,.081,.021,gold);
    ball(0,.141,0,.065,.08,.065,"#fff3a8",0,true);
    for(const s of sides)twig(s*.067,.139,0,.143,.007,0,honey);
    drum(0,.218,0,.082,.038,honey,0,.031);loop(0,.266,0,.03,gold);
  },{...light("#ffb44b",.14),tags:["light","float"]});
  add("rockrose","Rock rose",.132,()=>{
    for(let i=0;i<17;i++)petal(i*2.4,0,.037+i*.003,0,.073-i*.002,.029,-.3-i*.038,i%3?"#88b69b":pine);
    twig(0,.12,0,.208,.006,.09,pine);
    daisyHead(-.009,.219,0,.044,"#ee839a");
  },{...plant,small:true});
  add("halfpot","Terracotta pot",.146,()=>{
    drum(0,.064,0,.094,.121,"#bb573c",0,.131);
    drum(0,.128,0,.141,.038,"#dd784d");
    drum(0,.148,0,.118,.008,"#56392e");
    for(let i=0;i<23;i++)ball(.138*Math.sin(i*.273),.129,.138*Math.cos(i*.273),.009,.01,.009,cream);
  },{sockets:[[0,.151,0]],sound:"ceramic"});
  add("drawer","Specimen drawer",.207,()=>{
    slab(0,.11,0,.344,.21,.184,oak);
    for(let i=0;i<3;i++){
      slab(0,.044+i*.066,.094,.323,.054,.016,honey);
      slab(0,.044+i*.066,.106,.112,.035,.01,cream);
      ball(0,.044+i*.066,.12,.019,.013,.016,gold);
    }
    slab(0,.222,0,.369,.019,.21,honey);
    slab(0,.236,0,.233,.008,.15,cream,0,.14);
    for(let i=-2;i<=2;i++)ball(i*.033,.243,0,.016,.006,.039,i%2?pine:"#89ae50");
  },tap);
  add("sundial","Pocket sundial",.132,()=>{
    drum(0,.024,0,.126,.048,pine,0,.114);
    drum(0,.055,0,.128,.015,gold);
    drum(0,.065,0,.11,.008,cream);
    for(let i=0;i<16;i++)slab(.094*Math.sin(i*.393),.071,.094*Math.cos(i*.393),.006,.005,i%4?.015:.03,ink,0,i*.393);
    for(let i=0;i<9;i++)slab(.014*i-.056,.07+.006*i,0,.015,.012*i+.004,.013,oak);
    ball(0,.08,0,.016,.017,.016,gold);
  },{...small,sound:"stone"});
  studio({add,ball,slab,drum,loop,legs,jar,petal,daisyHead,food,plant,small});
}
