import {target} from './targets.js?v=10';

const width=7096,height=1774;
const panels=['1a','2a','3a','4a','1b','2b','3b','4b'].map((key,i)=>({
  key,x:i%4*1774,y:i<4?0:887,w:1774,h:887,file:'fair-'+key+'.webp',
  name:['mill','carousel','orchard','balloon field','bridge','market','pumpkin patch','pie show'][i]
}));

// Coordinates on half-size proofs: panel, horizontal centre, foreground edge,
// full sprite height, fraction showing and edge profile offsets (left to right).
// The same visible polygon drives the cut-out mask and the touch test.
const cast=[
  ['Corgi-on-the-Cob','Look for corn on both ears.','Pop! A kernel for you!','easy',
    ['2b',74,157,70,.84,[4,2,-1,-2,-4]],['3b',382,393,68,.89,[5,-3,-6,-3,2]]],
  ['Panda-Cake','Look for black ears and a stack of pancakes.','Time to flip the pancakes!','medium',
    ['1a',351,139,70,.59,[-10,-9,3,-2,-2]],['4b',109,214,67,.59,[5,-5,-9,-3,6]]],
  ['Honey-Beats','Look for a bear in a backwards blue cap and stripes.','One, two, three, four!','easy',
    ['2b',524,154,60,1],['4a',807,194,69,.89,[4,-3,-4,-6,0]]],
  ['Foxy-Lox','Two pointed ears peek out of orange fur.','A splash of colour!','hard',
    ['3a',640,102,83,.43,[2,-6,-3,-4,3]],['1b',311,294,79,.48,[-1,-2,0,1,2]]],
  ['Pork-ulele','Find the pig with a little wooden ukulele.','Shall we play an encore?','medium',
    ['2a',160,196,72,.69,[0,0,-1,-2,-4]],['3b',611,175,71,.66,[-4,3,0,-6,-7]]],
  ['Belgian-Waffle','A blue jay wears a crown of blueberries.','Next stop, the bakery roof!','easy',
    ['2a',757,68,56,1],['4b',260,286,49,.93]],
  ['Snack-Spector','Find a green detective cap above a black eye mask.','Case closed!','hard',
    ['1b',844,252,85,.42,[3,-4,4,-1,0]],['3a',184,303,77,.49,[0,-3,1,1,-1]]],
  ['Granny Crumb','Look for a silver bun and round glasses.','Fresh bread for everyone!','medium',
    ['1a',420,114,77,.66,[-2,-2,-1,0,-1]],['4b',265,153,65,.66,[1,0,-1,-2,-4]]]
];
const objects=[
  ['Red kettle','Look for white dots and a curved spout.','easy',['1a',686,247,42,1]],
  ['Blue-striped sock','One woolly sock has gone missing.','medium',['1b',206,337,52,.66,[-1,-3,-3,0,2]]],
  ['Wooden duck','This little duck rolls instead of swimming.','easy',['4b',520,373,42,1]],
  ['Tiny trumpet','Look for three little valves.','medium',['4a',554,245,44,.69,[4,1,-1,-2,3]]],
  ['Green boot','Look for a buckle and a mud-proof sole.','easy',['3b',535,403,39,1]],
  ['Heart key','Its golden handle is a heart.','hard',['2b',339,369,83,.43,[4,0,-1,-2,0]]],
  ['Chipped teacup','Find a flower and a chip in the rim.','medium',['4b',321,325,56,.66,[1,-2,-4,0,3]]],
  ['Yellow kite','Three bows trail behind a diamond.','easy',['4a',374,104,53,1]],
  ['Paper boat','A folded sheet is sailing downstream.','medium',['1b',468,357,51,.68,[3,2,-1,2,1]]],
  ['Purple umbrella','A curved handle hides below a flowery canopy.','medium',['2a',675,405,60,.64,[4,0,-3,2,-2]]],
  ['Star jam','Find the jam jar with a checked lid and string bow.','hard',['3a',551,392,80,.45,[0,-4,-5,-4,0]]],
  ['Toy windmill','Find five colourful spinning sails.','hard',['3b',817,375,86,.45,[1,0,-3,0,1]]],
  ['Golden croissant','Look for a buttery crescent among the bread at the mill.','hard',['1a',788,239,62,.49,[0,-1,-2,0,1]]]
];
function piece(row,id,ratio,spot){
  const [name,clue,reply,difficulty,first,second]=row;
  const [key,cx,edge,h,fraction,profile=[0,0,0,0,0]]=spot&&second?second:first;
  const panel=panels.find(p=>p.key===key);
  const w=Math.round(2*h*ratio);
  const x=panel.x+cx*2-w/2,y=panel.y+Math.round(2*(edge-h*fraction));
  const line=profile.map((dy,i)=>[w*i/(profile.length-1),Math.min(2*h,Math.round(2*(h*fraction+dy)))]);
  const points=[[0,0],[w,0],...line.reverse()];
  const file=suffix=>'fair-'+(id===101?'gold':id+(id<=8?'-'+suffix:''))+'.webp';
  return {...target(id,name,clue,points.map(([dx,dy])=>[x+dx,y+dy]),width,height),
    cast:id<=8,hard:difficulty==='hard',reply,landmark:panel.name,x,y,w,h:h*2,
    clip:'polygon('+points.map(([a,b])=>a+'px '+b+'px').join(',')+')',
    hiddenPose:file(spot?'b':'a'),foundPose:file('found'),card:file('card')};
}
// Height is authored. Keep the aspect ratio of each cropped pose.
const ratios=[[.929,.795,.804,.79,.817,.906,.804,.741],[1.358,1.109,1.093,1.191,1.014,1.062,1.082,.973]];
const items=objects.map(([name,clue,difficulty,at],i)=>piece([name,clue,null,difficulty,at],i===12?101:i+9,
  [.951,.777,.996,1.71,.893,.893,1.295,1.004,1.191,1.032,.897,.786,1.374][i],0));
const golden=items.pop();
const targets=[];
function place(spot){
  const people=cast.map((row,i)=>piece(row,i+1,ratios[spot][i],spot));
  const byId=new Map([...people,...items].map(t=>[t.id,t]));
  // Keep references held by the tray and picker valid when replay moves the cast.
  const order=[1,3,9,11,6,2,13,5,16,8,10,12,15,17,18,4,7,14,19,20];
  order.forEach((id,i)=>{
    if(targets[i])Object.assign(targets[i],byId.get(id));
    else targets.push(byId.get(id));
  });
}
place(0);
export const fair={
  id:'whos-at-the-fair',href:'whos-at-the-fair.html',title:'Who’s at the Fair?',
  image:'fair-overview.webp',alt:'Eight scenes at the harvest fair, from the mill to the pie show.',
  saveKey:'whoshiding_storybook_whos_at_the_fair_v1',width,height,panels,targets,golden,secrets:[],place,
  start:{x:.32,y:.73,zoom:2.8}
};
