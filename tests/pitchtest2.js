const {load,run,readF32}=require('./harness');const fs=require('fs');
const chrom=[0,1,2,3,4,5,6,7,8,9,10,11];const opt=JSON.parse(process.argv[2]||'{}');
let agg=[0,0,0,0];
for(const name of ['vocadito_10','vocadito_14']){
  const x=readF32(name+'.f32'),ref=JSON.parse(fs.readFileSync(name+'_ref.json'));
  const p=load(48000); p.onMsg({type:'params',p:{mode:'pitch',scale:chrom,gate:-55,...opt}});
  const ev=run(p,x);
  const ui=ev.filter(e=>e.type==='ui');let k=0;const rawAt=t=>{while(k<ui.length-1&&ui[k+1].time<=t)k++;return ui[k]};
  const ons=ev.filter(e=>e.type==='on'||e.type==='off');let cur=-1,j=0;const at=t=>{while(j<ons.length&&ons[j].time<=t){cur=ons[j].type==='on'?ons[j].note:(ons[j].note===cur?-1:cur);j++}return cur};
  let rawOk=0,rawN=0,rawOct=0,nOk=0,nN=0,nMiss=0,fp=0;
  for(const [t,m] of ref){const u=rawAt(t+0.03);const n=at(t+0.03);
    if(m!=null){ if(u&&u.mf!=null){rawN++; const d=Math.abs(u.mf-m); if(d<0.5)rawOk++; else if(Math.abs(d-12)<1)rawOct++;} else rawN++;
      if(n>=0){nN++; if(Math.abs(n-m)<0.75)nOk++;} else nMiss++; }
    else if(n>=0) fp++;}
  const onsN=ev.filter(e=>e.type==="on").length;let shortN=0;{const o=new Map();for(const e of ev){if(e.type==="on")o.set(e.note,e.time);else if(e.type==="off"&&o.has(e.note)){if(e.time-o.get(e.note)<0.07)shortN++;o.delete(e.note)}}}
  console.log(name,`raw f0 within 50c: ${(100*rawOk/rawN).toFixed(1)}% (octave err ${(100*rawOct/rawN).toFixed(1)}%) | held note within 0.75st: ${(100*nOk/nN).toFixed(1)}% of voiced-with-note, missed ${(100*nMiss/(nN+nMiss)).toFixed(1)}%, false ${fp} frames, notes ${onsN}, short<70ms ${shortN}`);
}
