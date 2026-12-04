// Steady humming (no sharp onsets) must still fill the "singing" training class.
const {load,run}=require('./harness');const sr=48000,x=new Float32Array(sr*4);
for(let i=0;i<x.length;i++){const t=i/sr,f=150+20*Math.sin(2*Math.PI*0.5*t);const a=Math.min(1,t/0.4)*0.2;let s=0;for(let k=1;k<6;k++)s+=Math.sin(2*Math.PI*f*k*t)/k;x[i]=a*s;}
const p=load(sr);p.onMsg({type:'params',p:{mode:'both',gate:-55}});p.onMsg({type:'train',pad:8});
const n=run(p,x).filter(e=>e.type==='sample'&&e.pad===8).length;console.log('singing samples from 4 s of smooth humming:',n);process.exit(n>=8?0:1);
