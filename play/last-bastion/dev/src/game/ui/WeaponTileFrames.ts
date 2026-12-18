import { FRONTIER_IDS, WEAPON_CATALOG, type WeaponId } from "../content/weaponCatalog";

export interface WeaponTilePresentation {
  texture:
    | "frontier-tiles"
    | "batch-i-weapon-tiles-v1"
    | "weapon-identity-atlas-68a-v1"
    | "weapon-identity-atlas-68b-v1"
    | "weapon-identity-atlas-68c-v1"
    | "marauder-ar-tile-v1"
    | "event-horizon-tile-v1";
  frame?: number;
}

/** Stable frame order for the first dedicated expansion atlas. */
export const WEAPON_BATCH_68A_FRAMES: Readonly<Partial<Record<WeaponId, number>>> = Object.freeze({
  railspike: 0,
  "seeker-swarm": 1,
  "cryo-lance": 2,
  "tesla-coil": 3,
  flamethrower: 4,
  sawblade: 5,
  "combat-knife": 6,
  machete: 7,
});

/** Stable frame order for the second dedicated expansion atlas. */
export const WEAPON_BATCH_68B_FRAMES: Readonly<Partial<Record<WeaponId, number>>> = Object.freeze({
  "fire-axe": 0,
  "shock-baton": 1,
  "breaching-maul": 2,
  "plasma-saber": 3,
  "corrosive-lobber": 4,
  "scourge-repeater": 5,
  "bile-lance": 6,
  "rime-cleaver": 7,
});

/** Stable frame order for the final seven player-facing identities. */
export const WEAPON_BATCH_68C_FRAMES: Readonly<Partial<Record<WeaponId, number>>> = Object.freeze({
  "hoarfrost-scatter": 0,
  "glacier-ward": 1,
  "tether-harpoon": 2,
  "sentry-stake": 3,
  emberlance: 4,
  "storm-coil-beam": 5,
  "blight-scythe": 6,
});

/** Dedicated tiles override Batch I without changing its stable eight-frame contract. */
export function weaponTilePresentation(weaponId: WeaponId): WeaponTilePresentation {
  if(FRONTIER_IDS.includes(weaponId))return {texture:"frontier-tiles",frame:FRONTIER_IDS.indexOf(weaponId)};
  if (weaponId === "marauder-ar") return { texture: "marauder-ar-tile-v1" };
  if (weaponId === "event-horizon") return { texture: "event-horizon-tile-v1" };
  const batch68AFrame = WEAPON_BATCH_68A_FRAMES[weaponId];
  if (batch68AFrame !== undefined) {
    return { texture: "weapon-identity-atlas-68a-v1", frame: batch68AFrame };
  }
  const batch68BFrame = WEAPON_BATCH_68B_FRAMES[weaponId];
  if (batch68BFrame !== undefined) {
    return { texture: "weapon-identity-atlas-68b-v1", frame: batch68BFrame };
  }
  const batch68CFrame = WEAPON_BATCH_68C_FRAMES[weaponId];
  if (batch68CFrame !== undefined) {
    return { texture: "weapon-identity-atlas-68c-v1", frame: batch68CFrame };
  }
  return { texture: "batch-i-weapon-tiles-v1", frame: canonicalWeaponTileFrame(weaponId) };
}

/** Resolve a real Scrap Shop weapon choice without changing non-weapon stock art. */
export function shopWeaponTilePresentation(choiceId: string): WeaponTilePresentation | null {
  const prefix = "shop-weapon:";
  if (!choiceId.startsWith(prefix)) return null;
  const weaponId = choiceId.slice(prefix.length);
  return weaponId in WEAPON_CATALOG ? weaponTilePresentation(weaponId as WeaponId) : null;
}

/** Stable eight-frame Batch I contract and fallback for non-player entities.
 * Player-facing expansion weapons use the dedicated overrides above. Keep the
 * fallback pattern mapping for callers explicitly requesting the old atlas.
 */
export function canonicalWeaponTileFrame(weaponId: WeaponId): number {
  switch (weaponId) {
    case "scattergun": return 0;
    case "patrol-blade": return 1;
    case "bolt-carbine": return 2;
    case "grenade-tube": return 3;
    case "arc-carbine": return 4;
    case "bulwark-rotary-cannon": return 5;
    case "injector-carbine": return 6;
    case "bastion-service-rifle": return 7;
    default: return placeholderFrameByPattern(weaponId);
  }
}

