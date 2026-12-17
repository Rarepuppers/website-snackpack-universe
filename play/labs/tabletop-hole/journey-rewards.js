// Keep discoveries independent of stars, campaign times and the purchase itself.
export const JOURNEY_RIMS = {
  honeycomb:{name:"Honeycomb",colors:["#ef9141","#ffe094"],trim:"#fff5bf",area:3,hint:"Reach the Kitchen"},
  horizon:{name:"Blue Horizon",colors:["#12678e","#5ed5cf","#105184","#95e7dc"],trim:"#ffd679",area:7,hint:"Leave the city"},
  aurora:{name:"Aurora",colors:["#5343ae","#ba7efb","#48dacf","#2761b8"],trim:"#d4fffa",area:12,hint:"Reach Orbit"},
  macchiato:{name:"Mabel’s Mocha",colors:["#652c23","#ffd08d","#9a4d2e","#fff1d3"],trim:"#ecab48",area:19,hint:"Return to Mabel’s coffee"}
};
export const SAMPLE_AREAS = 3;

export function discover(save,area) {
  const previous = save.journeyBest || 0;
  if (area <= previous) return;
  save.journeyBest = area;
  return Object.values(JOURNEY_RIMS).find(r=>r.area===area);
}

export function journeyLevel(route,owned) {
  if (owned) return route;
  return {...route,sample:true,layers:route.layers.slice(0,SAMPLE_AREAS-1)};
}
