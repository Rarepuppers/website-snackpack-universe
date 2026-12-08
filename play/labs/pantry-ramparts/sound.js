import {assetURL} from './assets.js';

const loud=['keep-leak','battle-lost','trebuchet-impact','shield-charge-hit','town-restored','feast'];
const quiet=['archer-shot','arrow-hit','spell-hit','crumb-poof'];

export function createSound(settings) {
  const pools=new Map();
  const last=new Map();
  const supportsOgg=!!new Audio().canPlayType('audio/ogg');
  const extension=supportsOgg?'ogg':'m4a';
  let kingdom='bakery';
  const music=new Audio(assetURL(`assets/audio/bakery-theme-sketch.${extension}`));
  music.loop=true;
  music.volume=.22;
  let playing=false;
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
      if (!settings.Effects) return;
      for (const {name,tick} of events) {
        if (tick-(last.get(name)??-Infinity)<(quiet.includes(name)?5:2)) continue;
        last.set(name,tick);
        let pool=pools.get(name);
        if (!pool) {
          pool=[0,1].map(()=>{
            const audio=new Audio(assetURL(`assets/audio/${name}.${extension}`));
            audio.volume=loud.includes(name)?.52:quiet.includes(name)?.20:.33;
            return audio;
          });
          pools.set(name,pool);
        }
        const audio=pool.find(voice=>voice.paused||voice.ended);
        if (!audio) continue;
        audio.currentTime=0;
        play(audio);
        if (settings.Haptics && loud.includes(name)) navigator.vibrate?.(25);
      }
    },
    reset() {last.clear()},
  };
}
