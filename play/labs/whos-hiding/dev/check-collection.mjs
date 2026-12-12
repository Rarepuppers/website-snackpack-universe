import assert from 'node:assert/strict';
import { PLACES } from '../data/places.js';
import { chapters } from '../storybook/chapters.js';
import { makeHunt, cardFor } from '../crowd.js';
import { stickerClue, stickersFor } from '../data/stickers.js';
import { localSecrets } from '../data/secret-clues.js';

for (const place of PLACES) {
  const sources = new Map(), names = new Set(), replay = new Set();
  let required = 0;
  for (const [i,district] of place.districts.entries()) {
    const hunt = makeHunt(place,i+1,0,district.count);
    for (const id of hunt.targets) {
      const f = hunt.figures[id], key = f.kind+':'+f.look;
      required++;
      names.add(cardFor(f).name);
      if (!sources.has(key)) sources.set(key,district.name);
    }
  }
  for (let seed=1; seed<=50; seed++) {
    const hunt = makeHunt(place,'shuffle',seed,600);
    for (const id of hunt.targets) {
      const f = hunt.figures[id];
      replay.add(f.kind+':'+f.look);
    }
  }
  const cards = stickersFor(place), extras = [];
  assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);
  assert.equal(localSecrets(place,place.bounds,[]).length,place.gags.length);
  for (const card of cards) {
    const clue = stickerClue(place,card);
    if (card.id === 'all-secrets') assert.match(clue,/across hunts/);
    else if (card.id.startsWith('gag:')) assert.match(clue,/scenery/);
    else if (sources.has(card.id)) assert.ok(clue.includes(sources.get(card.id)));
    else {
      assert.ok(replay.has(card.id),place.id+' missing '+card.id);
      assert.match(clue,/Shuffle/);
      extras.push(card.name);
    }
  }
  console.log(place.short,{required,distinctNames:names.size,cards:cards.length,extras});
}
for (const chapter of chapters) console.log(chapter.id,chapter.targets.length,'required,',chapter.secrets.length,'secrets');
