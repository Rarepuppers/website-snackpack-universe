import {clay} from "./shoreline.js";

// Local coordinates are centred on the pickup. All colours and parts share
// one mesh. The hang tag and its little cross stitch identify crew pickups.
export function findMesh(id){
  const {rod,orb,brick,mesh}=clay();
  const tau=Math.PI*2;
  function loop(x,y,z,rx,ry,r,colour){
    const pt=a=>[x+rx*Math.cos(a),y+ry*Math.sin(a),z];
    for(let j=0;j<12;j++)rod(colour,pt(j*tau/12),pt((j+1)*tau/12),r);
  }
  if(id==="bottle"){
    orb("#168f90",0,-.07,0,.24,.396,.18);
    rod("#42ccb4",[0,-.32,0],[0,.07,0],.227);
    rod("#1e9e99",[0,.16,0],[0,.42,0],.107);
    rod("#76f1cf",[0,.37,0],[0,.436,0],.149);
    rod("#b87533",[0,.43,0],[0,.543,0],.097);
    brick("#ffe2a0",0,-.08,.229,.28,.315,.03,0,0,.12);
    for(const y of [-.01,-.08,-.15])rod("#7d4434",[-.096,y,.25],[.071,y+.024,.25],.012);
    orb("#d9fff3",-.12,.145,.162,.032,.069,.012,0,0,-.39);
  }else if(id==="boot"){
    orb("#703822",.074,-.255,0,.48,.135,.205);
    orb("#ed9a35",.083,-.165,0,.44,.17,.197);
    brick("#cf6a24",-.153,.028,0,.436,.59,.397,0,0,.107);
    brick("#ffd661",-.18,.32,0,.51,.135,.452,0,0,.107);
    orb("#402536",-.188,.386,0,.24,.042,.214);
    for(let j=0;j<3;j++)rod("#fff1b5",[-.122,.112-j*.095,.205],[.078,.133-j*.095,.2],.024);
    for(let j=0;j<5;j++)brick("#542634",-.237+.151*j,-.365,0,.086,.065,.25);
  }else if(id==="net"){
    for(let i=-3;i<=3;i++){
      const x=i*.115;
      for(const sign of [-1,1])rod("#cfe0ba",[x-.155*sign,-.26,0],[x+.155*sign,.26,0],.018);
      orb(i%2?"#ff7a32":"#fff2b9",x,.297,.023,.072,.082,.062);
    }
    for(const y of [-.262,.261])rod("#a55e33",[-.49,y,0],[.49,y,0],.041);
    loop(0,-.013,.12,.075,.31,.032,"#be6022");
  }else if(id==="rings"){
    for(let j=0;j<6;j++)loop(.325*(j%3-1),j<3?.165:-.165,0,.155,.167,.035,"#e8bd78");
    brick("#da9852",.51,.012,0,.082,.23,.052);
  }else{
    for(let j=0;j<8;j++)orb(j%2?"#ffdb84":"#dc914e",Math.sin(j*2.4)*.66,Math.cos(j*.72)*.37,.1,.059,.039,.032);
    return mesh();
  }
  const mark="#ffea86";
  rod(mark,[.29,.48,.1],[.54,.48,.1],.025);
  rod(mark,[.415,.344,.1],[.415,.616,.1],.025);
  const result=mesh();
  result.material.emissive.set("#442811");
  return result;
}
