import { counter, finishCafe, isCafeDelivery } from './cafe.js';
import { orient } from './engine.js';
import { itemName } from './catalogue.js';

// Rows run along Z, planes from floor to lid. Each letter is one physical copy.
// Uppercase denotes a second copy. # is a cutout and . is intentional air.
const snacks = {
  a:'apple', b:'banana', c:'cookiebox', d:'doughnut', e:'fried_egg', g:'grapes',
  l:'croissant', m:'muffin', p:'cheese', r:'carrots', s:'sandwich', t:'pretzel',
  w:'wrap', y:'yoghurt', o:'onigiri', u:'sushi',
};

const lessons = [
  ['Two for Tea','Tap the sandwich, then tap the box. You can also drag it.','ss/gg','s','sg'],
  ['Banana Boat','Leave a long strip for the banana.','bbb/ssm','bs','sm'],
  ['Standing Room','Choose the banana and tap Turn to stand it along the side.','bs/bs/ba','bs','sa'],
  ['One Bite Missing','Look for the missing corner before you drop.','#ss/ggm/bbb','sg','gm'],
  ['Biscuit Blanket','Save a square for the cookies. Undo lets you try again.','ccs/ccs/agg','cs','ag'],
  ['Crescent Moon','Tuck the sandwich into the bend of the croissant.','lll/lss/bbb','ls','sb'],
  ['Pretzel Pier','Turn moves the snack. Swivel turns your view a quarter turn.','#bbb/ttta/#tgg','bt','tg'],
  ['Sunny Side','Which snack could slip into the little gap beside the egg?','eee/eeg/ssg/arr','es','ra'],
  ['Secret Centre','The hole in the doughnut is just right for an apple.','ddds/dads/dddg/bbbg','ad','gb'],
  ['Butterfly Tin','Try fitting the two bent snacks together.','#lll#/slttt/sggta/rrbbb','lt','at'],
  ['Picnic Badge','Look for two long strips along the rim.','#bbb#/eeess/eettt/ggatm/#www#','eg','tm'],
  ['Mabel’s Parade','A feast for the whole crew. Start with the biggest snack.','#dddb#/sdadbg/sdddbg/lllttt/lrrmty/#wwwp#','ad','lt'],
];

const big = [
  ['Kite Picnic','Save a tiny snack for a tip, or tuck a pretzel stem there.','###t###/##ttt##/#yorla#/sswrlmp/#MwTll#/##wTT##/###T###','tl','rw'],
  ['Twin Lunch','Which snacks can reach across the narrow middle?','lllw##ggee/latw##bBee/LttwrRbBEe/LmtTrRbBEE/LLTT##ccEE/WWWT##ccss','lw','rb'],
  ['Crooked Counter','Try reserving a long arm of the tray for the widest snacks.','bBlr####/bBlr####/bBll####/ccgg####/ccwWWWtp/Tmweattt/TTweeuuu/Tsseeuuu','bl','ew'],
  ['Cake Stand','Keep a narrow path through the stem of the stand.','bbbccytrr/RRgccttss/#aguuwtp#/###uuw###/###uuw###/##eeSSl##/#eeelllo#','bc','uw'],
  ['Courtyard','The middle is open to the table. Pack around the courtyard.','wlbbbBBB/wlWWWtrr/wllotttT/eeL##RTT/eeL##RsT/EeLLSSsO/EEuuugcc/EEuuugcc','wl','rt'],
  ['Ribbon Road','Use the two turns of the ribbon to guide the bent snacks.','wwwccbBBBl/ssoccbtlll/####ebttCC/####eetaCC/Luuuee####/LuuumT####/LLggTTTWWW','wc','bt'],
  ['Night Train','Leave a long strip between the two wheel wells.','bbbwlllBsee/pWrwlccBsee/gWrwtccBLGe/gWRtttLLLGT/SPRuuuCCaTT/S##uuuCC##T','bw','lc'],
  ['Banquet Wings','Make room for Mabel’s final feast on both sides of the table.','#wwwb##rccR#/sBWSbCCrccRa/sBWSbCCtttgg/GBWllLLLtmTp/GeeelLyYEETT/#eeMl##EEET#','wb','lt'],
  ['Orchard Square','Try the long snacks on opposite edges. Drag through Turn above to rotate.',
    'ssbbb/ggacc/lllcc/lmwww/rryop','lc','sg','sgwww/sgacc/lllcc/lmbbb/rryop'],
  ['Market Strip','Save space between the pretzel and the edge for a long snack.',
    'ssccrr/ggccma/tttbbb/ytwwwp','tw','sg','sgccrr/sgccma/tttwww/ytbbbp'],
  ['Missing Corners','Use the two notches to line up the cookie box.',
    '#bbb##/#accss/rrccgg/lllttt/lwwwto/#yApm#','lt','sg','#www##/#accsg/rrccsg/lllttt/lbbbto/#yApm#'],
  ['Picnic Bridge','Which long piece can bridge the two lunch trays?',
    'sscc##rr/ggcc##ma/lllbbbGG/lwww##yp/RRSS##oM','lc','sg','sgcc##rr/sgcc##ma/lllwwwGG/lbbb##yp/RRSS##oM'],
  ['Orchard Heart','Try a pretzel stem or the tip of a croissant in the point.',
    '#cc#ss#/accggty/wwwlltt/#rrTlt#/##TTl##/###T###','lt','gs',
    '#rr#ss#/wwwggcc/TTTatcc/#Tlltt#/##ylt##/###l###'],
  ['Mabel’s Mug','Leave a narrow strip for the handle. Keep the hole clear.',
    'uuuccw##/uuuccwLL/lllamw#L/ltbUUU#L/ttbUUUss/#tbgg###','tl','ca',
    'uuuLLL##/uuuLtwww/UUgttl#b/UUgmtl#b/UUccsllb/#accs###'],
  ['Windmill Picnic','Fit the two croissants around the bends of the sails.',
    '###tas#/###tts#/LLLtee#/Lcceeel/#ccglll/#rrg###/#bbb###','te','gl',
    '###rLs#/###rLs#/eeatLL#/eetttcc/#ebbbcc/#lll###/#lgg###'],
  ['Lantern Walk','Light the lantern with an apple. Save the loop for a bent piece.',
    '##LLL##/##L#e##/#dddee#/bdadeet/bdddott/bccsCCt/#ccsCC#/##ygm##/###g###','ad','gs',
    '##mLL##/##e#L##/#yeeLo#/CCeeddd/CCccdad/ssccddd/#ggbbb#/##ttt##/###t###'],
];

