import { levels } from './levels.js';
import { contentLevels } from './content-levels.js';
import { lunchboxClub } from './lunchbox-club.js';
import { fridgeExpansion, depotExpansion } from './expansion-levels.js';

const picnic = lunchboxClub.find(({id}) => id==='club-15');
const pantry = fridgeExpansion[0];
const display = depotExpansion[0];

export const replayBoards = [
  {
    id:'picnic-tin', world:1, host:'mabel', title:'Divided picnic tin',
    line:'Pack the picnic across the two sides of the divider.',
    container:{id:'bento',size:[5,3,1],blocked:[[2,0,0],[2,1,0]]},
    items:['croissant','wrap','cheese','apple'], rules:['fit'],
    house:{type:'edge',prop:'wrap',text:'Put the wrap along an outside edge.'},
    group:['croissant','cheese'],
    solution:[{id:0,x:0,z:0,y:0,rotation:1},{id:1,x:2,z:2,y:0,rotation:0},
      {id:2,x:1,z:0,y:0,rotation:0},{id:3,x:3,z:0,y:0,rotation:0}],
  },
  {
    id:'pantry-rack', world:2, host:'farmer_dot', title:'Pantry door rack',
    line:'Use the shallow side for snacks and leave tall space for the bottle.',
    container:{id:'pantry',size:[4,2,3],blocked:[[0,0,2],[0,1,2],[1,0,2],[1,1,2]]},
    items:['milk','wedge','butter','jam'], rules:['fit','heavy','fragile','support'],
    house:{type:'touch',prop:'milk',with:'jam',text:'Put the milk beside the jam.'},
    group:['wedge','butter'],
    solution:[{id:0,x:2,z:0,y:0,rotation:0},{id:3,x:3,z:0,y:0,rotation:0},
      {id:2,x:2,z:1,y:0,rotation:0,tipped:true},{id:1,x:2,z:0,y:2,rotation:2}],
  },
  {
    id:'market-display', world:3, host:'captain_comb', title:'Chilled market display',
    line:'The cold tray is for dairy and frozen treats. Put parcels in the dry tray.',
    container:{id:'crate',size:[4,3,2],zones:[{x:0,width:2,category:'cold'},{x:2,width:2,category:'dry'}]},
    items:['c_icecream','c_cheese','c_milk','c_bread','c_honey'], rules:['fit','heavy','support'],
    house:{type:'touch',prop:'c_icecream',with:'c_milk',text:'Put the ice cream beside the milk.'},
    group:['c_bread','c_honey'],
    solution:[{id:0,x:0,z:0,y:0,rotation:0},{id:2,x:1,z:0,y:0,rotation:0},
      {id:1,x:0,z:1,y:0,rotation:0},{id:4,x:2,z:0,y:0,rotation:0},{id:3,x:2,z:1,y:0,rotation:0}],
  },
  {
    ...picnic,id:'picnic-requests',n:0,collection:'bonus',title:'Mabel’s Picnic Requests',
    line:'Pack the clipped tin. You can fulfil either request and come back for the other.',
  },
  {
    ...pantry,id:'pantry-requests',n:0,collection:'bonus',title:'Farmer Dot’s Pantry Requests',
    container:{...pantry.container,size:[5,3,1]},
    line:'Fill the door rack. Keep the long bag by the edge or put the butter blocks side by side.',
  },
  {
    ...display,id:'market-requests',n:0,collection:'bonus',title:'Captain Comb’s Market Requests',
    container:{...display.container,size:[4,4,2]},
    line:'Stock the Dry and Cold bays. Try to keep the milk and ice cream together and pair the parcels.',
  },
  {
    id:'one-more-snack',world:1,host:'mabel',title:'Room for One More',
    line:'Mabel has one last snack to send. Move a packed piece if you need a clear strip for the wrap.',
    container:{id:'bento_small',size:[3,3,1]},items:['wrap','sandwich','carrots','cheese','apple'],
    rules:['fit'],
    house:{type:'touch',prop:'wrap',with:'carrots',text:'Keep the wrap beside the carrots.'},group:['cheese','apple'],
    solution:[{id:1,x:0,z:0,y:0,rotation:0},{id:2,x:0,z:1,y:0,rotation:0},
      {id:0,x:0,z:2,y:0,rotation:0},{id:3,x:2,z:0,y:0,rotation:0},{id:4,x:2,z:1,y:0,rotation:0}],
  },
  {
    id:'cupcake-cushion',world:2,host:'farmer_dot',title:'Cupcake Cushion',
    line:'Farmer Dot is bringing cupcakes to the picnic. Find them a flat base and keep the space above clear.',
    container:{id:'pantry',size:[4,3,2]},items:['leftovers','cupcakes','butter','lettuce'],
    rules:['fit','support','fragile'],
    house:{type:'layer',prop:'cupcakes',layer:1,text:'Put the cupcakes on layer 2.'},group:['butter','lettuce'],
    solution:[{id:0,x:0,z:0,y:0,rotation:0},{id:1,x:0,z:0,y:1,rotation:0},
      {id:2,x:2,z:0,y:0,rotation:0},{id:3,x:2,z:1,y:0,rotation:0}],
  },
  {
    id:'two-delivery-notes',world:3,host:'captain_comb',title:'Two Delivery Notes',
    line:'Captain Comb can take the order once both bays are packed. Try either request, or fit them both into one load.',
    container:{id:'crate',size:[4,4,2],zones:[{category:'dry',x:0,width:2},{category:'cold',x:2,width:2}]},
    items:['c_bread','parcel_111','c_milk','c_icecream','c_cheese'],rules:['fit','support','heavy'],
    house:{type:'touch',prop:'c_milk',with:'c_icecream',text:'Keep the milk beside the ice cream.'},
    group:['c_bread','parcel_111'],
    solution:[{id:0,x:0,z:0,y:0,rotation:0},{id:1,x:0,z:2,y:0,rotation:0},
      {id:2,x:2,z:0,y:0,rotation:0},{id:3,x:3,z:0,y:0,rotation:0},{id:4,x:2,z:2,y:0,rotation:0}],
  },
];

