// Artistic local time. No location, weather feed or simulation clock.
const bands = [[300,"predawn"],[360,"sunrise"],[450,"day"],[990,"golden"],[1110,"dusk"],[1260,"moon"]];
export function skyAt(minute, reduced=false) {
  let from="moon";
  for (const [start,to] of bands) {
    if (minute < start) break;
    if (!reduced && minute < start+30) {
      const t=(minute-start)/30;
      return {from,to,mix:t*t*(3-2*t)};
    }
    from=to;
  }
  return {from,to:from,mix:0};
}

export function skyPalette([day,golden,rain,dusk]) {
  const moon={...rain,rain:0,sun:"#9ecbff",sunI:1.12,hemiSky:"#738bc0",hemiI:.64,
    bgTop:"#142340",bgBot:"#536997",fog:"#354467",exposure:1,grade:[.79,.94,1.16]};
  const predawn={...moon,night:.74,sunDir:[2,1.5,-4],sun:"#efc2de",bgTop:"#555580",
    bgBot:"#eca798",fog:"#846e88",hemiGround:"#86687b",motes:.25};
  const sunrise={...day,sunDir:[3,1.6,-4],sun:"#ffcd99",sunI:2.55,hemiSky:"#ffddda",
    bgTop:"#93afdb",bgBot:"#ffc7a0",fog:"#f1cbbc",grade:[1.04,.99,1],beams:.74};
  // Second value selects the existing baked bounce map.
  return {moon:[moon,2],predawn:[predawn,3],sunrise:[sunrise,1],day:[day,0],golden:[golden,1],dusk:[dusk,3]};
}

export const roomFill={
  nook:["#ffd398",.58], hollow:["#b39aff",.42], stillwater:["#b4edff",.32],
  sunstone:["#ffce86",.36], cloud:["#c9ecea",.28], oven:["#ff994d",.85]
};
