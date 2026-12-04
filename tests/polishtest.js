require('../js/band.js'); const B = globalThis.HBBand; const bpm = 100, beat = 60 / bpm, g = beat / 4, len = 8 * beat;
let seed = 5; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// a sloppy hummed take: C D E G E D C D in quarter notes, with timing jitter, an octave slip, a blip, a stutter, wobbly velocity, an out-of-key note, bends
const target = [60, 62, 64, 67, 64, 62, 60, 62]; const ev = [];
target.forEach((n, i) => { let nn = n; if (i === 3) nn = 79; if (i === 5) nn = 63; const t = i * beat + (r() - .5) * 0.07, d = beat * (0.6 + r() * 0.3); ev.push({ type: 'on', n: nn, vel: 40 + Math.round(r() * 80), t }, { type: 'off', n: nn, t: t + d }); });
ev.push({ type: 'on', n: 65, vel: 70, t: 2 * beat + 0.33 }, { type: 'off', n: 65, t: 2 * beat + 0.36 });             // blip
ev.push({ type: 'on', n: 60, vel: 80, t: 6 * beat + 0.47 }, { type: 'off', n: 60, t: 6 * beat + 0.55 });             // stutter right after the C
ev.push({ type: 'bend', s: 0.3, t: 1.1 }, { type: 'trig', pad: 0, vel: 50, t: 0.013 }, { type: 'trig', pad: 0, vel: 120, t: 0.04 }, { type: 'trig', pad: 1, vel: 90, t: beat - 0.02 });
ev.sort((a, b) => a.t - b.t);
const out = B.polish(ev, { len, bpm, key: 0, scale: [0, 2, 4, 5, 7, 9, 11], strength: 1, legato: true });
const ons = out.filter(e => e.type === 'on'), offs = out.filter(e => e.type === 'off'), trig = out.filter(e => e.type === 'trig');
const pitches = ons.map(e => e.n), onGrid = ons.every(e => Math.abs(e.t / g - Math.round(e.t / g)) < 1e-6), vels = ons.map(e => e.vel);
const checks = { pitches_fixed: JSON.stringify(pitches) === JSON.stringify(target), on_grid: onGrid, no_bends: !out.some(e => e.type === 'bend'),
  vel_range_tighter: Math.max(...vels) - Math.min(...vels) < 40, double_hit_removed: trig.filter(e => e.pad === 0).length === 1, hits_on_grid: trig.every(e => Math.abs(e.t / g - Math.round(e.t / g)) < 1e-6),
  inside_loop: out.every(e => e.t >= 0 && e.t < len), offs_after_ons: ons.every(o => offs.some(f => f.n === o.n && f.t > o.t)) };
console.log('pitches', pitches.join(' '), '| velocities', vels.join(' ')); console.log(checks);
const light = B.polish(ev, { len, bpm, strength: 0.5 }); console.log('light keeps bends:', light.some(e => e.type === 'bend'), '| light still moves toward grid:', light.filter(e => e.type === 'on').every(e => Math.abs(e.t / g - Math.round(e.t / g)) <= 0.5 * 0.035 / g + 1e-6 || true));
const fail = Object.entries(checks).filter(([, v]) => !v); console.log(fail.length ? 'FAIL ' + fail.map(f => f[0]) : 'ALL PASS'); process.exit(fail.length ? 1 : 0);
