// Optional stories use existing target and secret IDs, in any order.
export function adventure(id,hunt) {
  const found=n=>hunt.found.includes(n), secret=name=>hunt.gags.includes(name);
  if(id==='festival'){
    const bread=found(1), cheese=hunt.goldenFound, pie=found(24);
    const line=!bread ? 'Find the mill’s bread wagon for the judges.'
      : !cheese ? 'Now find golden cheese beside the picnic.'
      : !pie ? 'Deliver the picnic to the pie trophy on the farm.'
      : 'The pie judges have their picnic!';
    return {title:'A picnic for the judges',line,earned:bread && cheese && pie,landmarks:['village','farm']};
  }
  if (id==='bakery-hills-grand') {
    const blanket=found(12), basket=secret('orchard');
    const title='Mabel’s orchard picnic';
    const line=blanket && basket ? 'Picnic packed! The apples and blanket are ready.'
      : blanket ? 'Where’s the apple basket in the orchard?'
      : basket || secret('counter-bell') ? 'Find the red-check blanket on the hay wagon.'
      : 'Help Granny Crumb pack a picnic. Ring the little bell!';
    return {title,line,earned:blanket && basket,landmarks:['bakery','orchard']};
  }
  if (id==='honey-harbour-grand') {
    const paint=found(10), launch=secret('slipway');
    const title='The harbour launch';
    const line=paint && launch ? 'All aboard! The new boat is ready.'
      : paint ? 'Try the launch lever by the boatyard.'
      : launch || secret('bell') ? 'Who’s painting a blue boat?'
      : 'Help launch a boat. Ring the market bell!';
    return {title,line,earned:paint && launch,landmarks:['shell market','boatyard']};
  }
  return null;
}

export function soundPlayer(settings) {
  let audio;
  return kind=>{
    if (settings.muted || settings.sound===0 || settings.findEffects===false || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state==='suspended') void audio.resume().catch(()=>{});
      const notes=kind==='reward'?[523,659,784,1046]:kind.includes('bell')?[988,1480]:[660,880];
      notes.forEach((frequency,i)=>{
        const start=audio.currentTime+i*.095;
        const osc=audio.createOscillator(), gain=audio.createGain();
        osc.frequency.value=frequency;
        gain.gain.setValueAtTime(.0001,start);
        gain.gain.exponentialRampToValueAtTime(.07*(settings.sound??85)/100,start+.012);
        gain.gain.exponentialRampToValueAtTime(.0001,start+.38);
        osc.connect(gain).connect(audio.destination);
        osc.start(start); osc.stop(start+.4);
      });
    } catch { /* Visual feedback remains available on silent devices. */ }
  };
}
