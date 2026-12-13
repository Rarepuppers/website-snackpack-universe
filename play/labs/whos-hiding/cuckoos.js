// Stable save bits in west-to-east order. Only the last district includes every house.
const houses={
  'bakery-hills':['cottage',1.82,1.24,[-11.2,-6.6,11],['far left cottage','cottage by the orchard','far right cottage']],
  'honey-harbour':['shellShop',1.98,1.09,[1.2,5.3,8],['left shop on the top row','middle shop on the top row','shop below the lighthouse']],
  'chilli-ridge':['adobe',1.54,1.23,[-8,.4,7.7],['house above the stage','house at the top centre','house above the right arch']],
  snackville:['townhouse',1.57,1.23,[-2.6,1.3,4.7],['first house right of the shop','middle house on the top row','house above the parade cake']],
};
export function windowsFor(place){
  const [type,y,offset,sites,clues]=houses[place.id];
  return sites.map((site,i)=>{
    const [_,x,z,degrees,scale]=place.props.find(([kind,x])=>kind===type && x===site);
    const angle=degrees*Math.PI/180;
    return {x:x+Math.sin(angle)*offset*scale,y:y*scale,z:z+Math.cos(angle)*offset*scale,
      angle,scale,clue:clues[i],bit:1<<i};
  });
}
