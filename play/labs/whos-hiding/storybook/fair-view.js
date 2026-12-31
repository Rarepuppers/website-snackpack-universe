// Keep the overview visible through each tile until that tile decodes.
// The loupe uses the same layered art, including occlusion and found poses.
export function mountFair(chapter, imageURL, world, lens, settings) {
  const urls=new Map();
  const source=file=>{
    if(!urls.has(file))urls.set(file,imageURL(file).catch(error=>{urls.delete(file);throw error}));
    return urls.get(file);
  };
  const layers=document.createElement('div');
  layers.className='fair-paint';
  const enlarged=layers.cloneNode();
  lens.append(enlarged);
  world.querySelector('#art').after(layers);
  const copies=[layers,enlarged];
  const tiles=new Map(),pieces=new Map();
  const box=(node,x,y,w,h)=>{
    Object.assign(node.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  };
  const picture=(name,parent)=>{
    const img=new Image();
    img.className=name;
    img.alt='';
    img.onerror=()=>{img.removeAttribute('src');delete img.dataset.file};
    img.draggable=false;
    parent.append(img);
    return img;
  };
  function load(img,file){
    img.dataset.file=file;
    source(file).then(url=>{
      if(img.dataset.file===file)img.src=url;
    }).catch(()=>{img.removeAttribute('data-file')});
  }
  for(const panel of chapter.panels){
    tiles.set(panel,copies.map(parent=>{
      const img=picture('fair-tile',parent);
      box(img,panel.x,panel.y,panel.w,panel.h);
      return img;
    }));
  }
  for(const target of [...chapter.targets,chapter.golden]){
    pieces.set(target.id,copies.map(parent=>picture('fair-piece',parent)));
  }
  function update(target,found,celebrate=false){
    const {x,y,w,h,clip,hiddenPose,foundPose}=target;
    for(const img of pieces.get(target.id)){
      box(img,x,y,w,h);
      img.style.clipPath=found?'none':clip;
      load(img,found?foundPose:hiddenPose);
      img.classList.toggle('celebrate',celebrate && !settings.calm && settings.findEffects!==false);
    }
  }
  function reset(hunt){
    for(const target of [...chapter.targets,chapter.golden])
      update(target,target===chapter.golden?hunt.goldenFound:hunt.found.includes(target.id));
  }
  function viewport(x,y,w,h,zoom,magnified){
    for(const [p,images] of tiles){
      const near=(zoom>=1.32 || magnified) && p.x<x+w/2+80 && p.x+p.w>x-w/2-80 &&
        p.y<y+h/2+80 && p.y+p.h>y-h/2-80;
      for(const img of images){
        if(near && !img.dataset.file)load(img,p.file);
        // A loupe update only describes its own crop. Never evict the main view from it.
        if(!near && !magnified && img.dataset.file){
          delete img.dataset.file;
          img.removeAttribute('src');
        }
      }
    }
  }
  function magnify(x,y,scale,size){
    enlarged.style.transform='translate('+(size/2-x*scale)+'px,'+(size/2-y*scale)+'px) scale('+scale+')';
  }
  const music=new Audio();
  const tunes=['harvest-theme','orchard-stroll','market-morning'];
  let track=0,started=false,foreground=true;
  const allowed=!settings.muted && settings.musicOn!==false && (settings.music??55)>0;
  function resume(){
    if(!allowed || !started || !foreground || document.hidden || document.querySelector('dialog[open]')){
      music.pause();
      return;
    }
    if(!music.src)music.src='../assets/audio/'+tunes[track]+(music.canPlayType('audio/ogg; codecs=opus')?'.ogg':'.m4a');
    music.volume=(settings.music??55)/100;
    if(music.paused)void music.play().catch(()=>{});
  }
  music.onended=()=>{track=(track+1)%tunes.length;music.removeAttribute('src');resume()};
  const start=()=>{started=true;resume()};
  if(allowed){
    document.addEventListener('pointerdown',start);
    document.addEventListener('keydown',start);
    document.addEventListener('visibilitychange',resume);
    addEventListener('pagehide',()=>music.pause());
    addEventListener('pageshow',resume);
    const watch=new MutationObserver(resume);
    for(const dialog of document.querySelectorAll('dialog'))watch.observe(dialog,{attributes:true,attributeFilter:['open']});
  }
  return {reset,viewport,magnify,update,source,visibility(visible){foreground=visible;resume()}};
}
