// Route order is also the saved progress order. Anchors refer to the original
// scenery so that quest additions never move a crowd spawn or a secret.
const routes={
  'bakery-hills':['Pumpkin pie','The judges picked your pie!',[
    ['pump','well',-8,1.45,'Start the windpump on the well left of the stage.'],
    ['vine','pumpkin',11.6,.52,'Pick the leafy pumpkin on the right, above the pens.'],
    ['prize','table',6.9,.72,'Enter your pie at the ribbon table right of the stage.']]],
  'honey-harbour':['Special cargo','The little boat is on its way!',[
    ['cargo','shellShop',4,1.07,'Pack shells at the shop with a parcel by its door.'],
    ['signal','lighthouse',11.2,1.12,'Raise the signal at the lighthouse on the far right.'],
    ['skipper','fishingBoat',-13.1,.92,'Send off the boat beside the left end of the jetty.']]],
  'chilli-ridge':['Soup contest','Supper is served!',[
    ['spice','chilliStall',1.15,1.58,'Find the giant pepper on the middle stall.'],
    ['chef','cookpot',-8.9,.91,'Help the chef stir the pot on the left stage.'],
    ['gong','drum',-9.65,.65,'Ring the dinner gong behind the chef.']]],
  snackville:['Birthday post','The birthday parade is rolling!',[
    ['letter','cornerShop',-6.6,1.89,'Collect the envelope above the shop on the top left.'],
    ['post','bike',5.8,.76,'Load the bicycle with the blue parcel on the right.'],
    ['party','paradeFloat',5,1.33,'Deliver the invitation to the big cake float in the street.']]],
};
export function errandFor(place){
  const [title,finish,steps]=routes[place.id];
  return {title,finish,steps:steps.map(([name,type,site,y,clue])=>{
    const prop=place.props.find(([kind,x])=>kind===type && site===x);
    if(!prop) throw Error('Missing errand landmark '+name);
    return {name,prop,x:prop[1],z:prop[2],y,clue};
  })};
}
