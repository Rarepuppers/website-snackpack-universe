import { AUTHORED } from './authored.js';
import { REGIONAL_AUTHORED } from './regional-authored.js';
import { CAST, districtKit } from './kit.js';

const nameOf = id => id[0].toUpperCase()+id.slice(1);
export function stickersFor(place) {
  const cast=place.cast ?? CAST.slice(0,6).map(entry=>entry.id);
  const animals=[...new Set([0,1,2].flatMap(index=>districtKit(index).animals))];
  const animalIds=place.free?animals.slice(0,6):[...animals.slice(4,8),...animals.slice(8,10)];
  const secrets=place.gags.slice(0,2);
  return [
    ...cast.map(id=>{
      const character=CAST.find(entry=>entry.id===id);
      return {id:'cast:'+id,name:character.name,detail:character.clue,figure:{kind:'cast',look:id}};
    }),
    ...animalIds.map((id,i)=>({id:'animal:'+id,name:nameOf(id),detail:'Spotted on a hunt at '+place.short+'.',
      figure:{kind:'animal',look:id,colour:i%4}})),
    ...secrets.map(gag=>({id:'gag:'+gag.id,name:nameOf(gag.id.replaceAll('-',' ')),detail:gag.line,
      figure:{kind:'prop',look:gag.prop[0]}})),
    {id:'all-secrets',name:place.short+' Secrets',detail:'You found every secret in this place.',figure:{kind:'golden'}},
  ];
}

export function stickerClue(place, card) {
  if (card.id === 'all-secrets') return `Find all ${place.gags.length} secrets in ${place.short}. They count across hunts.`;
  if (card.id.startsWith('gag:')) return `Tap the scenery in ${place.short}. Use Secrets for a picture clue.`;
  const hunts = place.free ? AUTHORED : REGIONAL_AUTHORED[place.id];
  const index = hunts.findIndex(hunt => hunt.targets.some(f => f.kind+':'+f.look === card.id));
  if (index >= 0) return `Look for ${card.name} on a target card in ${place.short} · ${place.districts[index].name}.`;
  return `Look for ${card.name} on a target card in ${place.short} Shuffle or when Daily Hunt visits. The cards change each game.`;
}
