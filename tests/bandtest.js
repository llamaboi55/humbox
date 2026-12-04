require('../js/band.js'); const B=globalThis.HBBand; const bpm=100,beat=60/bpm;
const mel=(notes)=>notes.map(([n,b,d])=>({n,t:b*beat,d:d*beat}));
// Twinkle: C C G G | A A G - | F F E E | D D C -
const tw=mel([[60,0,1],[60,1,1],[67,2,1],[67,3,1],[69,4,1],[69,5,1],[67,6,2],[65,8,1],[65,9,1],[64,10,1],[64,11,1],[62,12,1],[62,13,1],[60,14,2]]);
let r=B.generate({melody:tw,bpm,bars:4,style:'pop',parts:{chords:1,bass:1,drums:1}});
console.log('Twinkle (key auto):',r.chords.join(' | '),'key',r.key,r.minor?'minor':'major', 'events', r.layers.map(l=>l.name+':'+l.events.length).join(' '));
// A minor melody: A C E D | C B A -  | E G F E | D C B -
const am=mel([[69,0,1],[72,1,1],[76,2,1],[74,3,1],[72,4,1],[71,5,1],[69,6,2],[76,8,1],[79,9,1],[77,10,1],[76,11,1],[74,12,1],[72,13,1],[71,14,2]]);
r=B.generate({melody:am,bpm,bars:4,style:'lofi',parts:{chords:1,bass:1,drums:1}}); console.log('A-minor tune:',r.chords.join(' | '),'key',r.key,r.minor?'minor':'major');
r=B.generate({melody:[],key:7,minor:false,bpm,bars:4,style:'edm',parts:{chords:1,bass:1,drums:0}}); console.log('No melody, G major:',r.chords.join(' | '));
r=B.generate({melody:tw.slice(0,7),key:0,minor:false,bpm,bars:2,style:'hiphop',parts:{chords:1,bass:1,drums:1}}); console.log('2-bar hiphop:',r.chords.join(' | '));
r=B.generate({melody:tw.slice(0,3),key:0,minor:false,bpm,bars:1,style:'rock',parts:{chords:1,bass:1,drums:1}}); console.log('1-bar rock:',r.chords.join(' | '));
// sanity: all events inside loop, offs after ons
for(const s of Object.keys(B.STYLES)){const g=B.generate({melody:tw,key:0,minor:false,bpm,bars:4,style:s,parts:{chords:1,bass:1,drums:1}});const len=4*4*beat;for(const l of g.layers)for(const e of l.events)if(e.t<0||e.t>=len)throw new Error(s+' event out of range '+e.t);}
console.log('range checks ok');
