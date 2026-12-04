// Training capture + live detection across mic levels, with the gate set the way Auto-gate sets it.
const {load,run}=require('./harness');const sr=48000;
function rnd(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296*2-1}}
function synth(kind,r){const n=Math.round(sr*0.15),x=new Float32Array(n);let lp=0,hp=0,prev=0;for(let i=0;i<n;i++){const t=i/sr,w=r();
  if(kind==='kick'){const f=70*(1+2*Math.exp(-t*60));x[i]=Math.sin(2*Math.PI*f*t)*Math.exp(-t/0.06)+(lp+=(w-lp)*0.15)*Math.exp(-t/0.006)*2;}
  else if(kind==='snare'){hp=w-prev;prev=w;x[i]=(hp*0.7+w*0.3)*Math.exp(-t/0.045)*1.5;}
  else {hp=w-prev;prev=w;x[i]=hp*Math.exp(-t/0.025)*1.2;}}
  let pk=0;for(const v of x)pk=Math.max(pk,Math.abs(v));for(let i=0;i<n;i++)x[i]/=pk;return x;}
function build(kind,peakDb,noiseDb,seed){const r=rnd(seed),gap=sr*0.45,total=sr*1.5+8*(gap+sr*0.15),x=new Float32Array(total);const na=Math.pow(10,noiseDb/20)*1.7;
  for(let i=0;i<total;i++)x[i]=r()*na;let pos=sr*1.5;const a=Math.pow(10,peakDb/20);for(let k=0;k<8;k++){const s=synth(kind,r);for(let i=0;i<s.length;i++)x[pos+i]+=s[i]*a*(0.8+0.4*Math.abs(r()));pos+=s.length+gap;}return x;}
function autoGate(x){const v=[];for(let i=0;i+128<=sr*1.2;i+=128){let e=0;for(let j=0;j<128;j++)e+=x[i+j]*x[i+j];v.push(10*Math.log10(e/128+1e-12));}v.sort((a,b)=>a-b);
  const p50=v[v.length>>1];return Math.max(-75,Math.min(-38,Math.round(p50+6)));}
let fails=0;const rows=[];
for(const noise of [-70,-55]) for(const pk of [-50,-44,-38,-30,-20,-10,-4]) for(const kind of ['kick','snare','hat']){
  const x=build(kind,pk,noise,7+pk*3+noise),gate=autoGate(x);
  let p=load(sr);p.onMsg({type:'params',p:{mode:'both',gate}});p.onMsg({type:'train',pad:0});
  const cap=run(p,x).filter(e=>e.type==='sample').length;
  p=load(sr);p.onMsg({type:'params',p:{mode:'triggers',gate,pads:[{slot:'kick'},{slot:'snare'},{slot:'hhc'}]}});
  const det=run(p,x).filter(e=>e.type==='trig').length;
  const ok=pk-noise>=12?(cap>=7&&det>=7&&det<=9):true; if(!ok)fails++;
  rows.push(`${ok?'  ':'✗ '}noise ${noise} dB  hit peak ${String(pk).padStart(3)} dB  ${kind.padEnd(5)} gate ${gate}: trained ${cap}/8, live hits ${det}/8`);}
// noise-only: no false triggers
for(const noise of [-70,-55,-45]){const r=rnd(99),x=new Float32Array(sr*6);for(let i=0;i<x.length;i++)x[i]=r()*Math.pow(10,noise/20)*1.7;const gate=autoGate(x);
  const p=load(sr);p.onMsg({type:'params',p:{mode:'both',gate}});const ev=run(p,x);const f=ev.filter(e=>e.type==='trig'||e.type==='on').length;if(f)fails++;rows.push(`${f?'✗ ':'  '}noise only ${noise} dB gate ${gate}: false events ${f}`);}
console.log(rows.join('\n'));console.log(fails?`FAILURES: ${fails}`:'ALL PASS');process.exit(fails?1:0);
