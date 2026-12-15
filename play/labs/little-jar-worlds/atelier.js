// Each small kit unlocks in its home and joins the shared studio.
export const kits=[
  "", "",
  "pencil inkpot letter candlehour easel stool desk globeplant starflower snowbell",
  "honey lavenderbud brothcap chocolate lemon apple pear pumpkin carrot cherry honeytoast lavendertea berrycake soup picnicbasket shortbread cocoa jamroll lemonade pie sandwich seedbar muffin pearjam sundae",
  "nightcap lanternberry foxglove campion coralcap moonstone cairn fossil",
  "lotus iris rush papyrus horsetail shell clam coral neststone fountain pier lifering raft",
  "agave aloe barrel prickly lithops yucca sandstone spire dune tent well windmill archrock",
  "bamboo birdfern hibiscus bellvine nestbox hammock waterfall lookout ladderpole windsock"
].map(s=>s?s.split(" "):[]);
export const dishes=[
  ["Honey toast","honeytoast","loaf","honey"],["Lavender tea","lavendertea","lavenderbud","lemon"],
  ["Berry cake","berrycake","dough","berry_bowl"],["Mushroom soup","soup","brothcap","carrot"],
  ["Picnic basket","picnicbasket","loaf","apple"],["Shortbread","shortbread","dough","butter"],
  ["Hot cocoa","cocoa","chocolate","mug"],["Jam roll","jamroll","loaf","jam"],
  ["Lemonade","lemonade","lemon","honey"],["Pumpkin pie","pie","pumpkin","dough"],
  ["Garden sandwich","sandwich","loaf","carrot"],["Honey seed bar","seedbar","seed_dish","honey"],
  ["Cherry muffin","muffin","cherry","dough"],["Pear preserve","pearjam","pear","honey"],
  ["Berry sundae","sundae","berry_bowl","chocolate"]
];
export function studio({add,ball,slab,drum,loop,legs,jar,petal,daisyHead,food,plant,small}){
  const wood="#935239",maple="#e5a660",cream="#fff0cc",leaf="#42875b",jade="#328988",
    sun="#ffc046",red="#e85045",pink="#fa8ca4",sky="#72cdda",night="#394361",stone="#aa8c7d";
  const pair=[-1,1], round=(x,y,z,r,c)=>ball(x,y,z,r,r,r,c);
  const cir=(n,r,fn)=>{for(let i=0;i<n;i++){const a=i*2*Math.PI/n;fn(Math.sin(a)*r,Math.cos(a)*r,i,a)}};
  const plate=()=>drum(0,.009,0,.073,.017,cream,0,.084);
  const berries=(y,c,n=5)=>cir(n,.034,(x,z)=>round(x,y,z,.018,c));
  const toast=y=>slab(0,y,0,.115,.023,.095,maple);
  const cup=(c,top)=>{drum(0,.046,0,.047,.088,c,0,.062);drum(0,.091,0,.055,.005,top);loop(.061,.054,0,.029,c)};
  const leafTop=y=>ball(.017,y,0,.033,.011,.015,leaf,.43);
  add("honey","Wild honey",.07,()=>jar(sun,wood),food);
  add("lavenderbud","Lavender buds",.07,()=>{drum(0,.026,0,.037,.05,jade,0,.063);berries(.054,"#946bb6");round(0,.061,0,.025,"#bc9cdc")},food);
  add("brothcap","Soup mushroom",.063,()=>{drum(0,.032,0,.025,.063,cream);ball(0,.069,0,.06,.037,.06,wood)},food);
  add("chocolate","Chocolate bar",.08,()=>{slab(0,.012,0,.103,.024,.141,wood);for(const x of pair)for(let i=-1;i<=1;i++)slab(x*.025,.03,i*.046,.046,.015,.042,"#592d29")},food);
  add("lemon","Lemon",.07,()=>{ball(0,.04,0,.063,.04,.04,sun);leafTop(.083)},food);
  add("apple","Apple",.063,()=>{for(const x of pair)ball(.018*x,.047,0,.04,.047,.05,red);drum(0,.098,0,.006,.034,wood);leafTop(.114)},food);
  add("pear","Pear",.06,()=>{round(0,.051,0,.052,"#baca47");ball(0,.091,0,.034,.046,.034,"#c5d55c");leafTop(.14)},food);
  add("pumpkin","Pumpkin",.08,()=>{cir(7,.035,(x,z)=>ball(x,.051,z,.036,.05,.036,"#e47828"));drum(0,.102,0,.012,.042,leaf)},food);
  add("carrot","Carrot",.06,()=>{drum(0,.063,0,.006,.124,"#f37b39",0,.041);for(const x of pair)ball(x*.014,.14,0,.014,.041,.015,leaf,-x*.48)},food);
  add("cherry","Cherries",.07,()=>{for(const x of pair){round(x*.032,.033,0,.032,"#aa2140");slab(x*.016,.078,0,.005,.075,.005,leaf,x*.44)}leafTop(.113)},food);
  const cooks=[
    ()=>{plate();toast(.03);slab(0,.046,0,.083,.008,.068,sun);slab(.01,.055,0,.037,.012,.032,cream)},
    ()=>{cup("#a984ca",maple);leafTop(.099)},
    ()=>{plate();drum(0,.055,0,.067,.073,pink);drum(0,.094,0,.071,.015,cream);berries(.115,red)},
    ()=>{drum(0,.04,0,.041,.078,jade,0,.08);drum(0,.08,0,.074,.005,maple);berries(.085,cream,3);leafTop(.093)},
    ()=>{slab(0,.041,0,.14,.082,.106,wood);loop(0,.093,0,.065,maple);for(let i=-2;i<=2;i++)slab(.026*i,.088,0,.026,.015,.112,i%2?cream:red);round(.04,.11,0,.029,red)},
    ()=>{plate();for(let i=-1;i<=1;i++){slab(i*.037,.032,0,.032,.024,.091,maple);for(const z of pair)round(i*.037,.044,z*.019,.005,wood)}},
    ()=>{cup(red,wood);for(const x of pair)slab(x*.021,.101,0,.03,.025,.028,cream)},
    ()=>{plate();drum(0,.066,0,.05,.115,maple,Math.PI/2);for(let i=0;i<4;i++)drum(0,.066,.059+i*.002,.043-i*.01,.003,i%2?red:cream,Math.PI/2)},
    ()=>{drum(0,.073,0,.039,.146,sun,0,.054);slab(-.021,.143,0,.009,.104,.009,red,.25);drum(.043,.144,0,.028,.01,cream,Math.PI/2)},
    ()=>{plate();drum(0,.037,0,.065,.043,maple,0,.081);drum(0,.059,0,.068,.007,"#e47828");round(0,.07,0,.022,cream)},
    ()=>{plate();toast(.031);slab(0,.05,0,.125,.018,.096,leaf,0,.16);slab(0,.064,0,.11,.012,.09,red);toast(.079)},
    ()=>{plate();slab(0,.037,0,.117,.038,.068,maple);for(let i=-2;i<=2;i++)for(const z of pair)ball(.021*i,.059,.014*z,.008,.005,.012,i%2?cream:wood)},
    ()=>{drum(0,.032,0,.04,.064,pink,0,.06);ball(0,.075,0,.065,.042,.065,maple);round(0,.123,0,.018,red)},
    ()=>jar("#b9bd48",jade),
    ()=>{drum(0,.048,0,.029,.096,sky,0,.07);for(const x of pair)round(x*.027,.106,0,.039,x>0?pink:cream);round(0,.15,0,.034,wood);round(0,.193,0,.014,red)}
  ];
  dishes.forEach(([title,id],i)=>add(id,title,.085,cooks[i],food));
  function bloom(id,title,h,count,c,tilt){
    add(id,title,.122,()=>{
      drum(0,h/2,0,.009,h,leaf);
      cir(count,.013,(x,z,i,a)=>{
        petal(a,x,h*.26+i*.005,z,.08,.03,tilt,i%2?leaf:"#8abe62");
        const size=id==="hibiscus"?.049:id==="iris"?.038:.029;
        const radius=id==="iris"?.022:size*.91;
        const dx=radius*Math.sin(a),dz=radius*Math.cos(a);
        ball(dx,h,dz,size*.85,id==="iris"?.047:.018,size*.85,c,-Math.sin(a)*.36);
        if(id==="iris")ball(1.75*dx,h-.026,1.75*dz,.019,.027,.019,"#a89bfc");
        if(id==="hibiscus"&&i%2===0)round(dx*.41,h+.018,dz*.41,.011,"#bc344e");
      });
      round(0,h+.015,0,.016,sun);
      if(id==="hibiscus"){
        drum(0,h+.039,0,.004,.051,pink);
        cir(5,.008,(x,z)=>round(x,h+.066,z,.006,sun));
      }
    },plant);
  }
  bloom("starflower","Starflower",.16,5,cream,-.6);
  bloom("campion","Campion",.22,6,pink,-.29);
  bloom("iris","Blue iris",.31,3,"#7665dd",-1.24);
  bloom("hibiscus","Hibiscus",.25,9,red,-.44);
  add("globeplant","Globe thistle",.105,()=>{drum(0,.107,0,.009,.214,leaf);round(0,.22,0,.062,"#8273ab");berries(.258,"#cbbffc",9)},plant);
  for(const [id,title,h,n,c] of [["snowbell","Snow bells",.17,3,cream],["foxglove","Foxglove",.35,8,pink],["bellvine","Bell vine",.26,5,"#ba85da"]]){
    add(id,title,.092,()=>{drum(0,h/2,0,.008,h,leaf);for(let i=0;i<n;i++){let s=i%2?1:-1;drum(.029*s,h-i*.028,0,.029,.043,c,0,.014);round(.029*s,h-i*.028-.024,0,.009,sun)}},plant);
  }
  add("nightcap","Ink caps",.116,()=>cir(4,.053,(x,z,i)=>{drum(x,.05+i*.01,z,.012,.1+i*.02,cream);drum(x,.12+i*.02,z,.047,.068,night,0,.017)}),plant);
  add("lanternberry","Lantern berries",.11,()=>{round(0,.075,0,.091,leaf);cir(7,.078,(x,z,i)=>ball(x,.105+.026*(i%2),z,.024,.034,.024,"#f0842d"))},plant);
  add("coralcap","Coral fungus",.103,()=>cir(9,.054,(x,z,i)=>ball(x,.044,z,.019,.054+.014*(i%3),.019,"#f78166",-x*6)),plant);
  add("lotus","Lotus",.13,()=>{ball(0,.006,0,.122,.009,.11,leaf);cir(9,.034,(x,z,i,a)=>petal(a,x,.047,z,.053,.024,-.69,pink));round(0,.056,0,.025,sun)},{...plant,tags:["float","plant"]});
  add("rush","Rushes",.084,()=>cir(12,.047,(x,z,i)=>ball(x,.095,z,.008,.11+i%4*.023,.009,leaf,-x*4)),plant);
  add("papyrus","Papyrus",.132,()=>{drum(0,.139,0,.009,.278,leaf);cir(16,.008,(x,z,i,a)=>petal(a,x,.276,z,.089,.012,.21,"#95b747"))},plant);
  add("horsetail","Horsetail",.076,()=>cir(4,.038,(x,z,j)=>{for(let i=0;i<5+j;i++)drum(x,.016+i*.032,z,.012,.032,i%2?leaf:"#9eba5e")}),plant);
  for(const [id,title,n,len,wide,tilt,c] of [["aloe","Aloe",9,.107,.022,-.86,leaf],["agave","Agave",15,.108,.033,-.35,jade],["birdfern","Bird’s nest fern",12,.139,.035,-1.17,"#98af34"],["yucca","Yucca",19,.099,.012,-.55,"#778c44"]]){
    add(id,title,.15,()=>{const y=id==="yucca"?.22:.046;drum(0,y/2,0,.026,y,wood);cir(n,.008,(x,z,i,a)=>petal(a,x,y+i*.002,z,len,wide,tilt-i*.026,i%2?c:leaf))},plant);
  }
  add("barrel","Barrel cactus",.104,()=>{cir(10,.049,(x,z)=>ball(x,.082,z,.041,.09,.041,leaf));daisyHead(0,.175,0,.03,sun)},plant);
  add("prickly","Prickly pear",.112,()=>{ball(0,.071,0,.048,.077,.03,jade);for(const s of pair){ball(s*.049,.16,0,.038,.064,.024,leaf,-s*.54);round(s*.078,.217,0,.018,pink)}},plant);
  add("lithops","Living stones",.075,()=>{for(const s of pair)ball(s*.027,.026,0,.026,.037,.051,"#b6ad70");daisyHead(0,.068,0,.022,cream)},plant);
  add("bamboo","Bamboo",.115,()=>{for(let j=-1;j<=1;j++)for(let i=0;i<5+j;i++){drum(j*.048,.038+i*.076,0,.022,.076,leaf);drum(j*.048,.073+i*.076,0,.024,.008,"#b4cb62")}},plant);
  add("pencil","Pencil pot",.074,()=>{drum(0,.049,0,.052,.098,jade);for(let i=-1;i<=1;i++)slab(i*.024,.116,0,.014,.139,.014,[sun,red,night][i+1],-i*.15)},small);
  add("inkpot","Inkwell",.065,()=>{drum(0,.033,0,.058,.062,night,0,.045);drum(0,.071,0,.026,.016,sun);ball(.024,.133,0,.015,.085,.01,cream,-.41)},small);
  add("letter","Wax letter",.093,()=>{slab(0,.014,0,.148,.02,.096,cream);drum(0,.03,0,.021,.012,red)},small);
  add("candlehour","Hourglass",.072,()=>{for(const s of pair){drum(0,.096+.09*s,0,.062,.012,wood);drum(0,.096+.042*s,0,s<0?.049:.008,.084,sun,0,s<0?.008:.049);slab(.056*s,.095,0,.009,.18,.009,wood)}},small);
  add("easel","Sunset easel",.16,()=>{for(const s of pair)slab(.061*s,.18,0,.021,.37,.022,wood,.24*s);slab(0,.213,.017,.247,.176,.023,cream);slab(0,.212,.032,.221,.149,.008,pink);ball(.028,.226,.04,.045,.045,.008,sun);slab(0,.169,.048,.221,.056,.008,jade)});
  add("stool","Milking stool",.124,()=>{legs(.062,.125,.06);drum(0,.135,0,.119,.024,maple)},{sockets:[[0,.147,0]]});
  add("desk","Writing desk",.24,()=>{legs(.172,.21,.085);slab(0,.226,0,.416,.032,.229,wood);slab(0,.187,.09,.281,.052,.029,maple);round(0,.187,.112,.012,sun)},{sockets:[[-.1,.242,0],[.1,.242,0]]});
  const rock=(x,y,z,w,h,c)=>ball(x,y,z,w,h,w*.8,c);
  add("moonstone","Moonstone",.108,()=>{rock(0,.043,0,.097,.053,night);rock(0,.089,0,.06,.073,"#cca0ed")});
  add("cairn","Cairn",.112,()=>{for(let i=0;i<4;i++)rock(.012*(i%2),.031+i*.056,0,.108-i*.018,.031,i%2?stone:night)});
  add("fossil","Ammonite",.091,()=>{rock(0,.034,0,.087,.04,stone);for(let i=0;i<24;i++)round(.003*i*Math.sin(.41*i),.073-.0007*i,.003*i*Math.cos(.41*i),.009,cream)});
  add("shell","Fan shell",.093,()=>{for(let i=-3;i<=3;i++)ball(i*.019,.042,0,.02,.06,.024,i%2?cream:pink,-i*.26)},small);
  add("clam","Pearl clam",.09,()=>{rock(0,.021,0,.088,.022,"#ac7fb4");ball(0,.062,-.047,.083,.061,.015,pink);round(0,.058,.009,.03,cream)});
  add("coral","Sea fan",.116,()=>{for(let i=-2;i<=2;i++){ball(i*.033,.075,0,.016,.09,.018,red,-i*.26);ball(i*.04,.113,.022,.012,.04,.02,pink,-.39)}});
  add("neststone","Pebble nest",.12,()=>{cir(8,.083,(x,z,i)=>rock(x,.024,z,.036,.03,i%2?stone:maple));berries(.026,sky,3)});
  add("fountain","Spring fountain",.14,()=>{drum(0,.041,0,.113,.08,stone,0,.14);drum(0,.082,0,.128,.006,sky);drum(0,.144,0,.023,.12,jade);drum(0,.206,0,.079,.017,stone);round(0,.23,0,.032,sky)});
  add("pier","Jetty",.207,()=>{legs(.12,.09,.075);for(let i=-2;i<=2;i++)slab(i*.064,.101,0,.061,.023,.211,maple)},{sockets:[[0,.113,0]]});
  add("lifering","Life ring",.104,()=>cir(16,.077,(x,z,i)=>round(x,.018,z,.024,i%4<2?cream:red)),{tags:["float"]});
  add("raft","Reed raft",.15,()=>{for(let i=-3;i<=3;i++)drum(i*.033,.014,0,.018,.19,maple,Math.PI/2);for(const s of pair)slab(0,.035,s*.055,.223,.011,.017,wood)},{tags:["float"]});
  add("sandstone","Sandstone shelf",.164,()=>{for(let i=0;i<4;i++)rock(i*.012,.031+i*.041,0,.15-i*.016,.037,i%2?maple:"#bc5e35")});
  add("spire","Stone needle",.108,()=>{drum(0,.17,0,.105,.34,"#b95a38",0,.034);rock(0,.34,0,.069,.026,maple)});
  add("dune","Dune grass",.153,()=>{rock(0,.027,0,.147,.062,maple);cir(8,.033,(x,z)=>ball(x,.118,z,.007,.069,.008,leaf,-x*13))});
  add("tent","Canvas tent",.211,()=>{for(const s of pair){slab(s*.087,.114,0,.023,.292,.224,s>0?maple:cream,s*.64);round(s*.164,.018,.119,.019,wood)}slab(0,.236,0,.023,.023,.26,wood)});
  add("well","Wishing well",.17,()=>{drum(0,.08,0,.137,.16,stone);drum(0,.162,0,.109,.007,night);for(const s of pair){slab(s*.123,.23,0,.02,.19,.022,wood);slab(s*.083,.34,0,.198,.021,.201,red,-s*.49)}});
  add("windmill","Windmill",.173,()=>{drum(0,.134,0,.107,.268,cream,0,.071);drum(0,.304,0,.115,.104,red,0,.006);for(const s of pair)slab(0,.244,.111,.034,.328,.017,maple,s*.785);round(0,.244,.128,.028,wood)});
  add("archrock","Natural arch",.185,()=>{for(const s of pair)rock(s*.115,.082,0,.063,.112,stone);rock(0,.181,0,.167,.053,maple)});
  add("nestbox","Tree hollow",.129,()=>{drum(0,.143,0,.119,.286,wood);drum(0,.291,0,.126,.015,maple);ball(0,.176,.111,.053,.068,.012,night);slab(0,.084,.128,.093,.012,.063,maple)});
  add("hammock","Hammock",.24,()=>{for(const s of pair)drum(s*.204,.11,0,.019,.22,wood);for(let i=-5;i<=5;i++)slab(.038*i,.09+.004*i*i,0,.043,.012,.134,i%2?jade:cream,.19*i)});
  add("waterfall","Waterfall",.191,()=>{
    // Offset ledges and moss cushions break up the silhouette behind the cascade.
    for(const [x,y,z,w,h,c] of [
      [-.074,.072,0,.114,.088,"#57464a"],[.094,.056,-.02,.099,.076,"#504453"],
      [-.096,.173,-.032,.087,.082,"#87726b"],[.061,.162,-.05,.111,.091,"#796565"],
      [-.071,.261,-.055,.092,.07,"#574d59"],[.093,.244,-.04,.078,.056,"#665568"],
      [-.043,.317,-.074,.113,.048,"#a48b78"]]){
      rock(x,y,z,w,h,c);
      rock(x-.011,y+h*.83,z+.012,w*.84,.029,"#537945");
      rock(x+.024,y+h,z+.021,w*.48,.019,"#90b34a");
    }
    for(let i=-2;i<=2;i++){
      const x=i*.016;
      ball(x-.018,.292,.029,.013,.085,.021,i%2?"#62bcc3":"#c4fdef",-.15);
      ball(x,.202,.051,.013,.067,.017,i%2?"#9de7e0":"#5db4bd",-.07);
      ball(x,.092,.083,.018,.086,.019,i%2?"#88dfde":"#52adb9",.076);
    }
    for(let i=0;i<11;i++)round(.013*i-.061,.029+.013*Math.sin(i*2),.108+.013*Math.cos(i),.015+i%3*.003,i%2?"#effff9":"#b4f1ed");
    for(let i=0;i<7;i++)petal(i*.58,.102,.288,-.036,.054,.016,-.54,i%2?leaf:"#8cab3d");
  });
  add("lookout","Lookout",.197,()=>{legs(.112,.329,.095);slab(0,.34,0,.321,.025,.226,maple);slab(0,.397,-.1,.321,.026,.023,wood)},{sockets:[[0,.353,0]]});
  add("ladderpole","Climbing pole",.094,()=>{drum(0,.218,0,.023,.436,wood);for(let i=0;i<7;i++)slab(0,.056+i*.056,.022,.16,.014,.026,maple,0,i*.48)});
  add("windsock","Windsock",.188,()=>{drum(-.12,.19,0,.011,.38,wood);for(let i=0;i<6;i++)slab(-.096+i*.045,.343-.003*i*i,0,.048,.097-.011*i,.042,i%2?cream:red,-.12*i)});
}
