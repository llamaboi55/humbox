// Does a note last as long as the hum? Long held notes must stay ONE note; staccato "du du du" must be separate notes.
const {load,run}=require('./harness');const sr=48000;
function rnd(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
// segments: [midi|null, dur, {dip, burst}] -> audio with natural hum: vibrato, amp wobble, breath, attack/release
function hum(segs,{levelDb=-30,noiseDb=-62,seed=1,rel=0.05}={}){
  const r=rnd(seed);let total=0;for(const s of segs)total+=s[1];const x=new Float32Array(Math.ceil((total+0.5)*sr));let t0=0;const truth=[];let ph=0;
  for(const [m,d,o={}] of segs){const n=Math.round(d*sr),i0=Math.round(t0*sr);
    if(m!=null){truth.push([t0,t0+d,m]);const f0=440*Math.pow(2,(m-69)/12),a=Math.pow(10,levelDb/20);
      for(let i=0;i<n;i++){const t=i/sr,vib=Math.pow(2,(0.18*Math.sin(2*Math.PI*5.2*(t0+t)))/12),wob=1+0.25*Math.sin(2*Math.PI*3.1*(t0+t)+seed);
        const env=Math.min(1,t/0.03)*Math.min(1,(d-t)/(o.rel||rel));ph+=2*Math.PI*f0*vib/sr;
        let s=0;for(let k=1;k<=6;k++)s+=Math.sin(k*ph)/(k*k*0.7+0.3);x[i0+i]+=s*a*env*wob+((r()-.5)*a*0.06);}
      if(o.burst){for(let i=0;i<sr*0.012;i++)x[i0+i]+=(r()-.5)*Math.pow(10,levelDb/20)*1.2*Math.exp(-i/(sr*0.003));}}
    t0+=d;}
  const na=Math.pow(10,noiseDb/20)*1.7;for(let i=0;i<x.length;i++)x[i]+=(r()-.5)*2*na;return {x,truth};}
function notes(ev){const out=[],on=new Map();for(const e of ev){if(e.type==='on')on.set(e.note,e.time);else if(e.type==='off'&&on.has(e.note)){out.push([on.get(e.note),e.time,e.note]);on.delete(e.note);}}return out;}
const C=[0,2,4,5,7,9,11];
const cases={
  'long held notes (4 × 1.5 s)':{segs:[[null,.4],[60,1.5],[64,1.5],[67,1.5],[64,1.5],[null,.4]],},
  'held notes with gaps (3 × 1.2 s)':{segs:[[null,.4],[62,1.2],[null,.25],[65,1.2],[null,.25],[69,1.2],[null,.4]]},
  'staccato du-du-du (8 × 0.14 s)':{segs:[[null,.4],...Array.from({length:8},(_,i)=>[[60,62,64,65,67,65,64,62][i],.14,{burst:1,rel:.02}]).flatMap(s=>[s,[null,.11]]),[null,.3]]},
  'repeated same note du-du-du':{segs:[[null,.4],...Array.from({length:6},()=>[[64,.16,{burst:1,rel:.02}],[null,.1]]).flat(),[null,.3]]},
  'quiet held hum over room noise':{segs:[[null,.6],[57,2],[60,2],[null,.4]],opt:{levelDb:-46,noiseDb:-56}},
  'fast melody (8ths, legato)':{segs:[[null,.4],...[60,62,64,62,60,64,67,64].map(m=>[m,.3]),[null,.4]]},
};
let fails=0;const P=JSON.parse(process.argv[2]||'{}');
for(const [name,c] of Object.entries(cases)){const {x,truth}=hum(c.segs,c.opt);const p=load(sr);p.onMsg({type:'params',p:{mode:'pitch',scale:C,gate:-52,...P}});
  const got=notes(run(p,x));
  // match each true note to detected notes overlapping it
  let split=0,missed=0,merged=0,durErr=[];const used=new Set();
  for(const [a,b,m] of truth){const ov=got.filter(([s,e])=>Math.min(e,b)-Math.max(s,a)>0.06);if(!ov.length){missed++;continue}if(ov.length>1)split+=ov.length-1;
    const g=ov[0];if(used.has(g))merged++;used.add(g);durErr.push(Math.abs((g[1]-g[0])-(b-a)));}
  const extra=got.filter(g=>!truth.some(([a,b])=>g[0]<b&&g[1]>a)).length;const de=durErr.length?(durErr.reduce((p,q)=>p+q,0)/durErr.length*1000):0;
  const ok=split===0&&missed===0&&merged===0&&extra===0&&de<120&&got.length<=truth.length+1;if(!ok)fails++;
  console.log(`${ok?'  ':'✗ '}${name.padEnd(36)} truth ${truth.length} got ${got.length} | split ${split} merged ${merged} missed ${missed} extra ${extra} | avg length error ${de.toFixed(0)} ms`);}
console.log(fails?`FAILURES: ${fails}`:'ALL PASS');process.exit(fails?1:0);
