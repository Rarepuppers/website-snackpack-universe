// IDs, not shelf positions, identify deliveries. First three pieces are tools,
// then one souvenir for each distinct outcome, in either order.
export const routes=[
  {
    id:"rain",home:"woodland",sender:"Fern",place:"Mosslight Gate",title:"Fern’s Rain Post",
    ask:"Mine grew a little cup. When it rains, the snail drinks from it. What will yours do?",
    pieces:["cupbell","leafplate","twigpost","spiraltile","pennant"],
    names:["Cupbell","Leaf saucer","Twig letterbox","Spiral stepping tile","Petal pennant"],
    forms:["Rain cup","Dipping bell"],moods:[2,2],actors:["snail","damselfly"],
    clues:["Plant on exposed moss away from water, beside a leaf saucer.","Plant on the dry edge of a pool."],
    scenes:["The cup tips. The snail sips from the saucer and blows a spiral of bubbles.","A blue damselfly folds its wings as the little bell rings against the pool."],
    reply:"A silver spiral on my saucer and a petal shaped like a wing. I’m keeping your letter under my favourite leaf. — Fern",
    border:"Spiral",ink:"#28695e",paper:"#dbefdb",
    guest:["damselfly","Blue damselfly","rain","legs","319bd3",1]
  },
  {
    id:"ferry",home:"stillwater",sender:"Ripple",to:"nook",recipient:"Pip",gift:"leaf bookmark",
    place:"Post Landing",title:"Ripple’s Ferry",ask:"Can you help me get a bookmark across the pond without getting Pip’s page wet?",
    pieces:["sailsedge","corkboat","splitdock","mooring","foldmap"],
    names:["Sail sedge","Cork ferry","Split reed dock","Brass mooring ring","Folded map"],
    forms:["Folded leaf","Full sail"],moods:[0,1],actors:["sandpiper","minnow"],
    clues:["Plant on a dry bank by the dock.","Plant in the shallows by the dock."],
    scenes:["A sandpiper leaves three prints, then nudges the ferry free.","The sail opens. A minnow escorts the little boat across the water."],
    reply:"The bookmark landed on the very page where I fell asleep. See the dotted line on the map? That’s the way to my chair. — Pip",
    border:"Deckled paper",ink:"#325d85",paper:"#dcf1f5",
    guest:["sandpiper","Sandpiper","morning","bird","ad7853",0]
  },
  {
    id:"stars",home:"bakery",sender:"Crumbs",to:"hollow",recipient:"Luna",gift:"star biscuit",
    place:"Bakery back window",title:"Crumbs’ Night Shift",ask:"When I shut the bakery, the path goes dark. Can we bake a little light for Luna?",
    pieces:["sugarstar","startin","coolingsill","blind","crumblight"],
    names:["Sugar star","Pierced biscuit tin","Cooling sill","Striped blind","Crumb lantern"],
    forms:["Icing star","Paper shade"],moods:[0,3],actors:["orangetip","firefly"],
    clues:["Plant beside the pierced tin.","Plant beside the cooling sill."],
    scenes:["An orange-tip butterfly dusts the rim. A star appears in the sugar.","A firefly lights the holes one by one. The flower opens above the tin."],
    reply:"I held your biscuit up to the light. A whole constellation sprinkled itself across my wings! — Luna",
    border:"Scallop",ink:"#934938",paper:"#ffe7cb",
    guest:["orangetip","Orange-tip butterfly","morning","insect","ff9639",0]
  },
  {
    id:"mist",home:"sunstone",sender:"Saffron",to:"cloud",recipient:"Pico",gift:"folded dew catcher",
    place:"Dew terrace",title:"Saffron’s Cloud Letter",ask:"Pico sent me a cloud. Could we catch just one drop and send it back uphill?",
    pieces:["mistcomb","claydish","cottonkite","rainchain","cloudtile"],
    names:["Mist comb","Ridged clay dish","Cotton kite","Glazed rain chain","Cloud mosaic"],
    forms:["Dew comb","Mist fan"],moods:[0,3],actors:["tuftowl","gecko"],
    clues:["Plant beside the ridged clay dish.","Plant beside the cotton kite."],
    scenes:["A long-eared owl tilts its head. One drop runs down the comb.","A gecko follows the bead to the kite string as the flower fans out."],
    reply:"One shake of the kite and your drop became a blue river across my mosaic. I can see it from the treetops. — Pico",
    border:"Cloud",ink:"#705581",paper:"#eee2fc",
    guest:["tuftowl","Long-eared owl","morning","bird","88513c",0]
  }
];
export const seeds=new Map(routes.map(r=>[r.pieces[0],r]));
export const guests=routes.map(r=>{
  const [id,name,time,kind,color,i]=r.guest;
  return {id,name,kind,color:"#"+color,anchor:r.pieces[0],needs:{[id]:1,[time]:1},
    hint:r.forms[i]+" · "+r.names[0]+" in "+(time==="rain"?"Rainy Night":"Sunny Morning")+".",
    note:r.scenes[i],route:r.id};
});
export const ready=(r,jars)=>jars.some(j=>j.worldId===r.home&&j.stamps?.length>=(r.to?1:6));
export function grants(home,book,all){
  return routes.flatMap(r=>{
    if(all&&home==="build")return r.pieces;
    const letter=book?.[r.id];
    if(!letter||home!=="build"&&home!==r.home)return [];
    return r.pieces.slice(0,3+Number(!!(letter.bits&1))+Number(!!(letter.bits&2)));
  });
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function conditions(r,p,items,ground,pond){
  const wet=pond.at(p.x,p.z),bank=pond.bank(p.x,p.z);
  const near=type=>items.filter(q=>q.p==null&&q.t===type&&distance(q,p)<=.59)
    .sort((a,b)=>distance(a,p)-distance(b,p));
  const a=near(r.pieces[1]),b=near(r.pieces[2]);
  if(r.id==="rain")return [!wet&&!bank&&ground.topMaterialAt(p.x,p.z)==="moss"&&!!a.length,bank];
  if(r.id==="ferry"){
    const linked=a.some(f=>{
      const pool=pond.basin(f.x,f.z);
      const onEdge=q=>pond.cells.some(c=>distance(c,q)<=.22&&pond.basin(c.x,c.z)===pool);
      return pool&&(wet?pond.basin(p.x,p.z)===pool:onEdge(p))&&
        b.some(d=>pond.bank(d.x,d.z)&&onEdge(d));
    });
    return [linked&&bank,linked&&!!wet&&ground.heightAt(p.x,p.z)>=wet-.25];
  }
  return [!wet&&!!a.length,!wet&&!!b.length];
}
