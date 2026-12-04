const {load,run,readF32}=require('./harness');const fs=require('fs');const lab=JSON.parse(fs.readFileSync('bb_lab.json'));
const pads=[{slot:'kick'},{slot:'snare'},{slot:'hhc'},{slot:'hho'},{slot:'rim'},{},{},{}];
function trained(withVoice){
  const p=load(48000);p.onMsg({type:'params',p:{mode:'triggers',gate:-55,pads,win:12}});
  const xt=readF32('bb_train.f32');const sets=Array.from({length:9},()=>[]);let cls=null;
  const evT=run(p,xt,{onQuantum:i=>{const t=i/48000;const k=lab.train.findIndex(l=>t>=l[0]-0.01&&t<l[0]+0.3);const c=k>=0?lab.train[k][1]:null;if(c!==cls){cls=c;p.onMsg({type:'train',pad:c})}}});
  for(const e of evT) if(e.type==='sample'&&e.pad!=null) sets[e.pad].push({f:e.f,peakDb:e.peakDb});
  if(withVoice){p.onMsg({type:'train',pad:8});const ev=run(p,readF32('vocadito_14.f32'));for(const e of ev) if(e.type==='sample'&&e.pad===8) sets[8].push({f:e.f,peakDb:e.peakDb});}
  p.onMsg({type:'train',pad:null});p.onMsg({type:'trainset',sets});return [p,sets];
}
for(const wv of [false,true]){const [p,sets]=trained(wv);p.onMsg({type:'params',p:{mode:'both'}});
  const ev=run(p,readF32('vocadito_10.f32'));const tr=ev.filter(e=>e.type==='trig'),on=ev.filter(e=>e.type==='on');
  console.log(`trained drums${wv?' + singing class ('+sets[8].length+' samples)':''}: drum false-triggers on 9s of singing = ${tr.length}, pitch notes = ${on.length}`);}
{const p=load(48000);p.onMsg({type:'params',p:{mode:'both',gate:-55,pads}});const ev=run(p,readF32('vocadito_10.f32'));
 console.log(`untrained: drum false-triggers on singing = ${ev.filter(e=>e.type==='trig').length}, pitch notes = ${ev.filter(e=>e.type==='on').length}`);}
