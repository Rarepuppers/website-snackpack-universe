import type Phaser from "phaser";

// Original floor kit. Paint four tile variations once per sector. Frame edges
// always land on the same expansion joints, irrespective of room dimensions.
const sectors=[
  ["Outer Colony","#202933","#354150","#e7a259"],
  ["Frozen Relay","#1e3545","#385565","#96edf7"],
  ["Military Stronghold","#252e2c","#47514a","#ffd783"],
  ["Industrial Foundry","#352627","#563f37","#ff833e"],
  ["Research Complex","#1b3242","#395568","#5affca"],
  ["Toxic Wasteland","#232f24","#384632","#aeda51"],
  ["Alien Hive","#2c1d31","#482b47","#e976bc"],
  ["The Last Bastion","#1b233b","#343952","#f1c375"],
] as const;
export function sectorFor(theme:string,zone:number){
  const themes:Record<string,number>={"arctic-relay":1,"bastion-logistics":2,"machine-foundry":3,emberfall:3,
    "science-wing":4,"toxic-bloom":5,"alien-hive":6,"containment-underworld":6,"void-approach":7,"starship-transit":7};
  return [0,1,5,6][zone]??themes[theme]??0;
}
export function laySector(scene:Phaser.Scene,index:number,w:number,h:number,motion:boolean){
  const [name,base,bay,light]=sectors[index]!;
  const key="reforged-ground-"+index;
  let state=125+index*73;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  if(!scene.textures.exists(key)){
    const tex=scene.textures.createCanvas(key,1024,1024)!;
    const c=tex.context;
    for(let i=0;i<4;i++){
      const u=i%2*512,v=Math.floor(i/2)*512;
      c.save();c.translate(u,v);c.beginPath();c.rect(0,0,512,512);c.clip();
      const rect=(x:number,y:number,a:number,b:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,a,b)};
      const path=(points:number[],color:string,width:number)=>{
        c.beginPath();c.moveTo(points[0]!,points[1]!);
        for(let j=2;j<points.length;j+=2)c.lineTo(points[j]!,points[j+1]!);
        c.strokeStyle=color;c.lineWidth=width;c.stroke();
      };
      rect(0,0,512,512,"#101820");
      for(let j=0;j<4;j++){
        const x=j%2*256,y=Math.floor(j/2)*256;
        const g=c.createLinearGradient(x,y,x+220,y+252);
        g.addColorStop(0,bay);g.addColorStop(.56,base);g.addColorStop(1,"#151e29");
        c.fillStyle=g;c.fillRect(x+2,y+2,253,253);
        rect(x+3,y+3,250,2,"#acc3d333");
        for(const a of [14,242])for(const b of [14,242]){
          rect(x+a-4,y+b-4,9,9,"#090e16aa");rect(x+a-2,y+b-3,5,5,"#8295a455");
        }
        if((i+j)%4===0){
          for(let q=0;q<8;q++)rect(x+70+q*15,y+215,9,17,"#0b121a88");
          rect(x+66,y+235,128,1,"#718595");
        }
      }
      if(i===1){
        for(const y of [76,435]){
          rect(0,y,512,6,"#0a1018");rect(0,y+6,512,3,"#92b9c340");
          for(let j=0;j<8;j++)path([12+64*j,y-3,26+64*j,y-18],light+"50",7);
        }
      }
      if(i===2){
        c.font="900 88px monospace";c.fillStyle=light+"25";c.fillText("0"+(index+1),182,238);
        rect(177,246,134,4,light+"32");
      }
      if(index===2&&i!==3){
        for(const x of [92,420]){
          rect(x-24,0,48,512,"#0c10154d");
          for(let y=0;y<512;y+=32)path([x-22,y,x,y+8,x+22,y],light+"24",8);
        }
        if(i===0)for(let j=0;j<3;j++)path([190,178+j*49,256,146+j*49,322,178+j*49],light+"40",14);
      }
      if(index===3&&i!==2){
        for(const y of (i===0?[38,358]:[i===1?38:358])){
          rect(0,y,512,96,"#0b1018");
          for(let j=0;j<5;j++)rect(0,y+10+16*j,512,7,light+"77");
          for(let j=0;j<16;j++)path([32*j,y,32*j+16,y+96],"#27222a",19);
        }
      }
      if(index===4&&i!==3){
        for(let j=0;j<5;j++){
          const x=30+j*14;
          path([x,0,x,92,172+x,264,172+x,512],light+"30",4);
          rect(x+167,350+j*26,14,14,light+"60");
        }
        if(i===0){rect(370,120,24,86,light+"48");rect(339,151,86,24,light+"48");}
      }
      if(index===5||index===6){
        rect(0,0,512,512,base+"cf");
        for(let j=0;j<(index===5?6+i:64);j++){
          const x=index===5?rand()*512:j%8*64+32*(Math.floor(j/8)%2),y=index===5?rand()*512:Math.floor(j/8)*64;
          const radius=index===5?12+rand()*76:24+rand()*17;
          const g=c.createRadialGradient(x,y,0,x,y,radius);
          g.addColorStop(0,"#0c081563");g.addColorStop(.76,light+(i===3?"0a":"1a"));g.addColorStop(1,base+"00");
          c.fillStyle=g;c.fillRect(x-radius,y-radius,radius*2,radius*2);
          if(index===6)path([x,y,x+18,y+44,x+32,y+64],light+"18",4);
          else for(let k=0;k<9;k++)rect(x+rand()*45,y+rand()*41,6,4,light+"38");
        }
      }
      if(index===7&&i===0){
        for(const r of [98,127,140,213]){
          c.beginPath();c.arc(256,256,r,0,Math.PI*2);c.strokeStyle=light+"38";c.lineWidth=r===127?8:2;c.stroke();
        }
        path([202,203,256,245,310,203,298,269,256,312,214,269,202,203],light+"49",12);
      }
      if(index===1){
        for(let j=0;j<12;j++){
          let x=rand()*512,y=rand()*512;
          for(let q=0;q<5;q++){
            const a=x+rand()*73-34,b=y+rand()*38;
            path([x,y,a,b],"#96edff27",2);x=a;y=b;
          }
        }
        for(let j=0;j<310;j++)rect(rand()*512,rand()*512,rand()*8,3,"#bdeaff35");
      }
      if(index===6){
        for(let j=0;j<6;j++){
          let x=rand()*512,y=rand()*512;
          for(let k=0;k<9;k++){
            const a=x+rand()*64-45,b=y+rand()*54-42;
            path([x,y,a,b],"#110d1e55",11-k);path([x+2,y+2,a+2,b+2],light+"2b",3);
            x=a;y=b;
          }
        }
      }
      if(i===3||i===1){
        const x=117+rand()*275,y=135+rand()*220;
        const ash=c.createRadialGradient(x,y,6,x,y,115);
        ash.addColorStop(0,"#04091088");ash.addColorStop(1,"#02030a00");
        c.fillStyle=ash;c.fillRect(x-115,y-115,230,230);
        for(let j=0;j<42;j++){
          const a=rand()*Math.PI*2,l=rand()*80;
          path([x+Math.cos(a)*l,y+Math.sin(a)*l,x+Math.cos(a)*(l+rand()*45),y+Math.sin(a)*(l+rand()*45)],"#04070d42",rand()*7);
        }
      }
      for(let j=0;j<4100;j++)rect(rand()*512,rand()*512,rand()*4,1,rand()>.5?"#06081433":"#ceedff14");
      c.restore();tex.add(i,0,u,v,512,512);
    }
    tex.refresh();
  }
  // Layout must not depend on whether a previous visit warmed the texture cache.
  state=2837+index*73;
  const size=192;
  for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){
    const tile=scene.add.image(x,y,key,Math.floor(rand()*4)).setOrigin(0).setDisplaySize(size,size).setDepth(-20);
    if(x+size>w||y+size>h)tile.setCrop(0,0,512*Math.min(1,(w-x)/size),512*Math.min(1,(h-y)/size));
  }
  const tint=parseInt(light.slice(1),16);
  const rim=scene.add.graphics().setDepth(-10);
  // Flush expansion joints separate the walkway from the perimeter.
  for(const y of [64,h-72]){
    rim.fillStyle(0x090c14,.78).fillRect(0,y,w,9);
    for(let x=0;x<w;x+=48){
      rim.fillStyle(tint,.28).fillRect(x,y+2,43,1);
      rim.fillStyle(0x566275,.48).fillRect(x,y+4,4,4);
    }
  }
  for(const x of [0,w-29]){
    rim.fillStyle(0x090e18,.89).fillRect(x,0,29,h);
    for(let j=0;j<h;j+=64){
      rim.fillStyle(tint,.17).fillRect(x+3,j,23,58);
      rim.fillStyle(0x0c111a).fillRect(x+7,j+6,15,44);
      rim.fillStyle(tint,.6).fillRect(x+12,j+17,5,22);
    }
  }
  for(const y of [12,h-12])for(let x=56;x<w;x+=176){
    scene.add.rectangle(x,y,81,12,0x090f17).setDepth(81);
    for(let j=0;j<6;j++)rim.fillStyle(tint,.04).fillCircle(x,y,18+j*10);
    const lamp=scene.add.rectangle(x,y,51,3,tint,.83).setDepth(82);
    lamp.once("destroy",()=>scene.tweens.killTweensOf(lamp));
    if(motion)scene.tweens.add({targets:lamp,alpha:.38,duration:1450+x%500,repeat:-1,yoyo:true});
  }
  return name;
}
