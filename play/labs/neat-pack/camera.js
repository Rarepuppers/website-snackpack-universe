// The board retains world coordinates. Only the orthographic view moves.
export function cameraControls(canvas,view,clearGhost) {
  const bar = document.getElementById('camera-bar');
  const arrows = document.getElementById('camera-arrows');
  const pan = document.getElementById('pan-mode');
  const zoom = document.getElementById('scale-board');
  const fit = document.getElementById('fit-board');
  const corner=document.getElementById('drag-turn');
  const header=document.querySelector('.head');
  function zoomLabel(value) {
    zoom.querySelector('span').textContent=value===1 ? 'Zoom' : value+'×';
    document.getElementById('zoom-plus').style.display=value===2?'none':'';
    zoom.setAttribute('aria-label',value===2?'Return to fit':'Zoom to '+(value===1?1.5:2)+' times');
  }
  let drag = null;
  function mode(on) {
    drag = null;
    arrows.hidden = !on;
    pan.textContent = on ? 'Done' : 'Move view';
    pan.setAttribute('aria-pressed',String(on));
    canvas.classList.toggle('panning',on);
    if (on) clearGhost();
  }
  function scale(value) {
    mode(false);
    view.setScale(value);
    zoomLabel(value);
    fit.hidden = pan.hidden = value===1;
  }
  pan.onclick = ()=>mode(arrows.hidden);
  fit.onclick = ()=>scale(1);
  zoom.onclick = ()=>scale(view.camera.zoom===2 ? 1 : view.camera.zoom===1.5 ? 2 : 1.5);
  for (const button of arrows.querySelectorAll('button')) {
    button.onclick = ()=>view.panBy(Number(button.dataset.x)*.22,Number(button.dataset.y)*.22);
  }
  canvas.addEventListener('keydown',event=>{
    if (arrows.hidden) return;
    const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key];
    if (event.key==='Tab') return;
    if (dir) view.panBy(dir[0]*.18,dir[1]*.18);
    if (event.key==='Escape') mode(false);
    event.preventDefault();
    event.stopImmediatePropagation();
  },true);
  canvas.addEventListener('pointerdown',event=>{
    if (arrows.hidden) return;
    event.stopPropagation();
    if (drag) return;
    canvas.setPointerCapture(event.pointerId);
    drag=event;
  });
  canvas.addEventListener('pointermove',event=>{
    if (drag?.pointerId!==event.pointerId) return;
    event.stopPropagation();
    view.panBy((drag.clientX-event.clientX)/canvas.clientWidth,(drag.clientY-event.clientY)/canvas.clientHeight);
    drag=event;
  });
  const release = event=>{
    if (drag?.pointerId===event.pointerId) drag=null;
  };
  canvas.addEventListener('lostpointercapture',release);
  return {
    reset(show) {
      bar.hidden=!show;
      mode(false);
      zoomLabel(1);
      (show?bar:header).prepend(corner);
      corner.hidden=!show;
      fit.hidden=pan.hidden=true;
    },
    overview() { if (!bar.hidden) scale(1); },
    exit() { if (arrows.hidden) return false; mode(false); return true; },
    get moving() {return !arrows.hidden;},
  };
}
