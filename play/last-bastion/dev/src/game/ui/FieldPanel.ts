import type {LocalSaveStore} from "../save/LocalSaveStore";
import {RELIC_CATALOG, ARTIFACT_CATALOG} from "../content/relicCatalog";
import {brood} from "../combat/VanguardBrood";
import {kits,talents,schools} from "../equipment/FieldArmoury";
import {POWERUP_CATALOG} from "../content/powerupCatalog";
import {links,kitLabel} from "../equipment/FieldArmoury";
import {ITEM_CATALOG,itemById} from "../content/itemCatalog";
import type { CombatSimulation } from "../combat/CombatSimulation";
import { WEAPON_CATALOG as guns,type WeaponId } from "../content/weaponCatalog";
import { legend,power,profiles,type Action } from "../equipment/FieldArmoury";
import {weaponTilePresentation} from "./WeaponTileFrames";
import "./field.css";

export class FieldPanel {
  private panel=document.createElement("section");
  private visible=false;
  private inspect=false;
  private selected="";
  private gear=-1;
  private retrain=false;
  private book=false;
  private category=0;
  private extra=document.createElement("button");
  private lastExtra="";
  private bumper=false;
  private keyF=true;
  constructor(private sim:CombatSimulation,private textures:Phaser.Textures.TextureManager,private sound:()=>void,private canInspect:()=>boolean,private save?:LocalSaveStore){
    this.keyF=!Object.values(save?.load().controls.keyboard??{}).includes("KeyF");
    this.extra.className="lb-extra";
    this.extra.hidden=true;
    this.extra.onpointerdown=e=>e.stopPropagation();
    this.extra.onclick=()=>{if(this.canInspect())this.sim.useReserveKit("secondary")};
    (document.fullscreenElement??document.body).append(this.extra);
    this.panel.className="lb-field";
    this.panel.setAttribute("aria-label","Field armoury");
    this.panel.onpointerdown=e=>e.stopPropagation();
    this.panel.onclick=e=>{
      const b=(e.target as HTMLElement).closest("button");
      if(b&&!b.disabled)this.press(b.dataset.id!);
    };
    window.addEventListener("keydown",this.key,true);
  }
  destroy(){this.extra.remove();window.removeEventListener("keydown",this.key,true);this.panel.remove()}
  private key=(e:KeyboardEvent)=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(!this.visible){
      if(this.keyF&&e.code==="KeyF"&&this.sim.field?.state.secondary&&this.canInspect()&&!e.repeat){this.sim.useReserveKit("secondary");this.sound();e.stopImmediatePropagation();return;}
      if(e.code!=="KeyI"||!this.canInspect()||e.repeat)return;
      this.inspect=true;this.show();
    }else{
      const k=e.code;
      if(k==="Tab"){e.preventDefault();this.navigate(e.shiftKey?"left":"right");return;}
      if(!e.repeat){
        if(k==="Escape"||k==="KeyI")this.navigate("back");
        else if(k==="Enter"||k==="Space")this.navigate("confirm");
        else if(k.startsWith("Arrow"))this.navigate(k.slice(5).toLowerCase());
        else if(/^Digit[1-5]$/.test(k)){
          const id="buy-"+(Number(k.slice(5))-1);
          this.panel.querySelector<HTMLButtonElement>('[data-id="'+id+'"]')?.focus();
        }
      }
    }
    e.stopImmediatePropagation();e.preventDefault();
  };
  navigate(key:string){
    const all=Array.from(this.panel.querySelectorAll<HTMLButtonElement>("button:enabled"));
    const i=all.indexOf(document.activeElement as HTMLButtonElement);
    if(key==="back"){
      if(this.book)this.press("cancel");
      else if(this.inspect)this.close();
      else if(this.selected||this.gear>=0||this.retrain)this.press("cancel");
      else all.at(-1)?.focus();
    }else if(key==="confirm")all[i]?.click();
    else all[(i+all.length+(key==="left"||key==="up"?-1:1))%all.length]?.focus();
  }
  tick(){
    if(!this.visible&&this.sim.fieldCounter)this.show();
    const second=this.sim.field?.state.secondary;
    const display=second&&!this.visible&&this.canInspect()?second:"";
    if(display!==this.lastExtra){
      this.extra.hidden=!display;
      this.extra.textContent=(this.keyF?"F / ":"")+"LB · "+kitLabel(display);
      this.lastExtra=display;
    }
    if(second){
      const pressed=!!navigator.getGamepads?.().some(p=>p?.buttons[4]?.pressed);
      if(display&&pressed&&!this.bumper)this.sim.useReserveKit("secondary");
      this.bumper=pressed;
    }
    return this.visible;
  }
  private show(){
    this.visible=true;
    (document.fullscreenElement??document.body).append(this.panel);
    this.panel.replaceChildren();this.draw();
  }
  private close(){
    this.visible=this.inspect=this.retrain=this.book=false;
    this.selected="";this.gear=-1;this.panel.remove();
  }
  private press(id:string){
    this.sound();
    if(id==="secondary"){this.sim.useReserveKit("secondary");this.close();return}
    if(id==="exit"){
      if(!this.inspect)this.sim.chooseOption("shop-leave");
      this.close();return;
    }
    if(id==="book"||id.startsWith("tab-")){
      this.book=true;this.category=id==="book"?0:Number(id.slice(4));this.draw();return;
    }
    if(id==="cancel"){this.book=false;this.selected="";this.gear=-1;this.retrain=false}
    else if(id==="retrain"){this.retrain=true;this.gear=-1;this.selected=""}
    else if(id.startsWith("gear-")){this.gear=Number(id.slice(5));this.retrain=false;this.selected=""}
    else if(id==="yes"||id.startsWith("lock-")||id.startsWith("learn-")){
      this.sim.chooseOption(id==="yes"?this.selected:id);
      this.selected="";this.gear=-1;this.retrain=false;
    }else this.selected=id;
    this.draw();
  }
  private draw(){
    const f=this.sim.field!,s=f.state,c=this.sim.fieldCounter;
    const snap=this.sim.snapshot(),inv=snap.weaponInventory;
    const acquired=[...snap.ownedItemIds,...snap.relicIds,...inv.rack.map(r=>r.tile?.weaponId),...inv.stash.map(t=>t?.weaponId),
      snap.equippedArtifactId,s.primary,s.secondary,snap.fieldKit,...s.picks.map(p=>"talent-"+p.id)].filter((k):k is string=>!!k);
    const mastery=Object.entries(snap.runMetrics.damageByWeapon).flatMap(([id,damage])=>
      [250,1000,2500].filter(threshold=>damage>=threshold).map(threshold=>"master-"+threshold+"-"+id));
    const goals=[
      {id:"supply",name:"Quartermaster",goal:"Own five pieces of gear",met:snap.ownedItemIds.length>=5},
      {id:"forge",name:"Master smith",goal:"Equip a tier III weapon",met:inv.rack.some(r=>(r.tile?.tier??0)>=3)},
      {id:"link",name:"Fireteam",goal:"Equip three weapons from one family",met:links(snap.equippedWeapons.map(w=>w.weaponId),inv.rack.length).some(v=>v.n>=3)},
      {id:"flawless",name:"Hold the line",goal:"Finish wave 4 or later with full HP",met:snap.waveNumber>=4&&snap.playerHealth>=snap.playerMaxHealth&&!!c},
    ];
    const directive=goals[((this.sim.dropSeed??0)>>>0)%goals.length]!;
    if(this.sim.dropSeed!==null&&directive.met)acquired.push("patch-"+directive.id);
    this.save?.recordDiscoveries([...acquired,...mastery]);
    const actions=this.sim.fieldActions;
    const buttons=(group:string)=>actions.filter(a=>a.group===group);
    const button=(id:string,label:string,disabled=false)=>'<button data-id="'+id+'" '+(disabled?"disabled":"")+'>'+label+'</button>';
    if(this.book){
      const seen=new Set(this.save?.load().progress.discoveries??acquired);
      const pages=[
        Object.values(guns).map(g=>({id:g.id,name:g.displayName,description:g.description+" · Mastery "+[250,1000,2500].filter(threshold=>seen.has("master-"+threshold+"-"+g.id)).length+"/3"})),ITEM_CATALOG,
        kits.map(id=>({id,name:kitLabel(id),description:POWERUP_CATALOG[id].description})),RELIC_CATALOG,ARTIFACT_CATALOG,
        goals.map(g=>({id:"patch-"+g.id,name:g.name,description:g.goal+" during the matching Quick Drop assignment."})),
        talents.map(([name,description],i)=>({id:"talent-"+i,name,description:i>=55?"Hybrid · "+description:i>=40?schools[Math.floor((i-40)/3)]+" · "+description:description})),
        brood.map(([name,description],i)=>({name,description,id:"brood-"+i}))
      ];
      const rows=pages[this.category]!;
      this.panel.innerHTML='<main><header><h2>Field guide</h2><strong>'+(this.category===7?"16 threats":rows.filter(r=>seen.has(r.id)).length+' / '+rows.length+' acquired')+'</strong></header><div class="lb-scroll"><div class="lb-line">'+
        ["Weapons","Items","Kits","Relics","Artifacts","Patches","Training","Threats"].map((name,i)=>button("tab-"+i,name,i===this.category)).join("")+
        '</div><div class="lb-book">'+rows.map(r=>'<article><b>'+(this.category===7?"":seen.has(r.id)?"◆ ":"◇ ")+r.name+'</b><small>'+r.description+'</small></article>').join("")+
        '</div></div><footer>◆ Collected · Mastery at 250, 1,000 and 2,500 damage per run'+button("cancel","Back")+'</footer></main>';
      this.panel.querySelector<HTMLButtonElement>("button:enabled")?.focus();return;
    }
    const icon=(id:WeaponId)=>'<img alt="" src="'+this.icon(id)+'">';
    const stats=(id:WeaponId,tier:number,mount=0)=>{
      const g=guns[id],mult=power(f.hero,mount,tier);
      return (g.beamDamagePerSecond?Math.round(g.beamDamagePerSecond*mult)+" beam DPS":(g.projectileDamage*mult).toFixed(1)+" × "+g.projectileCount+" · "+Math.round(g.projectileDamage*mult*g.projectileCount/Math.max(.01,g.fireIntervalSeconds))+" raw DPS")
        +(tier===5?" · "+legend(id):"")+" · "+g.attackPattern.replaceAll("-"," ")+(g.pierceCount?" · Pierce "+g.pierceCount:"")+(g.chainCount?" · Chain "+g.chainCount:"")+(g.explosionRadiusMetres?" · Blast "+g.explosionRadiusMetres+" m":"");
    };
    const badge=(a:Action)=>{
      if(a.icon)return icon(a.icon);
      if(!a.id.startsWith("buy-"))return "";
      const o=f.offers[Number(a.id.slice(4))]!;
      const passive=o.item?itemById(o.item):undefined;
      if(passive){
        const symbols={offence:"M5 32 27 10l7 1-1 7L11 36ZM10 20l12 12",defence:"M20 3 34 9v11Q31 31 20 37 9 31 6 20V9ZM20 5V34",
          sustain:"M15 4h10v11h11v10H25v11H15V25H4V15h11Z",mobility:"M7 30 20 17 33 30M7 19 20 6 33 19",
          economy:"M20 3 36 20 20 37 4 20ZM12 20h16M20 12v16",risk:"M20 4 37 34H3ZM20 14v10M20 28v3"};
        const shape=passive.tags.find(t=>Object.hasOwn(symbols,t)) as keyof typeof symbols|undefined;
        return '<svg aria-hidden="true" viewBox="0 0 40 40" style="stroke:'+({common:"#b3cadf",uncommon:"#76e8a9",rare:"#74b9ff",legendary:"#ffcd64",cursed:"#ff7f9c"})[passive.rarity]+'"><path d="'+symbols[shape??"offence"]+'"/></svg>';
      }
      const path=o.kind==="kit"?(o.index?"M23 3 9 23h10l-2 14 14-22H21Z":"M15 5h10v10h10v10H25v10H15V25H5V15h10Z"):
        ["M4 20h10m12 0h10M20 4v10m0 12v10M8 20a12 12 0 1 1 24 0 12 12 0 1 1-24 0","M6 24 20 10l14 14M6 34l14-14 14 14","M7 7l12 13L7 33m14-26 12 13-12 13"][o.index];
      return '<svg aria-hidden="true" viewBox="0 0 40 40"><path d="'+path+'"/></svg>';
    };
    const card=(a:Action)=>button(a.id,badge(a)+'<b>'+a.name+'</b><small>'+a.description+'</small>'+(a.cost?'<strong>'+a.cost+' SCR</strong>':""),!a.affordable);
    const offers=f.offers.map((o,k)=>{
      const a=actions.find(x=>x.id==="buy-"+k);
      return o&&a?'<article>'+card(a)+button("lock-"+k,s.locked===o?"◆ LOCKED":"◇ LOCK")+'</article>':'<article class="sold">ISSUED</article>';
    }).join("");
    const slots=[...inv.rack.map(r=>r.tile),...inv.stash];
    const [, , ,rate,label,bonus]=profiles[f.hero];
    const empty=inv.rack.filter(t=>!t.tile).length;
    const rack=slots.map((t,i)=>button("gear-"+i,t?icon(t.weaponId)+'<small style="color:'+["#cad6e0","#85f8b1","#80c8ff","#d49aff","#ffae54"][t.tier-1]+'">'+["I","II","III","IV","V"][t.tier-1]+'</small>':(inv.rack[i]?.weaponClass??"–"),!t)).join("");
    const choice=actions.find(a=>a.id===this.selected);
    const tile=slots[this.gear];
    const gun=tile&&guns[tile.weaponId];
    const place=inv.rack.slice(0,this.gear).filter(r=>r.tile).length;
    const preview = choice?.icon && choice.description.startsWith("Equip") ? (()=>{
      const g=guns[choice.icon!];
      const index=inv.rack.findIndex(r=>!r.tile&&(r.weaponClass==="all"||r.weaponClass===g.weaponClass));
      const mount=inv.rack.slice(0,index).filter(r=>r.tile).length;
      const loss=empty<=2?bonus:0;
      return " · Mount "+(index+1)+" at "+Math.round(power(f.hero,mount,1)*100)+"%"+(loss?" · Lose "+loss+"% "+label:"");
    })():"";
    const detail=choice?'<b>'+choice.name+'</b> · '+choice.description+preview+(choice.icon?' · '+guns[choice.icon].description+"<p>"+stats(choice.icon,f.offers[Number(choice.id.slice(4))]?.tier??1)+"</p>":"")+button("yes","Confirm"+(choice.cost?" · "+choice.cost+" SCR":"")):
      this.retrain?buttons("Retrain").map(card).join("")||"No alternative ranks available":
      tile&&gun?'<b>'+gun.displayName+' · Tier '+tile.tier+'</b> · '+gun.description+'<p>'+stats(tile.weaponId,tile.tier,this.gear<inv.rack.length?place:0)+'</p>'+(this.gear<inv.rack.length?Math.round(power(f.hero,place,tile.tier)*100)+"% base":"Reserve")+buttons("Gear "+this.gear).map(card).join(""):"";
    const sets=links(snap.equippedWeapons.map(w=>w.weaponId),inv.rack.length).map(v=>v.name+" ×"+v.n+(v.grade===2?" +12%":v.grade? " +5%":"")).join(" / ");
    const damage=Object.entries(snap.runMetrics.damageByWeapon).map(([id,n])=>guns[id as WeaponId].displayName+" "+Math.round(n)).join(" / ");
    const incoming=Object.entries(snap.runMetrics.damageTakenBySource).filter(([,n])=>n>0).map(([id,n])=>id+" "+Math.ceil(n)).join(" / ");
    const next=this.sim.dropSeed!==null||new URLSearchParams(location.search).has("daily")?(snap.waveNumber===9?"FINAL BOSS":"WAVE "+(snap.waveNumber+1)+(snap.waveNumber===4?" · MINI-BOSS":snap.waveNumber>=6?" · SWARM":"")):"EXPEDITION";
    const scroll=this.panel.querySelector(".lb-scroll")?.scrollTop??0;
    this.panel.innerHTML='<main><header><div><small>'+f.hero+' / LV '+snap.level+' · '+(this.inspect?"PAUSED":"NEXT / "+next)+'</small><h2>'+(this.inspect?"Loadout":"Field armoury")+'</h2></div><b>'+Math.ceil(snap.playerHealth)+' / '+Math.ceil(snap.playerMaxHealth)+' HP</b><strong>'+Math.floor(snap.securedScrap)+' SCR</strong></header>'+
      '<div class="lb-scroll">'+(c?.shop?'<div class="lb-stock">'+offers+'</div>':"")+
      '<div class="lb-line"><b>'+s.points+' SP</b>'+buttons("Training").map(card).join("")+'</div>'+
      '<div class="lb-line">'+buttons("Services").map(card).join("")+(c&&s.credits?button("retrain","Retrain × "+s.credits):"")+
      '<small>Next retrain in '+(rate-s.earned%rate)+' LV · DMG +'+s.modules[0]!*5+'% / Move +'+s.modules[1]!*4+'% / Rate +'+s.modules[2]!*5+'% · Kit '+kitLabel(s.primary??snap.fieldKit??(snap.uraniumKitAvailable?"uranium":undefined))+" · F "+(s.secondary?kitLabel(s.secondary):f.hero==="medic"||s.earned>=4?"Empty":"at +4 LV")+'</small></div>'+
      '<div class="lb-line"><b>Rack '+(inv.rack.length-empty)+'/'+inv.rack.length+'</b><small>+'+Math.min(2,empty)*bonus+'% '+label+' · Reserve '+inv.stash.filter(Boolean).length+'/'+inv.stash.length+'</small></div><div class="lb-rack" style="--slots:'+slots.length+'">'+rack+'</div>'+
      (buttons("Specialist").length?'<div class="lb-line"><b>Specialist</b>'+buttons("Specialist").map(card).join("")+'</div>':"")+
      (this.sim.dropSeed!==null?'<div class="lb-line"><small>'+directive.name+' · '+directive.goal+(directive.met?" ◆ Patch earned":"")+'</small></div>':"")+
      '<div class="lb-line"><small>Sets · '+sets+'<br>Gear · '+(snap.ownedItemIds.map(id=>itemById(id)?.name).filter(Boolean).join(" / ")||"None")+'<br>Run damage · '+(damage||"None")+'<br>Incoming · '+(incoming||"None")+'</small></div></div>'+
      '<footer>'+button("book","Field guide")+(this.inspect&&s.secondary?button("secondary","Use "+kitLabel(s.secondary)):"")+'<small>Inspect a weapon for details · Unspent points carry over</small>'+button("exit",this.inspect?"Resume":"Deploy ▸")+'</footer>'+
      (detail?'<aside><div>'+detail+button("cancel","Back")+'</div></aside>':"")+'</main>';
    this.panel.querySelector(".lb-scroll")!.scrollTop=scroll;
    const reserve=this.panel.querySelectorAll<HTMLElement>(".lb-rack button")[inv.rack.length];
    if(reserve)reserve.style.marginLeft="10px";
    if(detail)this.panel.querySelectorAll<HTMLElement>("main > :not(aside)").forEach(e=>e.inert=true);
    this.panel.querySelector<HTMLButtonElement>(detail?"aside button:enabled":"button:enabled")?.focus();
  }
  private images=new Map<string,string>();
  private icon(id:WeaponId){
    const {texture,frame}=weaponTilePresentation(id);
    if(!this.images.has(id))this.images.set(id,this.textures.exists(texture)?this.textures.getBase64(texture,frame):"");
    return this.images.get(id);
  }
}
