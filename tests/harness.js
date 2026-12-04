// Runs the Humbox AudioWorklet offline in Node.
const fs=require('fs'),path=require('path');
function load(sr){
  let Proc=null;
  const g={sampleRate:sr,registerProcessor:(n,c)=>{Proc=c},AudioWorkletProcessor:class{constructor(){this.port={postMessage:m=>this._out.push(m),onmessage:null};this._out=[]}},console};
  const src=fs.readFileSync(path.join(__dirname,'../js/worklet.js'),'utf8');
  new Function(...Object.keys(g),src)(...Object.values(g));
  const p=new Proc(); return p;
}
function run(p,x,{onQuantum}={}){
  const ev=[];const L=new Float32Array(128),R=new Float32Array(128);
  for(let i=0;i+128<=x.length;i+=128){L.fill(0);R.fill(0);p.process([[x.subarray(i,i+128)]],[[L,R]]);
    for(const m of p._out.splice(0)) if(m.type==='ev') ev.push(...m.ev); else ev.push(m); if(onQuantum)onQuantum(i);}
  return ev;
}
function readF32(f){const b=fs.readFileSync(f);return new Float32Array(b.buffer,b.byteOffset,b.length/4)}
module.exports={load,run,readF32};
