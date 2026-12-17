// Deterministic journey shared by the native campaign and local preview.
import { cosmos, distance } from "./cosmos.mjs";
import { bakery, city, plate, sketch } from "./journey-art.mjs";

export function journey(TH) {
  for (const [id,name,w,h,height] of [
    ["tram","Strawberry tram",2.4,.94,.94], ["taxi","Honey taxi",1.36,.72,.67],
    ["mint_tower","Mint Tower",2.08,1.84,4.4], ["berry_tower","Berry Heights",1.82,1.72,3.15],
    ["clock_tower","Mabel’s Clock",2.55,2.42,5.5]
  ]) {
    TH.PROPS[id] = {id,name,shape:"box",w,h,height,area:w*h,mass:w*h,minRadius:Math.max(w,h)*.46,
      reachR:Math.hypot(w,h)/2,draw:sketch[id],study:true};
  }
  const base = TH.EAT_IT_ALL;
  const [counter,kitchen,town] = base.layers;
  const street = TH.PAID_LEVELS.ridge.at(-1).layers[0];
  const reduce = (rows, ratio) => rows.map(([kind,n,...pos]) => [kind,Math.max(1,Math.round(n*ratio)),...pos]);
  const area = (source,place,model,opensAt,ratio,extra={}) => ({
    ...source, place, model, opensAt, addTime:0, shrinkHole:true,
    groups:reduce(source.groups,ratio), fill:reduce(source.fill,ratio), ...extra
  });
  return {...base, id:"journey-study", tierLimit:TH.BALANCE.tiers, name:"From Crumbs to Cosmos", bonus:false, journey:true,
    place:"Breakfast plate", art:"breakfast", draw:plate, groups:reduce(base.groups,.85),
    layers:[
      area(counter,"Mabel’s counter","cake_board",4,.72,{shrinkHole:false}),
      area(kitchen,"Kitchen","counter_model",12,.8),
      area(kitchen,"Bakery","room_model",25,.8,{
        art:"patisserie", draw:bakery, at:{x:0,y:8,scale:.22},enter:{x:0,y:4},
        pieces:[["stool",-3,3],["cafe_table",3,2],["bread_basket",1,0],
          ["kitchen_table",-3,-4],["oven",4,-7],["oven",-4,-7]],
        groups:[["cookie",12,1,4,1.5],["muffin",8,-1,1,1.5]],
        fill:[["croissant",8],["loaf",8],["stool",5],["flour_sack",5]]
      }),
      area(street,"Market street","room_model",44,.38,{
        at:{x:0,y:8,scale:.22},enter:{x:0,y:4},
        traffic:[["taxi",0,-2,5.4,.64]]
      }),
      area(town,"Bakery Hills city","market_model",70,1,{
        art:"city",draw:city,traffic:[["tram",0,-5,10,.33],["taxi",0,9,11,.56]],
        pieces:[["clock_tower",0,-14],["tuktuk",-6,2],
          ...[-9,-4,4,9].flatMap((x,i)=>[
            ["mint_tower",x,i%2?-9:-12],["berry_tower",x,i%2?-14:-9],
            ["cottage",x,13],["lamp",x,7],["oak",x,16],["bush",x,5]
          ])],
        groups:[["cookie",14,-2,5,1.2],["macaron",12,3,4,1.3],["flowers",8,6,-2,2]],
        fill:[["fence",10],["oak",8],["bench",8],["lamp",8]]
      }),
      ...cosmos(TH)
    ]};
}

// Checkpoints describe the instant a new area opened, never a moving board.
// Old objects that were not eaten still belong to their edible miniature.
const version = 1;
export function capture(game) {
  const {stage,seed,mass,massShift,sizeShift,hole,eaten} = game;
  const packed = game.props.filter(p=>p.packed).map(({i,packed:{x,y,a}})=>[i,x,y,a]);
  return {version,stage,seed,mass,massShift,sizeShift,hole:{x:hole.x,y:hole.y,tier:hole.tier},eaten,packed};
}
export function valid(game,c) {
  if (!c || c.version !== version || c.seed !== game.seed || !Number.isInteger(c.stage) ||
      c.stage < 1 || c.stage > game.layers.length || !Array.isArray(c.packed) || !c.hole) return false;
  const {x,y,tier} = c.hole, area = game.layers[c.stage-1];
  if (![x,y,c.mass,c.massShift].every(Number.isFinite) || Math.abs(x)>area.w/2 || Math.abs(y)>area.h/2 ||
      !Number.isInteger(tier) || tier < 0 || tier >= game.level.tierLimit || !Number.isInteger(c.sizeShift) ||
      c.sizeShift < 0 || c.sizeShift > c.stage * game.level.tierLimit || c.mass < 0 || c.mass > game.edibleMass ||
      !Number.isInteger(c.eaten) || c.eaten < 0) return false;
  const ids = new Set();
  for (const row of c.packed) {
    if (!Array.isArray(row) || row.length !== 4 || !row.every(Number.isFinite) ||
        !Number.isInteger(row[0]) || !(game.props[row[0]]?.stage < c.stage) || ids.has(row[0])) return false;
    ids.add(row[0]);
  }
  return game.props.filter(p=>p.stage<c.stage).length === ids.size + c.eaten;
}

// Guide the last bites in screen coordinates, including on the rotated wide board.
function guide(g,wide) {
  if (g.stage < 5) return "";
  const area=g.layers[g.stage-1];
  const h=g.hole;
  let target, nearest=Infinity, left=0;
  for (const p of g.props) {
    if (!p.alive || p.stage!==g.stage) continue;
    left++;
    if (!g.fits(p)) continue;
    const distance=(p.x-h.x)**2+(p.y-h.y)**2;
    if (distance<nearest) { target=p; nearest=distance; }
  }
  if (left<=8 && target) {
    const x=target.x-h.x,y=target.y-h.y;
    const a=wide ? Math.atan2(x,-y) : Math.atan2(y,x);
    const arrow="→↘↓↙←↖↑↗"[(Math.round(a*4/Math.PI)+8)%8];
    return arrow+" "+target.t.name+" · "+left+" left";
  }
  if (area.prize==="Singularity") return "Gather the matter · Save the singularity for last";
  if (g.time-g.stageAt>7) return "";
  if (g.stage===5) return "Clear the city to reach the countryside";
  return "Catch the "+area.prize+" · Eat the miniature";
}

export const study = {preview:true, journey, capture, valid, distance, guide};
