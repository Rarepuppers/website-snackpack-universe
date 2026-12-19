// Engraved field badges. Match the subject first, then its equipment family.
const motifs:[RegExp,string][]=[
 [/warhead|rocket|missile/,"M15 24V14l5-7 5 7v10l5 6-10-3-10 3ZM15 16h10M18 30l2 4 2-4"],
 [/cycler|spin|roll/,"M11 17a10 10 0 0119 2l-6-4m5 8a10 10 0 01-19-2l6 4M16 20l4-4 4 4-4 4Z"],
 [/catalyst|reactor/,"M8 16l12-8 12 8-4 14H12ZM8 16l12 6 12-6M20 22v10M17 15l3-3 3 3-3 3Z"],
 [/thruster|boost/,"M12 9h16l-3 9 5 5H10l5-5ZM15 18h10M14 26l2 4m4-4v8m6-8-2 4"],
 [/drill|mine/,"M9 8h22v6H9ZM12 14l8 19 8-19M14 20l13-3m-11 8 8-2"],
 [/lens/,"M9 17a9 9 0 1118 0 9 9 0 11-18 0M24 24l8 8M14 17l3-4h4"],
 [/gauntlet|grip|knuckle/,"M10 18v-5l4-2 3 4V9h5v6l2-5h4v8h4l-4 10H14ZM14 28v4h14v-4M10 18l11 4"],
 [/barrel|cannon/,"M7 25l15-15 8 8-15 15ZM20 12l5-5 8 8-5 5M11 21l8 8M15 17l8 8"],
 [/siphon|vamp|blood/,"M20 7Q2 26 20 32Q38 26 20 7ZM15 22l5 5 5-5m-5 4V16"],
 [/magnet|scrap|harvest|salvage/,"M10 9h7v15a3 3 0 006 0V9h7v15a10 10 0 01-20 0ZM10 15h7m6 0h7"],
 [/shoe|speed|dash|move|runner|stride|path/,"M9 24l6-14 7 3 1 8 9 5v4H10ZM10 26h17M7 16h6M5 20h6"],
 [/med|ration|health|stims|sustain|dressing|repair|surviv/,"M9 13h22v17H9ZM15 13V9h10v4M15 21h10m-5-5v10"],
 [/shield|plate|guard|armou?r|defence|veteran/,"M20 7l12 5-2 12-10 9-10-9-2-12ZM20 11v17M13 16l7 4 7-4"],
 [/target|optic|scope|recon|crit|focus|lens/,"M10 20a10 10 0 1120 0 10 10 0 11-20 0M20 6v10m0 8v10M6 20h10m8 0h10"],
 [/frost|cryo|ice|freeze/,"M20 6v28M8 13l24 14m0-14L8 27m7-18 5 5 5-5m-10 22 5-5 5 5"],
 [/fire|flame|heat|burn/,"M22 7Q4 21 15 30Q20 35 26 30Q33 25 28 15L23 20ZM20 22l-3 6 4 3 2-4Z"],
 [/bullet|ammo|reload|gun|round|offence/,"M9 29V16l4-7 4 7v13ZM23 29V16l4-7 4 7v13ZM9 24h8m6 0h8"],
 [/toxic|acid|risk|poison/,"M16 8h8m-6 1v8L9 29h22l-9-12V9M14 23h12"],
 [/charge|electric|shock|arc|volt|energy/,"M22 6 9 23h10l-1 11 13-18H21Z"],
 [/kit|box|pack|logistic|supply/,"M8 13l12-5 12 5v15l-12 4-12-4ZM8 13l12 5 12-5M20 18v14m-6-21 12 5v7"],
 [/blade|sharp|edge|whet|cut/,"M13 23 26 10l6-2-2 7-13 12ZM9 20l11 11m-5-6-7 7"],
 [/./,"M20 7 32 16l-4 12-8 5-8-5-4-12ZM8 16h24M20 7l-5 9 5 17 5-17Z"]
];
export function insignia(subject:string,rarity?:string){
  let code=0;
  for(const ch of subject)code=(code*31+ch.charCodeAt(0))>>>0;
  const colors:Record<string,string>={common:"#bdd5ed",uncommon:"#76e8a9",rare:"#74b9ff",legendary:"#ffcd64",cursed:"#ff7f9c"};
  const hue=colors[rarity??""]??["#91dfff","#d8afff","#fcb873","#71edd1"][code%4];
  const path=motifs.find(([re])=>re.test(subject.toLowerCase()))![1];
  return '<svg class="lb-emblem" aria-hidden="true" viewBox="0 0 40 40" style="color:'+hue+'"><path fill="#0d1a29" stroke="#506377" d="M8 2h24l6 6v24l-6 6H8l-6-6V8Z"/><path stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity=".18" d="'+path+'"/>'+
    Array.from({length:6},(_,i)=>'<rect x="'+(9+i*4)+'" y="35" width="3" height="1.6" fill="'+(code&(1<<i)?hue:"#405166")+'"/>').join("")+'</svg>';
}
