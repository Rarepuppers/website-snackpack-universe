// Original score and synthesis master for Weekend Away. Run from the game
// directory with Node and oggenc. Reverb tails wrap into the opening bar.
import { execFileSync } from 'node:child_process';
const rate=48000, beat=.75, samples=rate*72;
const audio=new Float32Array(samples*2);
function note(at,midi,beats,volume,pan,bell=false) {
  const start=Math.round(at*beat*rate);
  const n=Math.round(beats*beat*rate);
  const freq=2*Math.PI*440*2**((midi-69)/12);
  for(let i=0;i<n;i++){
    const t=i/rate, phase=t*freq;
    const tone=Math.sin(phase)+.22*Math.sin(2*phase+.1)+
      (bell ? .21 : .06)*Math.sin(phase*3.01)*Math.exp(-5*t);
    const env=(1-Math.exp(-t*(bell?150:45)))*Math.exp(-i/n*3.6)*Math.min(1,(n-i)/1800);
    const v=volume*env*tone;
    const frame=(start+i)%samples;
    audio[frame*2]+=v*(1-pan);
    audio[frame*2+1]+=v*(1+pan);
  }
}
const chords=[[41,57,60,64],[43,55,59,62],[40,55,59,62],[45,57,60,64],
  [38,53,57,60],[43,53,57,62],[36,52,55,59],[36,52,57,60]];
const melody=[[69,72,76],[74,71],[67,71,74],[72,69],[65,69,72],[71,69,67],[64,67,71],[69]];
for(let bar=0;bar<24;bar++){
  const base=4*bar, [bass,...chord]=chords[bar%8];
  note(base,bass,3.8,.48,0);
  for(const [i,pitch] of chord.entries()){
    note(base+.5+i*.48,pitch,3,.23,(i-1)*.22);
    note(base+2.5+i*.04,pitch,1.7,.11,.14);
  }
  const phrase=melody[bar%8];
  for(const [i,pitch] of phrase.entries()){
    const offset=bar>=8 && bar<16 ? [0,1.5,2.5] : [.5,1,2];
    const key=bar>=8 && bar<16 ? phrase.at(-1-i) : pitch;
    note(base+offset[i],key,2.4,.22,.18,true);
    note(base+offset[i]+.34,key,2,.042,-.36,true);
  }
  if(bar>=16 && bar%2===0) note(base+3.5,chord[1]+12,1.5,.12,-.26,true);
}
let peak=0;
for(const value of audio) peak=Math.max(peak,Math.abs(value));
const pcm=Buffer.alloc(audio.length*2);
for(let i=0;i<audio.length;i++) pcm.writeInt16LE(Math.round(21200*audio[i]/peak),2*i);
execFileSync('oggenc',['-Q','-r','-R',String(rate),'-C','2','-q','3','-o','assets/ogg/music_away.ogg','-'],{input:pcm});
