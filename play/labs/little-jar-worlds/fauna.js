// Journal hints and spawning rules share the same habitat description.
import * as T from "./vendor/three.module.min.js";
import {PROPS} from "./props.js";
const species=[
 ["otter","River otter","driftwood","pond","swim","795144","Drifts on its back past the old wood."],
 ["minnow","Minnow","rush","pond","fish","8cb8b1","Darts between the rushes."],
 ["koi","Koi","lotus","pond","fish","ef8336","Turns under the lotus with a gold flash."],
 ["cray","Crayfish","clam","pond","claw","b74639","Tests the clam with two raised claws."],
 ["skater","Water strider","duckweed","pond","legs","51404d","Rows across gaps in the duckweed."],
 ["froglet","Tree frog","lily_pad","pond","frog","80bf44","Hops from the edge of a lily pad."],
 ["newt","Spotted newt","halflog","pond","lizard","453441","Slips under the log between swims."],
 ["kingfisher","Kingfisher","pier","pond","bird","238795","Hovers beside the jetty."],
 ["gecko","Gecko","sandstone","golden","lizard","f5bb57","Hunts in the sandstone shadows."],
 ["tortoise","Desert tortoise","prickly","morning","shell","99844b","Takes a slow turn around the prickly pear."],
 ["scorpion","Scorpion","spire","dusk","claw","763335","Curls its tail by the stone needle."],
 ["jerboa","Jerboa","dune","dusk","ears","d6a267","Springs between tufts of grass."],
 ["quail","Quail","yucca","morning","bird","825743","Keeps a lookout above the yucca."],
 ["mantis","Mantis","bamboo","morning","legs","67ad4c","Balances on folded front legs."],
 ["toucanet","Emerald toucanet","lookout","rain","bird","3e884e","Skims the lookout in the rain."],
 ["humming","Hummingbird","hibiscus","morning","bird","2bbfa5","Hovers to sip nectar."],
 ["squirrel","Red squirrel","nestbox","golden","tail","c15324","Carries its tail high near the hollow."],
 ["bat","Fruit bat","lanternberry","dusk","bat","564056","Circles ripe berries at twilight."],
 ["bunny","Cottontail","carrot","morning","ears","e4c9b3","Bounces towards the carrot tops."],
 ["wren","Wren","snowbell","rain","bird","b37c59","Flutters between the bells."],
 ["cricket","Cricket","campion","dusk","legs","657936","Leaps out of the shadows."],
 ["weevil","Acorn weevil","acorn","golden","shell","986339","Probes an acorn with its long snout."],
 ["stoat","Stoat","barktube","morning","swim","d78b59","Peeks around the tunnel entrance."]
];
const when={morning:"in the morning",golden:"in Golden Hour",rain:"on a rainy night",dusk:"at dusk",pond:"with a pool"};
export const newcomers=species.map(([id,name,anchor,time,kind,color,note])=>({
  id,name,anchor,kind,color:"#"+color,note,needs:{[anchor]:1,[time]:1},
  hint:PROPS[anchor].name+" "+when[time]+"."
}));
export function wildModel(v,bead){
  const g=new T.Group(),{kind:k,color:c,id}=v,ink="#251b2e",cream="#ffdfb3",gold="#f5a539";
  g.userData.wings=[];
  const dot=(x,y,z,a,b,d,col,r=0)=>{
    const o=bead(g,col,x,y,z,a,b,d);o.rotation.z=r;return o;
  };
  if(id==="damselfly"||id==="orangetip"){
    const damsel=id==="damselfly";
    dot(0,.049,-.035,.014,.015,damsel?.123:.059,damsel?c:ink);
    dot(0,.052,.052,.029,.028,.026,ink);
    for(const s of [-1,1]){
      dot(.017*s,.062,.071,.011,.012,.01,cream);
      if(damsel){
        dot(.017*s,.082,-.049,.014,.019,.099,"#9ae9fa",s*.31);
        dot(.017*s,.083,-.129,.014,.018,.019,"#266398");
      }else{
        const wing=new T.Group();
        g.add(wing);wing.position.y=.054;g.userData.wings.push(wing);
        for(const o of [dot(.066*s,0,0,.066,.009,.051,"#fff9ea"),
          dot(.101*s,0,.023,.031,.011,.033,c),dot(.076*s,.012,.015,.008,.005,.009,ink),
          dot(.049*s,0,-.045,.043,.008,.04,cream)])wing.add(o);
      }
    }
    return g;
  }
  if(id==="sandpiper"){
    for(const s of [-1,1])dot(.02*s,.038,0,.006,.046,.006,ink);
    dot(0,.091,0,.055,.044,.079,c);dot(0,.083,.037,.049,.031,.058,cream);
    dot(0,.137,.065,.041,.043,.045,c);dot(0,.129,.146,.006,.007,.061,ink);
    for(const s of [-1,1])dot(.024*s,.149,.096,.008,.008,.008,ink);
    return g;
  }
  if(id==="tuftowl"){
    dot(0,.079,0,.067,.083,.061,c);dot(0,.065,.036,.046,.062,.032,cream);
    dot(0,.149,.018,.083,.067,.068,c);dot(0,.13,.09,.011,.021,.012,gold);
    for(const s of [-1,1]){
      dot(.059*s,.2,.01,.018,.047,.016,c,-s*.35);
      dot(.035*s,.156,.07,.036,.039,.017,cream);
      dot(.035*s,.156,.082,.022,.023,.01,gold);
      dot(.035*s,.156,.09,.014,.016,.006,ink);
      dot(.031*s,.163,.096,.005,.005,.003,"#fff");
    }
    return g;
  }
  const bird=k==="bird",fish=k==="fish",tiny=["legs","claw"].includes(k)||id==="weevil";
  const long=["swim","lizard","fish"].includes(k);
  dot(0,.047,0,fish?.033:.052,.046,long?.108:.065,c);
  dot(0,.054,.057,.049,.042,.046,c);
  dot(0,.038,.082,.037,.02,.026,cream);
  if(bird||id==="weevil")dot(0,.053,.112,.018,.013,id==="toucanet"?.062:id==="wren"?.02:.042,bird?gold:ink);
  if(k==="shell")dot(0,.069,-.01,.059,.045,.065,id==="weevil"?c:"#70502c");
  for(const s of [-1,1]){
    dot(.026*s,k==="frog"?.092:.068,.091,.009,.011,.008,ink);
    dot(.026*s,k==="frog"?.095:.071,.098,.003,.003,.003,"#ffffff");
    if(k==="ears"||k==="tail"||k==="bat")dot(s*.028,.108,.05,.013,id==="bunny"?.052:.027,.015,c,-s*.24);
    if(bird||k==="bat"){
      const wing=dot(s*.076,.064,0,id==="humming"?.043:.062,.013,k==="bat"?.057:.041,k==="bat"?"#463059":id==="kingfisher"?"#406ab4":cream);
      g.userData.wings.push(wing);
    }else if(fish)dot(.019*s,.056,-.105,.03,.045,.016,gold,s*.55);
    else for(let i=0;i<(tiny?3:2);i++)dot(s*(tiny?.061:.044),.022,.036-i*.057,tiny?(id==="skater"?.081:.038):.019,.012,.022,c,s*(tiny?.41:.2));
    if(k==="claw")dot(.066*s,.058,.09,.024,.037,.024,c,-.35*s);
    if(k==="frog")dot(.049*s,.034,-.017,.029,.035,.05,c);
    if(k==="tail")dot(.014*s,.098,-.068,.039,.084,.047,c,-.28*s);
    if(id==="quail")dot(.009*s,.104,.067,.007,.024,.006,ink,.33);
    if(id==="jerboa")dot(.048*s,.014,-.032,.029,.012,.055,cream);
    if(id==="mantis")dot(.044*s,.075,.069,.009,.04,.011,c,.64*s);
  }
  if(k==="lizard"||k==="swim")dot(0,.036,-.115,.021,.024,id==="stoat"?.071:.093,c);
  if(k==="lizard"||id==="koi"||id==="cricket"||id==="weevil")for(let i=-1;i<=1;i++)dot(i*.013,.091,i*.031,.014,.006,.014,id==="koi"?cream:gold);
  if(id==="scorpion")for(let i=0;i<6;i++)dot(0,.05+i*.018,-.067+.003*i*i,.014,.015,.015,i===5?ink:c);
  if(tiny||id==="humming")for(const child of g.children){child.scale.multiplyScalar(.65);child.position.multiplyScalar(.65)}
  return g;
}
