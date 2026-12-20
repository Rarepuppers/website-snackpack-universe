// Inject only in isolated Playwright pages. Never modify player clocks.
export function accelerate(){
  const real=performance.now.bind(performance), start=real(), epoch=Date.now();
  const now=()=>start+4*(real()-start);
  performance.now=now;
  Date.now=()=>Math.floor(epoch+now()-start);
  const frame=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>frame(()=>fn(now()));
  for(const key of ['setTimeout','setInterval']){
    const schedule=window[key].bind(window);
    window[key]=(fn,ms,...args)=>schedule(fn,ms/4,...args);
  }
}
