// A short authored route across the existing Village Green.
const base={y:0,rot:0,scale:1,phase:0,body:'round',pose:'stand',head:'cap',held:'none',
  shirt:5,legs:'#39496b',skin:'#c68a5e',hair:'#33251f'};
const figures=[
  {...base,id:0,kind:'cast',look:'mabel',x:-4.6,z:-1.7},
  {...base,id:1,kind:'object',look:'parcel',x:5.3,z:4.5},
  {...base,id:2,kind:'cast',look:'corgi',x:-2.5,z:3.8},
  {...base,id:3,kind:'npc',x:-3.2,z:.6,head:'straw',shirt:12},
  {...base,id:4,kind:'npc',x:3.1,z:1.4,head:'short',shirt:8},
  {...base,id:5,kind:'npc',x:6.9,z:.6,head:'beanie',shirt:10},
];
export const practiceClues=[
  'Find Granny Crumb beside the market stall.',
  'Drag to look right of the bandstand. Find the parcel by the crates.',
  'Look near the hay for corn-cob earmuffs. Hint can show you where to search.',
];
export function makePractice(place) {
  return {figures:figures.map(figure=>({...figure})),targets:[0,1,2],golden:null,
    bounds:place.districts[0].bounds,seed:0,count:figures.length};
}
