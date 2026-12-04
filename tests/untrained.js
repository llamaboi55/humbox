const {load,run,readF32}=require('./harness');const fs=require('fs');const lab=JSON.parse(fs.readFileSync('bb_lab.json'));
const p=load(48000);p.onMsg({type:'params',p:{mode:'triggers',gate:-55,pads:[{slot:'kick'},{slot:'snare'},{slot:'hhc'}]}});
const ev=run(p,readF32('bb_test.f32')).filter(e=>e.type==='trig');const map={0:0,1:1,2:2,3:2,4:1};let ok=0,n=0,used=new Set();
for(const [t,c] of lab.test){const k=ev.findIndex((e,i)=>!used.has(i)&&e.time>=t-0.005&&e.time<t+0.06);if(k<0)continue;used.add(k);n++;if(ev[k].pad===map[c])ok++;}
console.log(`untrained 3-class (kick/snare/hat, rim→snare, open hat→hat): ${(100*ok/n).toFixed(1)}% of ${n}`);
