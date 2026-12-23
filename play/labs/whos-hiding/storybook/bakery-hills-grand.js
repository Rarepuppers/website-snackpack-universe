import {target} from './targets.js?v=10';

const width=3272, height=941, rightX=1600;
// Each polygon is traced in its original illustration before translating the orchard into the panorama.
function piece(offset,id,name,clue,points) {
  return target(id,name,clue,points.map(([x,y])=>[x+offset,y]),width,height);
}

const left = [
  piece(0,1,'Granny Crumb','Silver bun, white apron and a long loaf by the bakery door.',[[396,384],[408,352],[440,343],[473,347],[500,370],[497,413],[507,418],[538,412],[554,428],[552,454],[531,467],[512,474],[520,518],[532,550],[511,567],[430,564],[405,552],[400,510],[417,467],[420,426],[401,411]]),
  piece(0,2,'Purple-ribbon parcel','A brown box with a purple bow on a low wall.',[[150,761],[188,747],[191,730],[227,728],[247,746],[271,733],[293,741],[299,756],[325,757],[331,812],[299,824],[245,841],[201,836],[152,816]]),
  piece(0,3,'Corgi-on-the-Cob','An orange-and-cream corgi with corn-cob earmuffs.',[[673,579],[686,557],[685,524],[699,485],[720,466],[748,462],[774,480],[788,508],[795,539],[784,574],[787,609],[769,625],[740,630],[711,617],[686,606]]),
  piece(0,4,'Green kettle','A leafy green kettle on red gingham.',[[765,636],[773,616],[795,604],[825,604],[847,621],[852,649],[853,685],[841,699],[783,703],[767,690],[769,662],[754,639]]),
  piece(0,5,'Checked umbrella','Blue and cream checks above a tea table.',[[916,245],[933,221],[966,201],[1007,192],[1037,185],[1075,192],[1108,211],[1128,233],[1131,252],[1118,262],[1086,262],[1052,267],[1028,261],[1000,269],[961,264],[929,262]]),
  piece(0,6,'Pork-ulele','A pink pig playing a little blue ukulele.',[[1188,610],[1195,583],[1200,555],[1220,539],[1250,534],[1278,532],[1310,542],[1319,570],[1306,588],[1322,596],[1316,613],[1295,615],[1291,647],[1278,664],[1249,664],[1233,651],[1207,657],[1195,642]]),
  piece(0,7,'Tuppence','A cat with black and white fur and a yellow neckerchief.',[[940,740],[948,715],[961,715],[962,690],[949,655],[960,625],[975,633],[996,629],[1021,618],[1034,632],[1037,657],[1043,674],[1031,697],[1044,716],[1036,743],[1033,767],[1004,773],[972,769],[951,760]]),
  piece(0,8,'Toy duck','A wooden duck with bright red wheels.',[[1329,801],[1344,790],[1364,789],[1355,774],[1363,759],[1383,755],[1400,760],[1413,774],[1426,778],[1425,790],[1410,792],[1411,807],[1426,821],[1447,825],[1445,839],[1430,843],[1416,841],[1415,855],[1398,861],[1373,868],[1351,855],[1338,843],[1326,820]]),
  piece(0,9,'Balloon seller','A red cap and a blue-striped balloon toy.',[[1153,374],[1178,342],[1211,321],[1243,336],[1243,311],[1262,299],[1289,296],[1308,315],[1319,343],[1303,371],[1303,399],[1283,407],[1276,450],[1256,465],[1255,514],[1230,518],[1193,507],[1181,481],[1179,440],[1172,417],[1156,406]]),
];

const golden = piece(0,101,'Golden snack','An oversized golden croissant rests on the bakery’s upper window ledge.',
  [[392,177],[400,161],[415,153],[434,154],[451,162],[463,176],[453,190],[418,193],[395,188]]);
const counterBell = piece(0,'gag:counter-bell','Counter bell','The bakery bell says the next batch is ready.',
  [[185,636],[194,625],[200,613],[214,601],[230,601],[242,615],[254,637],[248,649],[214,657],[185,650]]);

