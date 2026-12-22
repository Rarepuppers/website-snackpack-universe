import * as host from "./host.js";
import {thumbnail} from "./colouring.js";
const $=id=>document.getElementById(id);
export const papers = new Map([["paper-white","#ffffff"],["paper-peach","#ffe4ca"],["paper-mint","#d1f3e9"],["paper-lilac","#e6e1ff"]]);
export function blank(id){
  const ink=document.createElement("canvas");ink.width=ink.height=1024;
  return {id,flat:true,paper:papers.get(id),ink,ids:new Uint8Array(1024**2).fill(1),
    masks:{},meta:{regions:{0:{box:[0,0,1024,1024]},1:{box:[0,0,1024,1024],area:1024**2}}}};
}
function button(label,click){
  const b=document.createElement("button");b.textContent=label;b.onclick=click;return b;
}
const themes = {Food:"cupcake cocoa sundae toast pizza donut pancakes lemonade picnic",
  Adventures:"rocket sailboat balloon train car submarine plane lighthouse castle",
  Nature:"rainbow garden mushroom beehive moon tree"};
function category(id){
  return Object.keys(themes).find(k=>themes[k].split(" ").includes(id))||"Animals";
}
export function shelves(index,save){
  const favourites=new Set(index.hearts||[]);
  const modes={pages:"All",drawings:"All"};
  function filter(group){
    const mode=modes[group];
    for(const tile of $(group).children){
      tile.hidden=mode==="Favourites" ? !favourites.has(tile.dataset.key) : mode!=="All" && tile.dataset.category!==mode;
    }
    const bar=$(group==="pages"?"palFilters":"filters");
    for(const b of bar.children)b.ariaPressed=String(mode===b.textContent);
    $(group).classList.toggle("emptyHearts",mode==="Favourites"&&!$(group).querySelector(".pick:not([hidden])"));
  }
  for (const group of ["pages","drawings"]){
    const bar=$(group==="pages"?"palFilters":"filters");
    for(const mode of ["All",...(group==="drawings"?["Animals",...Object.keys(themes)]:[]),"Favourites"]){
      bar.append(button(mode,()=>{modes[group]=mode;filter(group)}));
    }
  }
  return (group,items,buttons)=>{
    const cards=buttons.map((b,i)=>{
      const p=items[i], key=group+"-"+p.id, cell=document.createElement("div");
      cell.className="pick";cell.dataset.key=key;cell.dataset.category=category(p.id);
      cell.append(b);
      if(!b.classList.contains("locked")){
        const heart=button("♥",()=>{
          if(favourites.has(key)) favourites.delete(key);else favourites.add(key);
          index.hearts=[...favourites];save().then(ok=>{if(!ok)host.send("unsaved")});
          heart.ariaPressed=String(favourites.has(key));filter(group);
        });
        heart.className="heart";heart.ariaLabel="Favourite "+p.name;heart.ariaPressed=String(favourites.has(key));
        cell.append(heart);
      }
      return cell;
    });
    $(group).replaceChildren(...cards);filter(group);
  };
}
export function cover(index,save,list,can,stories){
  const box=$("cover"),title=$("coverName"),portrait=$("portrait"),art=$("coverArt");
  let colour;
  const swatches=["#16796e","#9b507b","#465698","#be582f"];
  function preview(){
    art.style.backgroundColor=colour;
    $("coverText").textContent=title.value.trim()||"My colouring book";
    $("coverPic").src=thumbnail(portrait.value);
    for(const b of $("bindings").children)b.ariaPressed=String(b.dataset.colour===colour);
  }
  for(const [i,c] of swatches.entries()){
    const b=button("",()=>{colour=c;preview()});b.style.background=c;b.dataset.colour=c;
    b.ariaLabel=["Teal","Berry","Blue","Orange"][i];$("bindings").append(b);
  }
  title.oninput=portrait.onchange=preview;
  function open(){
    const c=index.cover||{};
    title.value=c.name||"";colour=c.colour||swatches[0];
    portrait.replaceChildren(...list.pals.filter(p=>can(p)||p.id===c.id).map(p=>new Option(p.name,p.id)));
    if(c.id)portrait.value=c.id;
    $("readCover").hidden=!index.pics.some(p=>p.spread);
    preview();box.showModal();
  }
  function apply(){
    $("coverOpen").textContent=index.cover?.name || "My book cover";
    $("coverOpen").style.backgroundColor=index.cover?.colour||swatches[0];
    document.querySelector(".storyTop strong").textContent=index.cover?.name||"My colouring book";
  }
  async function done(){
    index.cover={name:title.value.trim(),id:portrait.value,colour};apply();
    if(!await save())host.send("unsaved");
    box.close();
  }
  apply();$("coverOpen").onclick=open;$("coverSave").onclick=done;$("coverCancel").onclick=()=>box.close();
  $("readCover").onclick=async()=>{await done();await stories.read()};
  $("library").onclick=()=>index.cover?open():stories.read();
}
export function printing(getKit){
  const form=$("printCheck");let answer;
  function ask(){
    const a=25+Math.floor(Math.random()*36),b=17+Math.floor(Math.random()*33);
    answer=a+b;$("printQuestion").textContent=a+" + "+b+" = ";$("printAnswer").value="";
  }
  $("printOutline").onclick=()=>{
    const k=getKit(), c=document.createElement("canvas");c.width=c.height=k.ink.width;
    const g=c.getContext("2d");g.fillStyle="white";g.fillRect(0,0,c.width,c.height);g.drawImage(k.ink,0,0);
    $("brushes").close();
    if(host.isApp){host.send("export-picture",c.toDataURL("image/jpeg",.98));return}
    $("printSheet").src=c.toDataURL();ask();form.showModal();
  };
  $("printCancel").onclick=()=>form.close();
  $("printForm").onsubmit=async e=>{
    e.preventDefault();
    if(Number($("printAnswer").value)!==answer){ask();return}
    await $("printSheet").decode();form.close();window.print();
  };
}
