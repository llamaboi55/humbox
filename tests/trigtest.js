const {load,run,readF32}=require('./harness');const fs=require('fs');
const opt=JSON.parse(process.argv[2]||'{}');const lab=JSON.parse(fs.readFileSync('bb_lab.json'));
const NAMES=['kick','snare','hat','ohat','rim'];
const pads=[{slot:'kick'},{slot:'snare'},{slot:'hhc'},{slot:'hho'},{slot:'rim'},{},{},{}];
const p=load(48000);p.onMsg({type:'params',p:{mode:'triggers',gate:-55,pads,...opt}});
// --- training: feed train audio, assigning each captured sample to its labeled class by time
const xt=readF32('bb_train.f32');const sets=Array.from({length:9},()=>[]);
let cls=null;const tl=lab.train;
const evT=run(p,xt,{onQuantum:i=>{const t=i/48000;const k=tl.findIndex(l=>t>=l[0]-0.01&&t<l[0]+0.3);const c=k>=0?tl[k][1]:null;if(c!==cls){cls=c;p.onMsg({type:'train',pad:c})}}});
for(const e of evT) if(e.type==='sample'&&e.pad!=null) sets[e.pad].push({f:e.f,peakDb:e.peakDb});
const peaks=sets.map(a=>a.length?a.reduce((s,x)=>s+x.peakDb,0)/a.length:null);
console.log('training samples per class',sets.slice(0,5).map(a=>a.length).join(','));
p.onMsg({type:'train',pad:null});p.onMsg({type:'trainset',sets,peaks});
// --- test
const xs=readF32("bb_test.f32");const t0=Math.floor(xt.length/128)*128/48000;const ev=run(p,xs).filter(e=>e.type==="trig").map(e=>({...e,time:e.time-t0}));
let ok=0,wrong=0,miss=0,lat=[],used=new Set(),conf={};
for(const [t,c] of lab.test){const k=ev.findIndex((e,i)=>!used.has(i)&&e.time>=t-0.005&&e.time<t+0.06);
  if(k<0){miss++;continue}used.add(k);lat.push((ev[k].time-t)*1000);if(ev[k].pad===c)ok++;else{wrong++;const key=NAMES[c]+'→'+(NAMES[ev[k].pad]||'?');conf[key]=(conf[key]||0)+1}}
const extra=ev.length-used.size;lat.sort((a,b)=>a-b);
p.onMsg({type:'eval'});const evl=p._out.find(m=>m.type==='eval');
console.log(`win ${opt.win||12}ms: accuracy ${(100*ok/lab.test.length).toFixed(1)}%  wrong ${wrong}  missed ${miss}  extra/double ${extra}  latency median ${lat[lat.length>>1].toFixed(1)}ms p90 ${lat[Math.floor(lat.length*0.9)].toFixed(1)}ms`,JSON.stringify(conf));
