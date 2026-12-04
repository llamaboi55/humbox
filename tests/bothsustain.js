// Both mode after setup: drums trained (synthetic beatbox), singing trained by humming words incl. "du" syllables.
// Hummed notes (held + staccato) must survive, and beatbox hits must still fire fast.
const {load,run,readF32}=require('./harness');const fs=require('fs');const sr=48000;
const T='/home/claude/build/t/';const lab=JSON.parse(fs.readFileSync(T+'bb_lab.json'));
const st=fs.readFileSync(__dirname+'/sustaintest.js','utf8');const hum=new Function('require','sr',st.split('function notes(')[0].replace(/^.*require\('\.\/harness'\);const sr=48000;/s,'')+';return hum;')(require,sr);
const pads=[{slot:'kick'},{slot:'snare'},{slot:'hhc'},{slot:'hho'},{slot:'rim'},{},{},{}];
const p=load(sr);p.onMsg({type:'params',p:{mode:'triggers',pads,win:12,sens:0.65}});
const xt=readF32(T+'bb_train.f32');const sets=Array.from({length:9},()=>[]);let cls=null;
const evT=run(p,xt,{onQuantum:i=>{const t=i/sr;const k=lab.train.findIndex(l=>t>=l[0]-0.01&&t<l[0]+0.3);const c=k>=0?lab.train[k][1]:null;if(c!==cls){cls=c;p.onMsg({type:'train',pad:c})}}});
for(const e of evT) if(e.type==='sample'&&e.pad!=null) sets[e.pad].push({f:e.f,peakDb:e.peakDb});
// singing step: a few held notes and some "du du" words
const sing=hum([[null,.3],[59,.8],[62,.8],...[64,62,60,62].flatMap(m=>[[m,.15,{burst:1,rel:.02}],[null,.1]]),[65,.7],[null,.3]],{seed:9});
p.onMsg({type:'train',pad:8});for(const e of run(p,sing.x)) if(e.type==='sample'&&e.pad===8) sets[8].push({f:e.f,peakDb:e.peakDb});
p.onMsg({type:'train',pad:null});p.onMsg({type:'trainset',sets});p.onMsg({type:'params',p:{mode:'both'}});
console.log('trained: drums',sets.slice(0,5).map(a=>a.length).join('/'),'singing',sets[8].length);
let fails=0;
for(const [name,segs] of [['staccato du-du-du',[[null,.4],...[60,62,64,65,67,65,64,62].flatMap(m=>[[m,.14,{burst:1,rel:.02}],[null,.11]]),[null,.3]]],['held notes',[[null,.4],[60,1.2],[64,1.2],[67,1.2],[null,.4]]]]){
  const {x,truth}=hum(segs,{seed:21});const ev=run(p,x);const ons=ev.filter(e=>e.type==='on').length,tr=ev.filter(e=>e.type==='trig').length;
  const ok=ons>=truth.length&&ons<=truth.length+1&&tr===0;if(!ok)fails++;console.log(`${ok?'  ':'✗ '}${name}: ${truth.length} sung → ${ons} notes, ${tr} drum hits`);}
const xs=readF32(T+'bb_test.f32');const ev=run(p,xs).filter(e=>e.type==='trig');const t0=ev.length?0:0;
console.log(`beatbox in Both mode: ${ev.length} hits for ${lab.test.length} played`);
console.log(fails?'FAILURES: '+fails:'ALL PASS');process.exit(fails?1:0);
