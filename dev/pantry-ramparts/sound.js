import {assetURL} from './assets.js';

const loud=['boss-rally','keep-leak','battle-lost','trebuchet-impact','shield-charge-hit','town-restored','feast'];
const quiet=['archer-shot','arrow-hit','armour-contact','spell-hit','frost-impact','crumb-poof','moth-dive','bark-alert','bark-stagger','bark-rally','element-cold','element-fire','element-lightning','element-charge','curse-mark','sigil-chime'];
const variants={
  'arrow-hit':['arrow-hit','arrow-hit-alt'],
  'armour-contact':['armour-contact','armour-contact-alt'],
  'frost-impact':['spell-hit','spell-hit'],
};
const impacts=new Set(['arrow-hit','armour-contact','spell-hit','frost-impact','trebuchet-impact','shield-charge-hit']);
const priority=['keep-leak','boss-rally','gate-thunk','battle-lost','town-restored','sapper-warning','drum-windup','quiet-bell'];

export function createSound(settings) {
  const pools=new Map();
  const last=new Map();
  const alternate=new Map();
  const impactCells=new Map();
  const supportsOgg=!!new Audio().canPlayType('audio/ogg');
  const extension=supportsOgg?'ogg':'m4a';
  let kingdom='bakery';
  const music=new Audio(assetURL(`assets/audio/bakery-theme-sketch.${extension}`));
  music.loop=true;
  music.volume=.22;
  const ambience=new Audio(assetURL(`assets/audio/bakery-ambience.${extension}`));
  ambience.loop=true;
  ambience.volume=.12;
  let playing=false;
  let duckTimer;
  function restoreMusicVolume() {
    clearTimeout(duckTimer);
    music.volume=.22;
  }
  const play=audio=>void audio.play().catch(()=>{});
  function setActive(active=playing) {
    playing=active;
    if (playing && settings.Music) play(music);
    else music.pause();
    if (playing && settings.Effects) play(ambience);
    else ambience.pause();
  }
  return {
    setActive,
    selectKingdom(next) {
      if (next===kingdom) return;
      kingdom=next;
      const region=kingdom==='honey'?'harbour':kingdom;
      music.src=assetURL(`assets/audio/${region}-theme-sketch.${extension}`);
      ambience.src=assetURL(`assets/audio/${region}-ambience.${extension}`);
    },
    events(events) {
      if (!settings.Effects || !events.length) return;
      const important=[], routine=[];
      for (const event of events) (priority.includes(event.name)?important:routine).push(event);
      let routineStarts=0;
      for (const {name,tick,x,z} of [...important,...routine]) {
        const critical=priority.includes(name);
        if (!critical && routineStarts>=3) break;
        const bark=name.startsWith('bark-');
        const elemental=name.startsWith('element-');
        const cueKey=bark?'bark':name;
        if (tick-(last.get(cueKey)??-Infinity)<(bark||name==='moth-dive'||name==='drum-windup'?18:elemental?12:quiet.includes(name)?5:2)) continue;
        const cell=impacts.has(name) && Number.isFinite(x) && Number.isFinite(z)
          ?`${Math.floor(x/.65)}:${Math.floor(z/.65)}`:null;
        if (cell!==null && tick-(impactCells.get(cell)??-Infinity)<3) continue;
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
        last.set(cueKey,tick);
        if (cell!==null) impactCells.set(cell,tick);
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
    reset() {last.clear(); alternate.clear(); impactCells.clear(); restoreMusicVolume()},
  };
}
