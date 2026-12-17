import type { CombatSimulation } from "../combat/CombatSimulation";
import { WEAPON_CATALOG as guns,type WeaponId } from "../content/weaponCatalog";
import { power,profiles,type Action } from "../equipment/FieldArmoury";
import {weaponTilePresentation} from "./WeaponTileFrames";
import "./field.css";

export class FieldPanel {
  private panel=document.createElement("section");
  private visible=false;
  private inspect=false;
  private selected="";
  private gear=-1;
  private retrain=false;
  constructor(private sim:CombatSimulation,private textures:Phaser.Textures.TextureManager,private sound:()=>void,private canInspect:()=>boolean){
    this.panel.className="lb-field";
    this.panel.setAttribute("aria-label","Field armoury");
    this.panel.onpointerdown=e=>e.stopPropagation();
    this.panel.onclick=e=>{
      const b=(e.target as HTMLElement).closest("button");
      if(b&&!b.disabled)this.press(b.dataset.id!);
    };
    window.addEventListener("keydown",this.key,true);
  }
  destroy(){window.removeEventListener("keydown",this.key,true);this.panel.remove()}
  private key=(e:KeyboardEvent)=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(!this.visible){
      if(e.code!=="KeyI"||!this.canInspect()||e.repeat)return;
      this.inspect=true;this.show();
    }else{
      const k=e.code;
      if(k==="Tab"){e.preventDefault();this.navigate(e.shiftKey?"left":"right");return;}
      if(!e.repeat){
        if(k==="Escape"||k==="KeyI")this.navigate("back");
        else if(k==="Enter"||k==="Space")this.navigate("confirm");
        else if(k.startsWith("Arrow"))this.navigate(k.slice(5).toLowerCase());
        else if(/^Digit[1-4]$/.test(k)){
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
      if(this.inspect)this.close();
      else if(this.selected||this.gear>=0||this.retrain)this.press("cancel");
      else all.at(-1)?.focus();
    }else if(key==="confirm")all[i]?.click();
    else all[(i+all.length+(key==="left"||key==="up"?-1:1))%all.length]?.focus();
  }
  tick(){
    if(!this.visible&&this.sim.fieldCounter)this.show();
    return this.visible;
  }
  private show(){
    this.visible=true;
    (document.fullscreenElement??document.body).append(this.panel);
    this.panel.replaceChildren();this.draw();
  }
  private close(){
    this.visible=this.inspect=this.retrain=false;
    this.selected="";this.gear=-1;this.panel.remove();
  }
  private press(id:string){
    this.sound();
    if(id==="exit"){
      if(!this.inspect)this.sim.chooseOption("shop-leave");
      this.close();return;
    }
    if(id==="cancel"){this.selected="";this.gear=-1;this.retrain=false}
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
    const actions=this.sim.fieldActions;
    const buttons=(group:string)=>actions.filter(a=>a.group===group);
    const button=(id:string,label:string,disabled=false)=>'<button data-id="'+id+'" '+(disabled?"disabled":"")+'>'+label+'</button>';
    const icon=(id:WeaponId)=>'<img alt="" src="'+this.icon(id)+'">';
    const stats=(id:WeaponId,tier:number)=>{
      const g=guns[id],mult=power(f.hero,0,tier);
      return (g.beamDamagePerSecond?Math.round(g.beamDamagePerSecond*mult)+" beam DPS":(g.projectileDamage*mult).toFixed(1)+" base × "+g.projectileCount)
        +" · "+g.attackPattern.replaceAll("-"," ")+(g.pierceCount?" · Pierce "+g.pierceCount:"")+(g.chainCount?" · Chain "+g.chainCount:"")+(g.explosionRadiusMetres?" · Blast "+g.explosionRadiusMetres+" m":"");
    };
    const badge=(a:Action)=>{
      if(a.icon)return icon(a.icon);
      if(!a.id.startsWith("buy-"))return "";
      const o=f.offers[Number(a.id.slice(4))]!;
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
    const rack=slots.map((t,i)=>button("gear-"+i,t?icon(t.weaponId)+'<small>'+["I","II","III"][t.tier-1]+'</small>':(inv.rack[i]?.weaponClass??"–"),!t)).join("");
    const choice=actions.find(a=>a.id===this.selected);
    const tile=slots[this.gear];
    const gun=tile&&guns[tile.weaponId];
    const place=inv.rack.slice(0,this.gear).filter(r=>r.tile).length;
    const detail=choice?'<b>'+choice.name+'</b> · '+choice.description+(choice.icon?' · '+guns[choice.icon].description+"<p>"+stats(choice.icon,f.offers[Number(choice.id.slice(4))]?.tier??1)+"</p>":"")+button("yes","Confirm"+(choice.cost?" · "+choice.cost+" SCR":"")):
      this.retrain?buttons("Retrain").map(card).join("")||"No alternative ranks available":
      tile&&gun?'<b>'+gun.displayName+' · Tier '+tile.tier+'</b> · '+gun.description+'<p>'+stats(tile.weaponId,tile.tier)+'</p>'+(this.gear<inv.rack.length?Math.round(power(f.hero,place,tile.tier)*100)+"% base":"Reserve")+buttons("Gear "+this.gear).map(card).join(""):"";
    const damage=Object.entries(snap.runMetrics.damageByWeapon).map(([id,n])=>guns[id as WeaponId].displayName+" "+Math.round(n)).join(" / ");
    const incoming=Object.entries(snap.runMetrics.damageTakenBySource).filter(([,n])=>n>0).map(([id,n])=>id+" "+Math.ceil(n)).join(" / ");
    const next=this.sim.dropSeed!==null||new URLSearchParams(location.search).has("daily")?(snap.waveNumber===9?"FINAL BOSS":"WAVE "+(snap.waveNumber+1)+(snap.waveNumber===4?" · MINI-BOSS":snap.waveNumber>=6?" · SWARM":"")):"EXPEDITION";
    const scroll=this.panel.querySelector(".lb-scroll")?.scrollTop??0;
    this.panel.innerHTML='<main><header><div><small>'+f.hero+' / LV '+snap.level+' · '+(this.inspect?"PAUSED":"NEXT / "+next)+'</small><h2>'+(this.inspect?"Loadout":"Field armoury")+'</h2></div><b>'+Math.ceil(snap.playerHealth)+' / '+Math.ceil(snap.playerMaxHealth)+' HP</b><strong>'+Math.floor(snap.securedScrap)+' SCR</strong></header>'+
      '<div class="lb-scroll">'+(c?.shop?'<div class="lb-stock">'+offers+'</div>':"")+
      '<div class="lb-line"><b>'+s.points+' SP</b>'+buttons("Training").map(card).join("")+'</div>'+
      '<div class="lb-line">'+buttons("Services").map(card).join("")+(c&&s.credits?button("retrain","Retrain × "+s.credits):"")+
      '<small>Next retrain in '+(rate-s.earned%rate)+' LV · DMG +'+s.modules[0]!*5+'% / Move +'+s.modules[1]!*4+'% / Rate +'+s.modules[2]!*5+'% · Kit '+(snap.fieldKit??(snap.uraniumKitAvailable?"Uranium":"Empty"))+'</small></div>'+
      '<div class="lb-line"><b>Rack '+(inv.rack.length-empty)+'/'+inv.rack.length+'</b><small>+'+Math.min(2,empty)*bonus+'% '+label+' · Reserve '+inv.stash.filter(Boolean).length+'/'+inv.stash.length+'</small></div><div class="lb-rack" style="--slots:'+slots.length+'">'+rack+'</div>'+
      (buttons("Specialist").length?'<div class="lb-line"><b>Specialist</b>'+buttons("Specialist").map(card).join("")+'</div>':"")+
      '<div class="lb-line"><small>Run damage · '+(damage||"None")+'<br>Incoming · '+(incoming||"None")+'</small></div></div>'+
      '<footer><small>Inspect a weapon for details · Unspent points carry over</small>'+button("exit",this.inspect?"Resume":"Deploy ▸")+'</footer>'+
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
