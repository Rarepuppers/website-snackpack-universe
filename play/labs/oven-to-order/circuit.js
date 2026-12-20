// Counter kitchens use their own tills. Only earned stars link the stops.
export const stops=[
  {id:'pizza',name:'Ridge Pizzeria',host:'Crispin Zest',place:'Chilli Ridge',icon:'🍕',color:'#a43729',
    menu:[['Margherita',12,'Stretch dough','Spread tomato','Add mozzarella','Bake'],['Garden slice',19,'Stretch dough','Layer peppers','Add basil','Bake'],['Volcano',29,'Stretch dough','Spread chilli','Add hot honey','Bake','Slice']]},
  {id:'ice',name:'Ice Cream Parlour',host:'Yolanda Frost',place:'Frosty Pass',icon:'🍨',color:'#66519b',
    menu:[['Vanilla cone',10,'Pick cone','Scoop vanilla','Add sprinkles'],['Berry swirl',17,'Pick cup','Scoop berry','Swirl cream','Add berries'],['Banana split',26,'Split banana','Scoop vanilla','Scoop cocoa','Drizzle fudge','Add cherry']]},
  {id:'cafe',name:'Quayside Café',host:'Bea Beacon',place:'Moonbeam Quay',icon:'☕',color:'#11615d',
    menu:[['Flat white',11,'Grind beans','Pull shot','Steam milk','Pour'],['Honey mocha',18,'Pull shot','Stir cocoa','Steam milk','Drizzle honey'],['High tea',31,'Steep tea','Toast scones','Whip cream','Add jam','Set tray']]},
  {id:'sushi',name:'Market Sushi',host:'Night Owl Nora',place:'Midnight Market',icon:'🍣',color:'#26497d',
    menu:[['Cucumber roll',12,'Lay nori','Spread rice','Add cucumber','Roll'],['Avocado fan',18,'Shape rice','Fan avocado','Wrap nori','Add sesame'],['Festival boat',32,'Shape rice','Slice salmon','Roll cucumber','Add ginger','Arrange boat']]},
  {id:'hotel',name:'Grand Hotel',host:'Brie Fromage',place:'Dairy Dunes',icon:'🏨',color:'#843461',
    menu:[['Breakfast tray',15,'Toast bread','Pour juice','Fold omelette','Ring bell'],['Room service',23,'Grill cheese','Toss salad','Set tray','Call lift','Deliver'],['Gala dinner',36,'Bake rolls','Plate mains','Slice cake','Set tables','Light candles','Ring bell']]}
];
export const ranks=['Apprentice','Second recipe','Table service','Signature recipe','Sous chef'];
const stopMask=value=>Number.isInteger(value)&&value>=0&&value<=7?value:0;
export function stampCount(till){
  return [1,2,4].filter(bit=>till.stamps&bit).length;
}
export function stamp(till,index){
  if(![0,1,2].includes(index)||till.stamps&(1<<index))return 0;
  till.stamps|=1<<index;
  const reward=till.stamps===7?50:10;
  till.cash+=reward;
  return reward;
}
export function loadTill(raw){
  const num=(v,max=1e9)=>Number.isSafeInteger(v)&&v>=0?Math.min(max,v):0;
  const stamps=stopMask(raw?.stamps);
  return {stamps,cash:num(raw?.cash),sold:num(raw?.sold),level:num(raw?.level,20),best:num(raw?.best),ribbons:num(raw?.ribbons,3)};
}
export const stars=t=>Number(t.sold>=5)+Number(t.level>=8)+Number(t.level===20);
export const cost=t=>Math.round(30*1.22**t.level);
export const upgrade=t=>ranks[t.level]??(t.level%2?'Crew speed +10%':'Tips +10%');
export function build(t){
  if(t.level===20||t.cash<cost(t))return false;
  t.cash-=cost(t); t.level++; return true;
}
export function ticket(stop,t,offset=0){
  const n=t.sold+offset;
  const vip=(n+1)%7===0;
  const dish=stop.menu[n%(t.level>=4?3:t.level>=2?2:1)];
  return {dish:dish[0],steps:dish.slice(2),vip,value:Math.round(dish[1]*(vip?2:1)*(1+Math.max(0,Math.floor((t.level-3)/2))*.1))};
}
export function action(run,index){
  const {order,till}=run;
  if(index!==run.step)return false;
  if(run.step++<order.steps.length)return true;
  till.cash+=order.value; till.sold++;
  run.order=ticket(run.stop,till);
  run.step=0;return true;
}
export function podium(t,score){
  t.best=Math.max(t.best,score);
  t.ribbons=[5,10,15].filter(n=>t.best>=n).length;
}
export const pace=(t,total)=>1.9/(1+Number(t.level>=5)*.5+Math.max(0,Math.floor((t.level-4)/2))*.1+Math.floor(total/5)*.1);

// Each stop offers a different optional manual technique. Crew can always finish a standard order.
export function technique(run){
  const {stop,order,step,age,manual,till}=run;
  switch(stop.id){
    case 'pizza':return ['Hot crust · Tap Bake within 2s of the prompt',order.steps[step]==='Bake'&&age<=2];
    case 'ice':return ['Cold rush · Serve within 6s of starting',step===order.steps.length&&run.duration<=6];
    case 'cafe':return ['Barista · Finish every step by hand',step===order.steps.length&&manual===step];
    case 'sushi':return ['Perfect roll · Do 2 steps yourself, then serve without mistakes',step===order.steps.length&&!run.miss&&manual>=2];
    case 'hotel':return ['Express lift · Deliver every third order by hand',step===order.steps.length&&(till.sold+1)%3===0];
  }
}
