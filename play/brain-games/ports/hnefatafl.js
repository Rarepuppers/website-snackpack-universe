import {range} from './kit.js'
import {make} from './boards.js'
export const theme='walnut'
// cells: 0 empty, 1 attacker, 2 defender, 3 king
const maps={
  7:['...a...','...a...','...d...','aadkdaa','...d...','...a...','...a...'],
  9:['...aaa...','....a....','....d....','a...d...a','aaddkddaa','a...d...a','....d....','....a....','...aaa...'],
}
const size=c=>Math.sqrt(c.length)
const step=(i,d,n)=>{const r=Math.floor(i/n)+[-1,0,1,0][d],c=i%n+[0,1,0,-1][d];return r<0||c<0||r>=n||c>=n?-1:r*n+c}
const special=(i,n)=>i===(n*n-1)/2||i===0||i===n-1||i===n*n-n||i===n*n-1
function moves(cells,turn){
  const n=size(cells),out=[]
  cells.forEach((v,i)=>{
    if(!v||(v===1)===!!turn)return
    for(let d=0;d<4;d++)for(let j=step(i,d,n);j>=0&&!cells[j];j=step(j,d,n)){
      if(v===3||!special(j,n))out.push([i,j])
      else if(j===(n*n-1)/2)break
    }
  })
  return out
}
function play(cells,[a,b],turn){
  const n=size(cells),c=[...cells],mid=(n*n-1)/2
  c[b]=c[a]
  c[a]=0
  const foe=v=>turn?v===1:v>1,friend=j=>j>=0&&(c[j]?!foe(c[j]):special(j,n))
  for(let d=0;d<4;d++){
    const j=step(b,d,n)
    if(j<0||!foe(c[j]))continue
    if(c[j]===3){
      // On or beside the throne the king must be surrounded on every side.
      const near=j===mid||range(4).some(e=>step(j,e,n)===mid)
      if(near?range(4).every(e=>{const x=step(j,e,n);return x===mid&&!c[x]||c[x]===1}):friend(step(j,d,n)))c[j]=0
    }else if(friend(step(j,d,n)))c[j]=0
  }
  return c
}
const home=(cells,k)=>{const n=size(cells),r=Math.floor(k/n),c=k%n;return n===7?special(k,n)&&k!==(n*n-1)/2:r===0||c===0||r===n-1||c===n-1}
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  sides:['Attackers','King’s side'],side:m=>m==='attack'?0:1,depth:3,limit:80,
  start:mode=>maps[mode==='large'?9:7].join('').split('').map(x=>'.adk'.indexOf(x)),moves,play,
  over(c,turn){const k=c.indexOf(3);return k<0?0:home(c,k)?1:!moves(c,turn).length?1-turn:undefined},
  rate(c,turn){
    const n=size(c),k=c.indexOf(3),men=c.filter(v=>v===2).length,foes=c.filter(v=>v===1).length
    let open=0,guard=0
    for(let d=0;d<4;d++){
      let j=step(k,d,n)
      if(c[j]===1)guard++
      while(j>=0&&!c[j]){if(home(c,j))open+=3;open+=.25;j=step(j,d,n)}
    }
    const v=men*22-foes*(n===7?13:11)+open*9-guard*12
    return turn?v:-v
  },
  quiet:(a,b)=>a.filter(Boolean).length===b.filter(Boolean).length,score:(c,p)=>c.filter(v=>p?v>1:v===1).length,
  tell:(a,m,b)=>{const d=a.filter(Boolean).length-b.filter(Boolean).length;return d?'captured '+d+'.':'moved.'},why:(c,e)=>e?'The king got away.':'The king is captured.',
  points:c=>c,wide:size,place:(i,c)=>{const n=size(c);return [(i%n+.5)*100/n,(Math.floor(i/n)+.5)*100/n]},name:(i,c)=>'Row '+(Math.floor(i/size(c))+1)+', column '+(i%size(c)+1),piece:v=>v?{cls:['','dark','light','light king'][v],text:v===3?'♚':'',name:['','attacker','defender','king'][v]}:null,
  ask:(c,t)=>t?'Move the king or a defender in a straight line.':'Move an attacker in a straight line.',cls:'cells',
  spot:(i,c)=>{const n=size(c);return n===7&&special(i,n)||i===(n*n-1)/2?'mark':''},
})