const gear = {
  p:'pillow', c:'camera', w:'wallet', s:'scarf', h:'shoes', t:'towel',
  g:'tag', f:'flask', k:'case', b:'book', n:'headphones', a:'pouch',
};
const away = [
  ['Ticket Pocket','Mabel is taking the seaside train. Nest the camera in her pillow.','pcpg/pppw/sssw','w','pc'],
  ['Platform Change','Fit the shoes around the wheel well. Keep the ticket handy.','#hhg/hhbb/ttaa/ttww','hg','ta'],
  ['Window Seat','Save a spot for the luggage tag. A little space can stay empty.','nnnbb/ng.aa/sssww','ng','ba'],
  ['Overnight Bag','Leave a full column for the flask. Hold Peek to check the towel.',['ttf/tta/bba','wwf/sss/cg.'],'tf','sc'],
  ['Station Locker','The camera case has a raised end. Keep the souvenir tag clear.',['kktt/aatt/sssg','k.ww/bb../..c.'],'kt','sc'],
  ['Home Again','Pack the seaside tag beside the camera for the journey home.',['pcp./pppf/tta./tta#','.g../sssf/.hh./hh.#'],'pc','cg'],
];

export const collectionNames = {learn:'Little Lunch Lessons',away:'Weekend Away',big:'Big Table',cafe:'Bakery Hills Café'};
export const collectionOf = (level) => Object.hasOwn(collectionNames,level?.collection) ? level.collection : null;

function blueprint(catalogue,collection,n,[title,line,layout,request,pair]) {
  const key = collection==='away' ? gear : collection!=='cafe' ? snacks : !isCafeDelivery(n) ?
    {...snacks,q:'cup',v:'server',t:'tart',h:'milk',j:'cereal',n:'jam'} :
    {k:'c_cheese',b:'c_bread',m:'c_milk',p:n===7?'parcel_111':'parcel_211',h:'c_honey',s:'parcel_211'};
  const prop = letter => key[letter.toLowerCase()];
  const planes = [layout].flat().map(layer=>layer.split('/'));
  const blocked = [], pieces = new Map();
  planes.forEach((rows,y)=>rows.forEach((row,z)=>[...row].forEach((letter,x)=>{
    if (letter==='#') blocked.push([x,z,y]);
    else if (letter!=='.') {
      if (!pieces.has(letter)) pieces.set(letter,[]);
      pieces.get(letter).push([x,z,y]);
    }
  })));
  const items = [...pieces.keys()].map(prop);
  const solution = [...pieces.values()].map((cells,id)=>{
    const [x,z,y] = [0,1,2].map(axis=>Math.min(...cells.map(cell=>cell[axis])));
    const local = new Set(cells.map(([a,b,c])=>[a-x,b-z,c-y].join()));
    const tipped = collection==='cafe' && items[id]==='cereal';
    const rotation = [0,1,2,3].find(r=>{
      const pose = orient(catalogue[items[id]],r,tipped);
      return pose.cells.length===local.size && pose.cells.every(cell=>local.has(cell.join()));
    });
    if (rotation===undefined) throw new Error(title+' invalid pose for '+items[id]);
    return {id,x,z,y,rotation,...(tipped?{tipped}: {})};
  });
  const [first,second] = [...request].map(prop);
  const type = !second ? 'edge' : second==='doughnut' ? 'inside' : 'touch';
  const house = {type,prop:first,with:second,text:type==='edge' ?
    'Keep the '+itemName(first).toLowerCase()+' along the edge.' :
    'Put the '+itemName(first).toLowerCase()+(type==='inside'?' inside the ':' next to the ')+itemName(second).toLowerCase()+'.'};
  return {id:collection+'-'+String(n).padStart(2,'0'),world:1,host:'mabel',collection,n,title,line,
    fullGame:collection==='big' && n>2 && n!==9 && n!==10,
    rules:planes.length>1 ? ['fit','support','fragile'] : ['fit'],
    container:{id:'bento',clipped:blocked.length>0,size:[planes[0][0].length,planes[0].length,planes.length],blocked},
    items,solution,house,group:[...pair].map(prop)};
}

export function collections(catalogue) {
  return Object.entries({learn:lessons,away,big,cafe:counter}).flatMap(([key,list])=>
    list.map((row,i)=>{
      const board = blueprint(catalogue,key,i+1,row);
      if (row[5] && key==='big') {
        const other = blueprint(catalogue,key,i+1,[row[0],row[1],row[5],row[3],row[4]]);
        // Match identical copies in encounter order, even when the layout changes the tray order.
        const ids = board.items.map((_,i)=>i);
        board.secondSolution = other.solution.map(move=>{
          const i = ids.findIndex(id=>board.items[id]===other.items[move.id]);
          if (i<0) throw Error(board.id+' mismatched second layout');
          return {...move,id:ids.splice(i,1)[0]};
        });
      }
      return key==='cafe' ? finishCafe(board) : board;
    }));
}