/** Legacy atlas fallback, chosen by attack pattern; dedicated tiles resolve above. */
function placeholderFrameByPattern(weaponId: WeaponId): number {
  const stats = WEAPON_CATALOG[weaponId];
  switch (stats.attackPattern) {
    // Contact weapons and the orbiting blade borrow the Patrol Blade.
    case "melee-sweep":
    case "orbit-blade":
      return 1;
    // Sustained cones and any other spread borrow the Scattergun — the
    // spread-shaped tile. `scatter` previously fell through to the rifle, which
    // put a shotgun-shaped weapon on the least shotgun-shaped tile.
    case "beam":
    case "scatter":
      return 0;
    // The orbiting coil borrows the Arc Carbine, its own damage family.
    case "orbit":
      return 4;
    case "chain-projectile":
      return 4;
    // A planted stake reads as ordnance you put down, so it borrows the
    // Grenade Tube alongside the shells.
    case "deployable":
      return 3;
    // Everything else is a projectile. Explosive/gravitic shells borrow the
    // Grenade Tube; the rest borrow the rifle.
    default:
      return stats.explosionRadiusMetres > 0 ? 3 : 7;
  }
}

// Draw at integer resolution, then rotate the completed silhouettes into the rack.
export function installFrontierTiles(textures:Phaser.Textures.TextureManager){
  if(textures.exists("frontier-tiles"))return;
  const canvas=document.createElement("canvas");
  canvas.width=64*FRONTIER_IDS.length;canvas.height=64;
  const ctx=canvas.getContext("2d")!;
  FRONTIER_IDS.forEach((id,i)=>{
    const w=WEAPON_CATALOG[id];
    const glow={fire:"#ff954f",shock:"#ffe077",cryo:"#77eaff",toxic:"#b0fc72",physical:"#c3cef2"}[w.damageType];
    ctx.save();ctx.translate(i*64+32,32);ctx.rotate(-Math.PI/4);
    const rect=(x:number,y:number,width:number,h:number,c:string)=>{ctx.fillStyle=c;ctx.fillRect(x,y,width,h)};
    const dark="#0a1421",steel="#526980",edge="#c0d4e3";
    if(w.attackPattern==="melee-sweep"||w.attackPattern==="orbit-blade"){
      if(w.attackPattern==="orbit-blade"){
        ctx.beginPath();
        for(let tooth=0;tooth<32;tooth++){
          const r=tooth%2?21:28,a=Math.PI*tooth/16;
          ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
        }
        ctx.closePath();ctx.fillStyle=edge;ctx.fill();
        for(const [r,c] of [[19,dark],[15,glow],[10,steel],[5,dark]] as const){
          ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();
        }
      }else{
        rect(-29,-4,39,8,dark);rect(-27,-2,37,4,steel);rect(-9,-10,5,20,glow);
        const width=id==="winter-axe"?19:id==="thunder-pike"?9:5;
        ctx.fillStyle=edge;ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(12,-width);
        ctx.lineTo(29,0);ctx.lineTo(12,width);ctx.fill();rect(0,-2,23,4,glow);
      }
      ctx.restore();return;
    }
    const barrels=w.attackPattern==="scatter"?3:w.projectileCount>1?2:1;
    const length=w.rangeMetres>12?32:26;
    const deep=w.explosionRadiusMetres?10:7;
    rect(-28,-6,15,14,dark);rect(-26,-4,13,8,steel);rect(-26,-4,12,2,edge);
    rect(-16,4,10,15,dark);rect(-14,7,6,10,steel);rect(-14,12,6,2,glow);
    rect(-2,5,10,10+(i%4),dark);rect(0,8,6,6,glow);
    for(let b=0;b<barrels;b++){
      const y=(b-(barrels-1)/2)*7-3;
      rect(9,y,length-9,7,dark);rect(11,y+1,length-13,3,steel);
      rect(14,y+1,length-16,1,edge);rect(length-5,y+1,3,5,glow);
    }
    rect(-19,-deep-2,34,deep*2+4,dark);rect(-17,-deep,30,deep*2,steel);
    rect(-17,-deep,27,3,edge);rect(-11,-3,20,7,dark);
    for(let j=0;j<=i%4;j++)rect(-9+j*5,-2,3,5,glow);
    if(w.rangeMetres>10){rect(-12,-deep-9,17,8,dark);rect(-10,-deep-7,12,3,edge);rect(1,-deep-8,3,6,glow)}
    if(w.homingTurnRateRadiansPerSecond){rect(-6,-14,16,7,dark);rect(-4,-13,12,4,glow)}
    rect(9,-deep,3,deep*2,glow);ctx.restore();
  });
  const atlas=textures.addCanvas("frontier-tiles",canvas);
  FRONTIER_IDS.forEach((_,i)=>atlas?.add(String(i),0,64*i,0,64,64));
}