const orchard = [
  piece(rightX,10,'Honey-Beats with honey','Find the blue-capped bear holding up a honey jar at the orchard stall.',
    [[415,411],[426,379],[451,358],[493,355],[522,365],[540,390],[552,406],[565,387],[594,384],[611,395],[615,433],[608,456],[577,468],[548,484],[563,513],[523,532],[481,519],[445,518],[438,501],[449,467],[427,456]]),
  piece(rightX,11,'Judges’ trophy','Find what the three judges are scoring at the green-and-white tent.',
    [[1348,195],[1358,185],[1372,193],[1390,177],[1396,166],[1406,168],[1410,181],[1428,192],[1444,185],[1454,196],[1451,216],[1439,232],[1428,235],[1417,259],[1425,270],[1426,285],[1373,285],[1375,272],[1387,260],[1383,245],[1370,235],[1357,228],[1347,216]]),
  piece(rightX,12,'Picnic blanket','A red-check blanket rolled up and buckled to the hay wagon.',
    [[511,226],[524,216],[607,216],[622,225],[626,255],[619,276],[607,285],[524,282],[508,271],[507,249]]),
  piece(rightX,13,'Nana Naan','A goat with white fur, curved horns and a purple scarf with yellow flowers.',
    [[730,590],[743,582],[752,600],[774,596],[800,581],[786,570],[788,556],[821,540],[794,526],[794,512],[811,501],[827,503],[845,515],[856,495],[871,495],[888,510],[893,524],[915,521],[928,525],[923,543],[934,555],[930,574],[909,588],[905,602],[913,632],[917,648],[902,656],[878,665],[873,723],[851,735],[840,717],[819,734],[805,727],[801,699],[788,710],[781,727],[763,729],[755,718],[743,723],[733,711],[728,667],[732,627],[738,614]]),
  piece(rightX,14,'Panda-Cake','Look for the pancake-loving panda behind a stack with a square of butter.',
    [[881,754],[889,720],[914,685],[930,652],[948,629],[973,609],[991,595],[1005,598],[1016,610],[1047,615],[1064,606],[1080,613],[1091,635],[1088,659],[1106,672],[1127,686],[1148,722],[1155,768],[1148,812],[1127,843],[1123,882],[1094,903],[1072,907],[1053,868],[1031,841],[1006,821],[975,816],[944,787],[905,775]]),
  piece(rightX,15,'Turquoise watering can','A turquoise can with pale leaves at the flower stall.',
    [[1470,515],[1485,508],[1496,518],[1492,532],[1514,544],[1516,520],[1532,505],[1558,496],[1585,501],[1600,514],[1608,535],[1604,560],[1590,576],[1582,591],[1554,601],[1519,598],[1510,587],[1512,574],[1484,548],[1473,536]]),
  piece(rightX,16,'Orchard boot','One green boot with a gold buckle, left on a wooden bench.',
    [[1377,645],[1412,641],[1437,646],[1438,662],[1435,682],[1433,711],[1436,729],[1421,740],[1362,739],[1339,732],[1330,722],[1333,711],[1344,703],[1362,698],[1370,676]]),
  piece(rightX,17,'Judge Russet','An orange flower on his jacket and an apple held up beside the scale.',
    [[985,349],[999,330],[1029,316],[1057,314],[1080,322],[1077,338],[1091,347],[1109,371],[1112,398],[1131,400],[1139,383],[1129,370],[1134,354],[1160,345],[1176,355],[1175,373],[1179,387],[1168,398],[1160,417],[1145,450],[1156,501],[1137,514],[1031,511],[1018,495],[1012,451],[1028,420],[1005,406],[994,383]]),
];

const windmill=piece(rightX,'gag:windmill','Orchard windmill','The windmill above the judging tent turns with the orchard breeze.',
  [[1109,69],[1115,63],[1129,60],[1140,67],[1144,76],[1138,86],[1127,92],[1115,87],[1111,80]]);
const appleBasket=piece(rightX,'gag:orchard','Orchard basket','The orchard pickers saved the brightest apples for the fair.',
  [[385,804],[392,782],[403,767],[409,738],[423,711],[445,696],[466,692],[481,701],[493,721],[505,752],[522,784],[529,808],[513,827],[475,839],[425,837],[397,826]]);

export const grand={
  id:'bakery-hills-grand', href:'bakery-hills-grand.html', title:'Bakery Hills Grand Hunt',
  image:'bakery-hills-grand-overview.webp', detail:'bakery-hills-grand.webp',
  alt:'A panoramic harvest fair with a bakery, an apple orchard, a judging tent and a flower stall.',
  saveKey:'whoshiding_storybook_bakery_grand_v1',
  width, height, start:{zoom:1.85,x:.27,y:.53,notice:'Start at the bakery. Use Fit page to see the whole fair.'},
  targets:[...left.slice(0,5),orchard[0],left[5],orchard[1],left[6],orchard[2],left[7],orchard[3],left[8],...orchard.slice(4)],
  golden, secrets:[counterBell,windmill,appleBasket],
};
