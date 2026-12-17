// Scale is the entry diameter in centimetres. Boards use local physics units.
import { celestial } from "./celestial.mjs";
import { sculpture } from "./cosmos-art.mjs";

const tau = Math.PI*2;
const AU = 1.496e13, LY = 9.461e17;
const route = [
  // Area, width, starter, middle, large, moving prize, path depth, speed
  ["Countryside",1e5,"Pine grove","Orchard","Snow peak","Hilltop farm",0,.65],
  ["Islands",1e6,"Sailboat","Palm cay","Beach village","Drifting island",1,.54],
  ["Countries",1e7,"Ferry","Lake district","Cocoa range","Honey coast",0,.77],
  ["Continents",1e8,"Archipelago","Ice shelf","Mint continent","Coral continent",1.3,.48],
  ["Planet Earth",5e8,"Cloud","Volcano","Polar cap","Earth",1,.54],
  ["Orbit",4e9,"Satellite","Station","Moon","Lunar colony",1.55,.65],
  ["Asteroid belt",5e10,"Ice chip","Asteroid","Dwarf planet","Comet",.55,.92],
  ["Solar system",AU*.1,"Rocky planet","Ice giant","Gas giant","Ringed giant",1.5,.55],
  ["Stellar nursery",AU*20,"Red dwarf","Blue star","Golden sun","Binary stars",.8,.63],
  ["Milky Way",LY*500,"Star cluster","Star system","Nebula","Galactic core",1.65,.57],
  ["Galaxy cluster",LY*1e6,"Dwarf galaxy","Spiral galaxy","Twin galaxies","Crown galaxy",1.4,.48],
  ["Black hole",LY*1e8,"Stardust","Plasma knot","Quasar","Singularity",1.7,.68]
];

export function cosmos(TH) {
  return route.map(([place,width,...data],i) => {
    const [small,medium,large,moving,depth,rate] = data;
    const types = [small,medium,large,moving].map((name,k) => {
      const id = "cosmos_"+i+"_"+k, r = [.34,.61,.96,1.24][k];
      const area = Math.PI*r*r;
      TH.PROPS[id] = {id,name,r,shape:"circle",height:r*1.45,area,mass:area*1.85,
        halo:i<4 ? null : i===11 && k===3 ? "#ff6123" :
          i>=8 ? ["#ff6536","#53afff","#ff9b47","#ff86b7"][k] : k===3 ? "#397aff" : null,
        surface:i===4 && k===3 ? "assets/art/cosmos/earth.webp" : null,lastBite:i===11 && k===3,minRadius:r,reachR:r,draw:(i>=4 ? celestial : sculpture)(i,k,r),spin:i>=8 ? .32 : 0,study:true};
      return id;
    });
    const [a,b,c,d] = types;
    const model = "map_"+i, w=i ? 2.52 : 2.6, h=i ? 3.36 : 3.8;
    TH.PROPS[model] = {id:model,name:i ? route[i-1][0] : "Bakery Hills",shape:"box",
      w,h,height:.25,special:"model",area:w*h,mass:w*h,minRadius:h*.46,reachR:Math.hypot(w,h)/2};
    // Reserve the centre for an elliptical crossing. Alternate the approach to
    // the large objects, with starter trails on both sides of the entry.
    const pieces = [];
    for (const side of [-1,1]) {
      for (let n=0;n<8;n++) {
        const t = n/7;
        const formation=i%4;
        if (formation===0) pieces.push([a,side*(1.35+t*5.95),5.1+.9*Math.sin(t*tau)]);
        if (formation===1) pieces.push([a,side*(2.6+(n%4)*1.2),5.45+Math.floor(n/4)*1.45+.38*Math.sin(n)]);
        if (formation===2) pieces.push([a,side*(4.65+1.84*Math.cos(t*tau*.87)),6.55+1.68*Math.sin(t*tau*.87)]);
        if (formation===3) pieces.push([a,side*(1.3+t*6.1),5.1+t*3.7]);
      }
      for (let n=0;n<4;n++) {
        const x=i%3===1 ? 3.4+(n%2)*2.4 : 1.35+n*1.95;
        const y=i%3===1 ? -4.1-Math.floor(n/2)*2.2
          : i%3===2 ? -6.7+n*.94 : -5.6+.75*Math.sin(i+side*n);
        pieces.push([b,side*x,y]);
      }
      pieces.push([c,side*(i%2 ? 6.5 : 5.8),-9.6],[c,side*2.4,i%3===2 ? -9.8 : -8.5]);
    }
    return {place,model,w:18,h:24,art:"cosmos_"+i,sky:`assets/art/cosmos/${i}.webp`,entryWidth:width,
      at:{x:0,y:8.5,scale:i ? .14 : .1},enter:{x:0,y:4.7},shrinkHole:true,entryTier:4,
      gravity:i>=8 ? 1.8 : 1, pieces,traffic:[[d,0,0,5.45,rate,depth]],prize:moving,
      // Clear the city first. Later boards pack up to six leftovers into the miniature.
      packLimit:i && i!==11 ? 6 : 0};
  });
}

export function distance(cm) {
  const [unit,step] = [["Mly",1e6*LY],["ly",LY],["AU",AU],["million km",1e11],["km",1e5]]
    .find(([,scale])=>cm>=scale) || ["m",100];
  const amount=cm/step;
  return Number(amount.toPrecision(3)).toLocaleString("en-US")+" "+unit;
}