export const freePackBoards = [levels[0],levels[3],contentLevels[0],picnic,pantry,display].map((level) => ({
  ...level, id:`free-${level.id}`, n:0, freePack:true, collection:'free-pack',
  title:`Free Pack · ${level.title}`,
  line:'Place as many pieces as you like. Finish whenever you’re happy with the box.',
  house:null, group:null,
}));

export const sharedSideTable = {
  ...replayBoards[2], id:'split-delivery-tote', title:'Split delivery tote',
  line:'Unload to the shared side table, then pack each piece in its labelled tray.',
  items:['c_cheese','c_bread','c_milk','c_honey'],
  sideTable:[2,2],
  house:{type:'touch',prop:'c_milk',with:'c_cheese',text:'Put the milk beside the cheese.'},
  solution:[{id:2,x:1,z:0,y:0,rotation:0},{id:0,x:0,z:1,y:0,rotation:0},
    {id:3,x:2,z:0,y:0,rotation:0},{id:1,x:2,z:1,y:0,rotation:0}],
  inbound:{size:[4,3,2],layout:[
    {id:0,x:0,z:0,y:0,rotation:0},{id:1,x:2,z:0,y:0,rotation:0},
    {id:2,x:0,z:2,y:0,rotation:0},{id:3,x:3,z:2,y:0,rotation:0},
  ]},
};

// Alternate requests reuse a bonus board's rules and geometry. Each has its
// own save key, witness and stars, outside the scored catalogue totals.
export const alternateRequests = [
  ['one-more-snack','Carrot Border','Find a new edge for the carrots.',
    {type:'edge',prop:'carrots',text:'Keep both carrot cells on the rim.'},
    [[0,0,0],[3,0,1],[1,0,2],[2,2,1,0,1],[4,1,1]]],
  ['cupcake-cushion','Low Shelf','Leave the icing clear on the bottom shelf.',
    {type:'layer',prop:'cupcakes',layer:0,text:'Set the cupcakes on the floor.'},
    [[0,0,0],[1,2,0],[3,0,0,1],[2,0,2,0,0,true]]],
  ['two-delivery-notes','Across the Aisle','Make a pair across the bay divider.',
    {type:'touch',prop:'parcel_111',with:'c_icecream',text:'Let the small parcel and ice cream touch.'},
    [[2,2,0],[3,2,1],[4,2,2],[0,0,0],[1,1,1,1]]],
].map(([original,title,line,house,route])=>({
  ...replayBoards.find(b=>b.id===original),original,id:'request-'+original,title,line,house,
  solution:route.map(([id,x,z,y=0,rotation=0,tipped=false])=>({id,x,z,y,rotation,tipped})),
}));
