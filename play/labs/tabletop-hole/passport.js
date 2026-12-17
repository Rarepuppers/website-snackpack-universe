import { JOURNEY_RIMS } from "./journey-rewards.js";
import { hasPlate, recipeCards } from "./progress.js";

const chapters = [
  ["Mabel’s breakfast","eat_it_all"],
  ["Bakery Hills","journey/city"],
  ["Across the sea","world_harbour_map"],
  ["Leaving Earth","journey/earth"],
  ["Beyond the sun","journey/galaxies"],
  ["One last sip","host_mabel"]
];

export const arrivals = {
  4:"Mabel · There goes my bakery!",
  6:"Mabel · Save the coffee!",
  8:"Captain Comb · I can see Honey Harbour!",
  10:"Pepper Pete · Chilli Ridge is a speck!",
  13:"Pepper Pete · Mind those rocks!",
  16:"Captain Comb · A whole sea of stars!",
  18:"Mabel · One last sip!"
};

export function progress(save,worlds,gold) {
  const levels = Object.values(worlds).flat();
  const count = predicate => levels.filter(predicate).length;
  const stars = levels.reduce((n,l)=>n+(save.stars[l.id] || 0),0);
  const zen = count(l=>save.zen[l.id]);
  const blitz = Object.keys(worlds).filter(gold).length;
  const recipes = recipeCards(save,levels);
  const areas = Math.min(18,save.journeyBest || 0);
  const rims = Object.values(JOURNEY_RIMS).filter(r=>save.journeyBest>=r.area);
  return {
    tables:count(l=>save.stars[l.id]>0), total:levels.length, areas, rims,
    mastery:[
      ["Stars",stars,levels.length*3],["Zen clears",zen,levels.length],
      ["Blitz golds",blitz,Object.keys(worlds).length],
      ["Gold plates",count(l=>hasPlate(save,l.id)),levels.length],
      ["Recipes",recipes.filter(c=>c.earned).length,recipes.length]
    ]
  };
}

export function chapterMap(route,save,places,resume,sample,url) {
  const names = [route.place,...route.layers.map(l=>l.place)];
  return '<div class="chapters">'+chapters.map(([title,art],i)=>{
    const file = "assets/art/"+art+".webp";
    const end = (i+1)*3;
    const stamped = save.journeyBest>end || (i===0 && save.journeySampleCleared);
    const status = stamped ? "✓ Stamped" : sample && i ? "Full Game" :
      save.journeyBest>end-3 ? "Exploring" : "Reach "+names[end-3];
    return `<section><header><img alt="" src="${art.startsWith("journey/") ? url(file) : file}">
      <span>${i+1} · ${title}<small>${status}</small></span></header>
      ${names.slice(end-3,end).map((name,j)=>{
        const stage=i*3+j;
        const open = !stage || places.has(stage);
        const label = !stage ? "Start" : stage===resume?.stage ? "Continue" :
          open ? "Replay" : sample && i ? "Full Game" : save.journeyBest>stage ? "Revisit to save" : "Locked";
        return `<button data-replay-stage="${stage}" ${open ? "data-entrance" : "disabled"}
          ${stage===resume?.stage ? 'aria-current="step"' : ""}>${stage+1} · ${name}<small>${label}</small></button>`;
      }).join("")}</section>`;
  }).join("")+"</div>";
}
