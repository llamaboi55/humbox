require('../js/band.js'); const B = globalThis.HBBand; let seed = 3; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
let fails = 0;
for (const bpm of [72, 90, 100, 120, 140]) { const beat = 60 / bpm, start = 0.7 + r(); const pat = [0, 1, 2, 3, 3.5, 4, 6, 7, 8, 9, 10, 11, 12, 13.5, 14, 15];
  const times = pat.map(b => start + b * beat + (r() - .5) * 0.06);
  const d = B.detectTempo(times), err = Math.abs(d.bpm - bpm), ok = err <= 2 || Math.abs(d.bpm - bpm * 2) <= 3 || Math.abs(d.bpm - bpm / 2) <= 2;
  if (!ok) fails++; console.log(`${ok ? '  ' : '✗ '}hummed at ${bpm} BPM (±30 ms sloppy) → detected ${d.bpm} BPM, bar 1 at ${d.phase.toFixed(2)}s (first note ${start.toFixed(2)}s), fit ${d.fit.toFixed(2)}`); }
console.log(fails ? 'FAILURES: ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
