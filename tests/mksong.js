// Fake mic for the song test: room noise, 3 held notes, 8 staccato "du"s, then real singing.
const fs=require('fs');const st=fs.readFileSync('/home/claude/hb2/tests/sustaintest.js','utf8');const sr=48000;
const hum=new Function('require','sr',st.split('function notes(')[0].replace(/^.*require\('\.\/harness'\);const sr=48000;/s,'')+';return hum;')(require,sr);
const a=hum([[null,1.2],[60,1.2],[64,1.2],[67,1.4],[null,.5],...[60,62,64,65,67,65,64,62].flatMap(m=>[[m,.15,{burst:1,rel:.02}],[null,.12]]),[null,.6]],{levelDb:-32,noiseDb:-58,seed:4});
const vb=fs.readFileSync('vocadito_14.f32');const v=new Float32Array(vb.buffer,vb.byteOffset,vb.length/4).subarray(sr*0.5,sr*6.5);
const x=new Float32Array(a.x.length+v.length+sr*2);x.set(a.x);for(let i=0;i<v.length;i++)x[a.x.length+i]=v[i]*0.8;for(let i=a.x.length+v.length;i<x.length;i++)x[i]=(Math.random()-.5)*0.004;
const b=Buffer.alloc(44+x.length*2);b.write('RIFF',0);b.writeUInt32LE(36+x.length*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(x.length*2,40);
for(let i=0;i<x.length;i++)b.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(x[i]*32767))),44+i*2);fs.writeFileSync('songmic.wav',b);console.log('song wav',(x.length/sr).toFixed(1)+'s; hummed part ends at',(a.x.length/sr).toFixed(1)+'s');
