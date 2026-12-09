import {assetURL} from './assets.js';

const loud=['boss-rally','keep-leak','battle-lost','trebuchet-impact','shield-charge-hit','town-restored','feast'];
const quiet=['archer-shot','arrow-hit','armour-contact','spell-hit','frost-impact','crumb-poof'];
const variants={
  'arrow-hit':['arrow-hit','arrow-hit-alt'],
  'armour-contact':['armour-contact','armour-contact-alt'],
  'frost-impact':['spell-hit','spell-hit'],
};
const priority=['keep-leak','boss-rally','gate-thunk','battle-lost','town-restored'];

export function createSound(settings) {
  const pools=new Map();
  const last=new Map();
  const alternate=new Map();
  const supportsOgg=!!new Audio().canPlayType('audio/ogg');
  const extension=supportsOgg?'ogg':'m4a';
  let kingdom='bakery';
  const music=new Audio(assetURL(`assets/audio/bakery-theme-sketch.${extension}`));
  music.loop=true;
  music.volume=.22;
  let playing=false;
  let duckTimer;
  function restoreMusicVolume() {
    clearTimeout(duckTimer);
    music.volume=.22;
  }
  const play=audio=>void audio.play().catch(()=>{});
  function setMusic(active=playing) {
    playing=active;
    if (playing && settings.Music) play(music);
    else music.pause();
  }
  return {
    setMusic,
    selectKingdom(next) {
      if (next===kingdom) return;
      kingdom=next;
      const name=kingdom==='ridge'?'ridge-theme-sketch':kingdom==='honey'?'harbour-theme-sketch':'bakery-theme-sketch';
      music.src=assetURL(`assets/audio/${name}.${extension}`);
    },
    events(events) {
      if (!settings.Effects || !events.length) return;
      const important=[], routine=[];
      for (const event of events) (priority.includes(event.name)?important:routine).push(event);
      let routineStarts=0;
      for (const {name,tick} of [...important,...routine]) {
        const critical=priority.includes(name);
        if (!critical && routineStarts>=3) break;
        if (tick-(last.get(name)??-Infinity)<(quiet.includes(name)?5:2)) continue;
        last.set(name,tick);
        let pool=pools.get(name);
        if (!pool) {
          pool=(variants[name]??[name,name]).map(cue=>{
            const audio=new Audio(assetURL(`assets/audio/${cue}.${extension}`));
            audio.volume=loud.includes(name)?.52:quiet.includes(name)?.20:.33;
            return audio;
          });
          pools.set(name,pool);
        }
        const next=alternate.get(name)??0;
        const audio=pool[next].paused||pool[next].ended?pool[next]:pool[1-next];
        if (!audio.paused && !audio.ended) continue;
        alternate.set(name,pool.indexOf(audio)===0?1:0);
        if (!critical) routineStarts++;
        audio.currentTime=0;
        play(audio);
        if (['keep-leak','boss-rally','town-restored','battle-lost'].includes(name)) {
          clearTimeout(duckTimer);
          music.volume=.09;
          duckTimer=setTimeout(restoreMusicVolume, name==='keep-leak'?320:650);
        }
      }
    },
    reset() {last.clear(); alternate.clear(); restoreMusicVolume()},
  };
}
