// Request progress is written with the cast result, never while previewing a catch.
export const requests = {
  lily: { host:"maple-pier", title:"Two in tow", ask:"Can you bring up two fish in one cast at Lily Pond?", clue:"Let the hook slip past the school, then sweep back through it.", card:"Two fish, one line. Maple saved you a spot at the pier." },
  kelp: { host:"captain-brine", title:"Room to breathe", ask:"Pass a puffer gently at Kelp Cove and watch it settle.", clue:"Look near the first kelp shelf. Give the puffer some space as you pass.", card:"Captain Brine drew a tiny puffer in the margin of your chart." },
  lantern: { host:"old-juniper", title:"Under the bridge", ask:"Bring up a fish at Lantern Garden. Keep an eye out for garden shrimp!", clue:"Blossom Minnows swim close to the surface, even on a short line.", card:"A lantern on the bridge marks your first catch for Juniper." },
  deep: { host:"professor-pip", title:"A little deeper", ask:"Reach 12 m at Midnight Deep and bring the hook home.", clue:"Slip between the silhouettes. Even your first line reaches 18 m.", card:"Pip marked your sounding on a map of the deep." },
  river: { host:"maple-pier", title:"Around the bend", ask:"Can you bring up a fish that lives at River Bend?", clue:"River fish wait near a boulder. Trout dart, grayling drift and sturgeon stay deep.", card:"Maple pinned a sketch of the river above the toaster." },
  reef: { host:"captain-brine", title:"The cleaning station", ask:"Pass the cleaner shrimp at Coral Atoll and watch them at work.", clue:"Look for red shrimp with a white stripe. Fish line up and wait their turn.", card:"Captain Brine says his ferry could use a crew like that." }
};
export function visits(save){
  const j=save.journal;
  if(!j.trips || typeof j.trips!=="object" || Array.isArray(j.trips)) j.trips={};
  const q=j.trips;
  if(!q.cards || typeof q.cards!=="object" || Array.isArray(q.cards))q.cards={};
  if(!Object.hasOwn(requests,q.active)||q.cards[q.active])q.active=null;
  for(const key of ["wait","tries","next"])q[key]=Math.max(0,q[key]|0);
  return q;
}
export function offer(save,roll,place=save.water){
  const q=visits(save);
  if(!Object.hasOwn(requests,place) || save.casts<5 || q.active || q.cards[place] || save.casts<q.next)return false;
  q.wait++;
  if(q.wait<12 && roll>=.125)return false;
  q.wait=0;
  return true;
}
export function resolveTrip(save,g,day){
  const q=visits(save),id=q.active;
  if(g.calmPass && !q.puffer)q.puffer=day;
  if(!id || id!==g.water.id && id!==g.spot)return;
  const won=q.tries>=3 ? g.caught.length>0 :
    {lily:g.caught.length>=2,kelp:g.calmPass,lantern:g.caught.length>0,deep:g.deepest*g.scale>=12,
     river:g.caught.some(f=>f.home!=null),reef:!!g.observed && g.sighting?.kind==="cleaner"}[id];
  if(!won){q.tries++;return;}
  q.cards[id]=day;
  q.active=null;q.tries=0;
  return requests[id];
}

// Observe only a puffer actually in the illuminated play area. No changes to physics.
export function watchPuffer(g,dt){
  if(g.water.id!=="kelp" || g.calmPass || g.phase==="done")return;
  for(const z of g.hazards){
    if(z.kind!=="puffer")continue;
    const dist=Math.hypot(g.hook.x-z.x,g.hook.d-z.d);
    if(z.hitT>0){z.recovering=true;z.quiet=0;continue;}
    if(!z.onScreen || dist>Math.min(7,g.dark?g.vision:7) || dist<1){z.quiet=0;z.watching=false;continue;}
    if(dist<=2.6 || z.recovering)z.watching=true;
    if(!z.watching)continue;
    z.quiet=(z.quiet||0)+dt;
    if(z.quiet>=(z.recovering?1:.5)){
      g.calmPass=true;
      return z;
    }
  }
}
