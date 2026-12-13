// A separate, contiguous bonus map. Preserve the original prop order and
// object identities for scenery interactions, saved gags and authored hunts.
export const TOUR_COUNT=1500;
export const zone=x=>x < -10 ? 0 : x < 10 ? 1 : 2;
const cache=new WeakMap();
const themes={
  'bakery-hills':[
    ['Cider orchard','Village fair','Prize gardens'],
    ['Shake the apples into baskets before the cider press opens.','The band is playing for the harvest judges.','Follow the pumpkins to the pie tables.']],
  'honey-harbour':[
    ['Fishing cove','Boardwalk','Honey beach'],
    ['The early catch is coming in past the buoys.','Shell traders are setting up along the pier.','The bees have claimed a row of beach huts.']],
  'chilli-ridge':[
    ['Pepper terraces','Cook-off','Lantern court'],
    ['The growers are bringing in the peppers.','The cooks are racing to fill the pots.','Follow the lanterns to the supper stalls.']],
  snackville:[
    ['Post office row','Parade route','Cake carnival'],
    ['The posties are sorting the last invitations.','The biggest birthday cake is on wheels.','The party ends at the band pavilion.']],
};
export function tourPlace(p){
  if(p.tour) return p;
  if(cache.has(p)) return cache.get(p);
  const [names,stories]=themes[p.id];
  const props=[...p.props],paths=[...p.paths],water=[...(p.water??[])];
  const put=(type,x,z,s=1,a=0)=>props.push([type,x,z,a,s]);
  const row=(type,n,x,z,dx,dz,s=1,a=0)=>{
    for(let i=0;i<n;i++) put(type,x+i*dx,z+i*dz,s,a);
  };
  for(const side of [-1,1]){
    const x=side*22;
    paths.push([x,1,16,1.76],[x,-4.9,16,1.45],[x,0,1.45,20],[side*28,2,1.45,15]);
    if(p.free){
      row('cottage',3,x-4,-8,4.2,.08,.89);
      row('flowerbox',5,x-4,-6.48,2,.04,.93);
      row('stall',4,x-4.5,-2.91,3,0,.87);
      put('lamp',x-1.2,.08);put('lamp',x+1.2,.08);
      if(side<0){
        for(const z of [3,5.45,8]) for(const dx of [-5,-2.8,2.8,5]) put('tree',x+dx,z,.82);
        row('apples',4,x-4.6,4.2,2.84,0,.82);
        put('tractor',-22,7.2,.84,-24);put('crate',-23,5.1);
      }else{
        put('tent',24.9,6.6,.96);put('scarecrow',18.4,5.3);
        for(const z of [3,7.3]) row('pumpkin',4,16.5,z,1.23,.12,1.19);
        row('table',3,23.3,3.5,1.88,0,.98);
        row('fence',3,16.7,8.58,2,0);
      }
    }else if(p.id==='honey-harbour'){
      row('ropepost',10,x-5.6,-.22,1.25,0,.88);
      row('shellShop',3,x-4,-2.72,4,.04,.88);
      row('barrel',4,x-4.8,2.6,3.1,0,.86);
      if(side<0){
        water.push([-22.55,-7.98,14.8,3.82],[-26.2,6.37,7.5,6.5]);
        row('fishingBoat',4,-27.8,-8,3.51,.1,.92,13);
        row('fishingBoat',2,-26.9,5.2,.8,2.2,.86,-19);
        row('buoy',3,-22.5,4.32,0,1.89,.92);
        row('crate',4,-20.8,5.3,1.4,0,.86);
        put('beacon',-16.9,7.5);
      }else{
        row('shellShop',3,17.8,-7.86,4.33,.12,.91);
        row('hive',5,17.2,-6.35,2.41,0,.75);
        row('beachchair',7,17,4.14,1.75,.08,.9,10);
        row('sandcastle',4,17.3,6.6,2.43,.18,.95);
        water.push([23,9.47,13.6,1.68]);
      }
    }else if(p.id==='chilli-ridge'){
      row('adobe',3,x-4.19,-7.93,4.16,0,.86);
      row('chilliStall',4,x-4.66,-2.6,3.04,0,.93);
      row('lanternStand',5,x-5.2,-.41,2.52,0);
      if(side<0){
        for(const z of [3.4,5.5,7.6]) row('pepperPot',7,-27.5,z,1.76,.08,.93);
        row('ridgeRock',4,-28,9,3.36,0,.76);
      }else{
        row('lanternArch',3,17.8,2.55,4.56,0,.94);
        row('table',5,17,5.2,2.6,0);
        row('popcornCart',4,18,7.77,3.08,0);
      }
    }else{
      row('townhouse',4,x-4.92,-7.71,3.22,0,.88);
      row('pennants',4,x-4.72,.24,3.04,0,.97);
      row('tree',5,x-5,8.4,2.52,0,.9);
      if(side<0){
        row('cornerShop',3,-26.4,-2.95,4.43,0,.8);
        row('bike',5,-27.1,3.2,2.48,0,.94,8);
        row('mailbox',6,-27.3,5,2.1,0);
        row('flowerbox',5,-27,6.61,2.32,0,.92);
      }else{
        row('paradeFloat',2,18.43,-2.67,7.32,0,.87);
        put('gazebo',22,4.62,1.2);
        row('feteGame',3,16.5,3.85,1.76,0);
        row('paradeCake',4,24.2,5.1,1.38,0);
      }
    }
  }
  const result={...p,tour:{names,stories},props,paths,water,bounds:{x0:-30,x1:30,z0:-10,z1:10}};
  cache.set(p,result);
  return result;
}
