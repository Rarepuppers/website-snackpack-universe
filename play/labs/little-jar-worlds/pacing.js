// Native gardens stay animated while watching. Keep the startup benchmark
// uncapped, and respond on the first frame after a touch or foreground event.
export function gardenPacing(start){
  let activeUntil=start+7000, due=0, interval=0, shadowDue=0, paintDue=0;
  return {
    wake(now){activeUntil=Math.max(activeUntil,now+1500);},
    draw(now,interactive,covered,quietPhone=false){
      if(interactive||now<activeUntil){due=interval=0;return true;}
      // The Fast iPhone garden can reuse the covered rate while unattended.
      // Stay at 20 Hz or above so the 50 ms simulation step keeps up.
      const step=1000/(covered||quietPhone?20:30);
      if(interval!==step){interval=step;due=now;}
      if(now+1<due)return false;
      // Follow the display clock through uneven 60/90/120 Hz callbacks.
      // A stalled WebView never has to render a backlog of missed frames.
      due=now-due>=step?now+step:due+step;
      return true;
    },
    // Reduced motion freezes the animation clock. Keep the normal logic
    // ticks for studies, elapsed time and input, but skip redundant GPU work.
    paint(now,still){
      if(!still||!interval){paintDue=0;return true;}
      if(now+1<paintDue)return false;
      paintDue=now+200;
      return true;
    },
    // Only the light depth pass is reused. Contact, glass, motion and
    // lighting still render every frame. Never delay a direct manipulation.
    refreshShadow(now){
      if(!interval){shadowDue=0;return true;}
      if(now+1<shadowDue)return false;
      shadowDue=now+2*interval;
      return true;
    },
    get limited(){return interval!==0;}
  };
}
