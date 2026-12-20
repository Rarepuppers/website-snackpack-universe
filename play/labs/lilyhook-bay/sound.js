// All sources are offline. Decode only sounds needed in the current session.
export function soundscape(enabled) {
  let context, bus, scene="", epoch=0;
  const cache=new Map(), loops=new Map();
  const preferOgg=document.createElement("audio").canPlayType("audio/ogg; codecs=vorbis");
  function wake(){
    if(!enabled() || !window.LilyAudio)return;
    if(!context){
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(!Audio)return;
      try{
        context=new Audio();
        bus=context.createGain();
        bus.gain.value=.68;
        bus.connect(context.destination);
      }catch{return;}
    }
    if(context.state==="suspended")context.resume().catch(()=>{});
  }
  function buffer(key){
    if(!cache.has(key)){
      const banks=preferOgg?["ogg","m4a"]:["m4a","ogg"];
      cache.set(key,(async()=>{
        for(const format of banks){
          const bytes=window.LilyAudio[format]?.[key];
          if(!bytes)continue;
          try{return await context.decodeAudioData(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)).buffer);}
          catch{ /* try the other codec */ }
        }
        console.warn("Sound unavailable",key);
      })());
    }
    return cache.get(key);
  }
  async function play(key,rate=1,loop=false){
    if(!context || !enabled())return;
    const generation=epoch, startScene=scene, clip=await buffer(key);
    if(!clip || !enabled() || generation!==epoch || (loop && startScene!==scene))return;
    const src=context.createBufferSource();
    src.buffer=clip; src.loop=loop; src.playbackRate.value=rate;
    if(loop){
      const gain=context.createGain();
      gain.gain.value=0;
      gain.gain.linearRampToValueAtTime(.42,context.currentTime+.65);
      src.connect(gain); gain.connect(bus);
      loops.set(key,{src,gain});
    }else src.connect(bus);
    src.start();
  }
  function mix(next){
    if(!context || next===scene || !enabled())return;
    scene=next;
    const wanted=next.split(" ").filter(Boolean);
    for(const [key,{src,gain}] of loops)if(!wanted.includes(key)){
      gain.gain.cancelScheduledValues(context.currentTime);
      gain.gain.setTargetAtTime(0,context.currentTime,.09);
      src.stop(context.currentTime+.45);
      loops.delete(key);
    }
    for(const key of wanted)if(!loops.has(key))play(key,1,true);
  }
  function pause(){
    epoch++; scene="";
    for(const {src} of loops.values())src.stop();
    loops.clear();
    if(context){bus.gain.value=0;context.suspend().catch(()=>{});}
  }
  function resume(){if(context && enabled()){bus.gain.value=.68;wake();}}
  const effects=Object.fromEntries("whoosh plop tick bonk turtle puff zap bubble surface tap glass snag ripple rare legend chime coin harmony thanks feed".split(" ").map(key=>[key,()=>play(key)]));
  return {...effects,wake,mix,pause,resume,catch:n=>play("catch",2**([0,2,4,7,9,12,14,16][Math.min(7,n-1)]/12))};
}
