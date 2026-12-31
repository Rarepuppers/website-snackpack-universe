import {target} from './targets.js?v=10';

// One coordinate system for the two facing pages. Each card crops the same
// pixels the player searches. Octagonal bounds trim the corners of busy crops.
const panel=1774, width=panel*2, height=887;
function page(offset) {
  return (id,name,clue,x,y,w,h)=>{
    const dx=Math.round(w*.17), dy=Math.round(h*.17);
    const points=[[dx,0],[w-dx,0],[w,dy],[w,h-dy],[w-dx,h],[dx,h],[0,h-dy],[0,dy]];
    return target(id,name,clue,points.map(([u,v])=>[offset+x+u,y+v]),width,height);
  };
}
const fair=page(0), farm=page(panel);
const village=[
  fair(1,'Bread wagon','A wooden cart piled high with loaves beside the mill.',336,399,142,94),
  fair(2,'Red bicycle','Two thin wheels and no rider. Look by the bridge.',554,446,114,86),
  fair(3,'Balloon seller','Find the man in an orange vest holding a fistful of strings.',690,462,51,126),
  fair(4,'Little angler','A straw hat and a fishing rod at the end of a jetty.',111,670,62,104),
  fair(5,'Violinist','He plays beside an open case, away from the marching band.',989,426,79,129),
  fair(6,'Sleeping pup','A floppy ear rests on a red checked blanket.',813,786,79,43),
  fair(7,'Pumpkin champion','Find the prize rosette pinned to the giant pumpkin.',1481,629,43,50),
  fair(8,'White rabbit','Long white ears between the pumpkins.',1556,759,60,55),
  fair(9,'Drummer','A white drum marching in front of a fountain.',923,342,56,107),
  fair(10,'Apple picker','I wear a pink skirt on the ladder behind the prize pumpkin.',1533,276,64,104),
  fair(11,'Paper boat','A folded white sail below the bridge.',251,793,47,28),
  fair(12,'Blue dancer','A navy skirt fans out between two couples.',1043,329,71,100),
  fair(13,'Sheepdog','Black and white, running between tractor and fence.',1322,412,72,52),
  fair(14,'Butterfly net','A net dips into the stream beside a girl in a red dress.',476,777,37,44),
  fair(15,'Duck booth','Rows of yellow ducks under a blue striped canopy.',1342,162,139,108),
  fair(16,'Picnic piglet','Pink snout, floppy ears, just beyond the prize pumpkin.',1611,733,91,49),
];
const riddles=[
  fair(1,'River watcher','I stand on long legs in the stream. My neck bends like an S.',29,530,62,76),
  fair(2,'Oven tender','My paddle reaches into the flames. A shelf of rolls is at my back.',332,250,53,111),
  fair(3,'Big brass','My golden horn has the widest mouth in the parade.',970,285,49,69),
  fair(4,'Wheel rider','We sit in the yellow gondola at the very top of the fair.',1588,3,52,48),
  fair(5,'Hay rider','I sit high on a mound of hay behind the driver.',1425,307,46,62),
  fair(6,'Garden guard','I have straw for hands and a bird could perch on my hat.',1640,461,106,144),
  fair(7,'Water birds','We are tiny yellow swimmers below the stone bridge.',380,766,48,35),
  fair(8,'Wheelbarrow','I carry a pumpkin on a single wheel near the pie stalls on the village side.',1240,765,106,68),
];
const golden=fair(101,'Golden cheese','Two golden cheese wheels stacked at the stall beside the picnic.',956,718,67,67);
const wheel=fair('gag:waterwheel','Mill wheel','Water turns the mill and the bakers get their flour.',40,254,161,213);
const bell=fair('gag:bell','Carousel','The painted horses are ready for another ride!',645,146,201,172);
const country=[
  farm(17,'Steam engine','Look for the red locomotive puffing past the barn.',784,357,179,167),
  farm(18,'Roof rooster','A tiny bird keeps watch on top of the red barn.',649,1,54,50),
  farm(19,'Lifebuoy','Red and white stripes hanging from the wooden pier.',911,751,45,61),
  farm(20,'Honeycomb','A golden frame is held up between two beekeepers.',1527,490,62,56),
  farm(21,'Wool basket','A round basket heaped with fleece at the shearing stage.',466,450,61,57),
  farm(22,'Striped sail','The miniature sailboat with a red stripe near the pier.',798,624,63,71),
  farm(23,'Balloon passengers','Look up for a wicker basket carrying four adventurers.',1591,157,115,85),
  farm(24,'Pie trophy','A gold cup with two handles on the checked judging table.',1445,603,51,73),
  farm(25,'Pinwheel','A little rainbow wheel held high by the railway curve.',960,488,38,38),
  farm(26,'Hayloft helper','Who is using a fork high in the red barn?',656,126,91,72),
  farm(27,'Dairy cans','Silver milk churns beside the old wagon wheel.',997,265,56,67),
  farm(28,'Pond puppy','A small spotted dog sitting between the two children on the pier.',1040,720,58,55),
  farm(29,'Sheep shearer','A man in a dark cap clips a sheep under the blue canopy.',357,354,106,106),
  farm(30,'Bunting tent','Find the striped roof with triangular flags above the wool show.',330,236,258,97),
  farm(31,'Trackside child','A child in a straw hat crouches beside the flowers by the tracks.',975,571,66,82),
  farm(32,'Picnic lantern','A small light glows on the fishing pier, left of the children.',919,692,44,60),
];
const farmRiddles=[
  farm(9,'Wagon horse','A cart full of hay follows my tail. A train passes my nose.',739,275,99,125),
  farm(10,'Honey house','I have a yellow lid and stand furthest right in the apiary.',1666,496,79,94),
  farm(11,'Apple twins','We peek out together between the apple trees above the sheep show.',180,90,39,43),
  farm(12,'Lost rope','I hang in loops from a post behind the girl fishing on the pier.',1173,692,42,83),
  farm(13,'First prize','I have blue tails and hang below the very first pie judge in a white apron.',1279,626,37,73),
  farm(14,'Shepherd','I have four paws and watch the sheep beside the apple ladders.',173,399,79,54),
  farm(15,'Barn light','I glow between the rooster and the man working upstairs.',680,78,27,34),
  farm(16,'Sunflower','I have a dark face and golden petals. I lean beneath the judges’ table.',1300,722,60,57),
];
const sails=farm('gag:windmill','Windmill','The mill grinds grain for the pie contest.',1173,3,208,179);
const common={
  width,height,image:'festival-overview.webp',detail:'festival.webp',
  alt:'Two facing pages of harvest celebrations, from the village mill and fair to the farm railway and pie show.',
  start:{zoom:2.6,x:.205,y:.52}, golden,secrets:[wheel,bell,sails],
  districts:['Mill bridge','Fairground','Farm railway','Pie show'],
};
export const festival={
  ...common,id:'festival',href:'festival.html',title:'Bakery Hills Festival',
  saveKey:'whoshiding_storybook_festival_v1',
  targets:[...village.slice(0,5),...country.slice(0,4),...village.slice(5,10),...country.slice(4,9),
    ...village.slice(10),...country.slice(9)],
};
export const detective={
  ...common,id:'festival-detective',href:'festival-detective.html',title:'Festival Detective',
  saveKey:'whoshiding_storybook_detective_v1',riddles:true,
  targets:riddles.flatMap((card,i)=>[card,farmRiddles[i]]),
};
