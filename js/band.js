/* Humbox band: turns a hummed melody loop into chords, a bassline and drums.
 * Chords are chosen by dynamic programming over diatonic chords (melody fit + common-progression priors),
 * in the spirit of Microsoft Research's MySong (Simon, Morris & Basu, CHI 2008). MIT license. */
'use strict';
(function (root) {
  const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const STYLES = {
    pop: { label: 'Pop', desc: 'Piano, bass, steady beat', bpm: 100, chordInst: 'piano', bassInst: 'fbass', chord: 'halves', bass: 'pop', drums: 'pop' },
    hiphop: { label: 'Hip-hop', desc: 'E-piano, 808, boom-bap', bpm: 88, chordInst: 'epiano', bassInst: 'b808', chord: 'stab', bass: 'b808', drums: 'hiphop' },
    lofi: { label: 'Lo-fi', desc: 'Jazzy 7ths, lazy swing', bpm: 78, chordInst: 'epiano', bassInst: 'ubass', chord: 'lofi', bass: 'walk', drums: 'lofi', swing: 0.14, sevenths: true },
    edm: { label: 'EDM', desc: 'Supersaw, four on the floor', bpm: 124, chordInst: 'supersaw', bassInst: 'sub', chord: 'pulse', bass: 'offbeat', drums: 'house' },
    rock: { label: 'Rock', desc: 'Strummed guitar, driving beat', bpm: 112, chordInst: 'guitar', bassInst: 'fbass', chord: 'strum', bass: 'eighths', drums: 'rock' },
    ballad: { label: 'Ballad', desc: 'Strings, soft and slow', bpm: 70, chordInst: 'strings', bassInst: 'ubass', chord: 'pad', bass: 'whole', drums: 'ballad' },
  };
  // 16 steps per bar. X = loud, x = normal, o = soft
  const BEATS = {
    pop: { kick: 'X.......X.x.....', snare: '....X.......X...', hhc: 'x.x.x.x.x.x.x.x.' },
    hiphop: { kick: 'X......x..X.....', snare: '....X.......X...', hhc: 'x.x.x.x.x.x.x.xo' },
    lofi: { kick: 'X.....x...X.....', snare: '....X.......X..o', hhc: 'x.o.x.o.x.o.x.o.' },
    house: { kick: 'X...X...X...X...', clap: '....X.......X...', hho: '..x...x...x...x.', shaker: 'o.o.o.o.o.o.o.o.' },
    rock: { kick: 'X.....x.X.x.....', snare: '....X.......X...', hhc: 'x.x.x.x.x.x.x.x.' },
    ballad: { kick: 'X.........x.....', snare: '........X.......', hhc: 'o...o...o...o...' },
  };
  const VEL = { X: 118, x: 92, o: 62 };
  const MINORISH = ['Minor', 'Harmonic minor', 'Melodic minor', 'Dorian', 'Phrygian', 'Locrian', 'Minor pentatonic', 'Blues', 'Phrygian dominant', 'Hungarian minor', 'Japanese'];
  const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];

  function candidates(key, minor) {
    const sc = minor ? MIN : MAJ, out = [];
    for (let d = 0; d < 7; d++) {
      const r = sc[d], t = sc[(d + 2) % 7], f = sc[(d + 4) % 7], s7 = sc[(d + 6) % 7];
      const third = (t - r + 12) % 12, fifth = (f - r + 12) % 12;
      if (fifth !== 7) continue;                              // skip diminished chords: they sound odd to most ears
      out.push({ deg: d, root: (key + r) % 12, pcs: [r, t, f].map(x => (key + x) % 12), seventh: (key + s7) % 12, minor: third === 3 });
    }
    if (minor) out.push({ deg: 4, root: (key + 7) % 12, pcs: [7, 11, 2].map(x => (key + x) % 12), seventh: (key + 5) % 12, minor: false, dominant: true }); // V (harmonic minor)
    for (const c of out) c.name = NN[c.root] + (c.minor ? 'm' : '');
    return out;
  }
  const PRIOR_MAJ = { 0: .35, 3: .22, 4: .22, 5: .18, 1: .08, 2: .02 }, PRIOR_MIN = { 0: .35, 3: .18, 4: .16, 5: .2, 2: .12, 6: .15 };

  /** melody: [{n, t, d}] seconds; returns one chord per segment */
  function harmonize(melody, { key, minor, segLen, segs, beat }) {
    const C = candidates(key, minor), prior = minor ? PRIOR_MIN : PRIOR_MAJ;
    const W = Array.from({ length: segs }, () => new Float64Array(12));
    for (const m of melody) for (let s = 0; s < segs; s++) {
      const a = s * segLen, b = a + segLen, ov = Math.min(b, m.t + m.d) - Math.max(a, m.t); if (ov <= 0) continue;
      const strong = Math.abs(m.t / beat - Math.round(m.t / beat)) < 0.2 && m.t >= a - 0.05 ? 1.6 : 1;
      W[s][((m.n % 12) + 12) % 12] += ov * strong;
    }
    const fit = (s, c) => { let tot = 0, sc = 0; for (let pc = 0; pc < 12; pc++) { const w = W[s][pc]; if (!w) continue; tot += w; sc += c.pcs.includes(pc) ? w * (pc === c.root ? 1.15 : 1) : -0.35 * w; } return (tot ? sc / tot : 0) + (prior[c.deg] || 0) * (tot ? 0.6 : 1.4); };
    const trans = (a, b) => { let v = 0; if (a === b) v -= 0.18; const da = C[a].deg, db = C[b].deg; if (da === 4 && db === 0) v += .2; if (da === 3 && db === 4) v += .1; if (da === 1 && db === 4) v += .12; if (da === 5 && db === 3) v += .1; if (da === 0 && db === 5) v += .06; return v; };
    // Viterbi
    let score = C.map((c, i) => fit(0, c) + (c.deg === 0 ? .3 : 0)), back = [];
    for (let s = 1; s < segs; s++) {
      const ns = [], bk = [];
      for (let j = 0; j < C.length; j++) { let best = -1e9, bi = 0; for (let i = 0; i < C.length; i++) { const v = score[i] + trans(i, j); if (v > best) { best = v; bi = i; } } ns.push(best + fit(s, C[j]) + (s === segs - 1 && (C[j].deg === 4 || C[j].deg === 3) ? .08 : 0)); bk.push(bi); }
      score = ns; back.push(bk);
    }
    let j = score.indexOf(Math.max(...score)); const path = [j];
    for (let s = segs - 2; s >= 0; s--) { j = back[s][j]; path.unshift(j); }
    return path.map(i => C[i]);
  }
  function detectKey(melody) {
    const KMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KMIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
    const h = new Array(12).fill(0); for (const m of melody) h[((m.n % 12) + 12) % 12] += m.d;
    const corr = (a, b) => { const ma = a.reduce((x, y) => x + y) / 12, mb = b.reduce((x, y) => x + y) / 12; let n = 0, da = 0, db = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db || 1); };
    let best = [-2, 0, false]; for (let k = 0; k < 12; k++) { const r = [...h.slice(k), ...h.slice(0, k)], a = corr(r, KMAJ), b = corr(r, KMIN); if (a > best[0]) best = [a, k, false]; if (b > best[0]) best = [b, k, true]; }
    return { key: best[1], minor: best[2] };
  }
  function voice(chord, prev, sevenths) { // closest inversion to the previous chord, kept between E3 and E5
    const pcs = sevenths ? [...chord.pcs, chord.seventh] : chord.pcs; let best = null, bd = 1e9;
    for (let inv = 0; inv < pcs.length; inv++) for (let base = 50; base <= 62; base++) {
      const ns = []; let lo = base; for (let k = 0; k < pcs.length; k++) { const pc = pcs[(inv + k) % pcs.length]; let n = lo; while (((n % 12) + 12) % 12 !== pc) n++; ns.push(n); lo = n + 1; }
      if (ns[0] !== base || ns[ns.length - 1] > 77) continue;
      const center = ns.reduce((a, b) => a + b) / ns.length, ref = prev ? prev.reduce((a, b) => a + b) / prev.length : 62;
      const d = Math.abs(center - ref) + (prev ? ns.reduce((s, n, i) => s + Math.min(...prev.map(p => Math.abs(p - n))), 0) * 0.3 : 0);
      if (d < bd) { bd = d; best = ns; }
    }
    return best;
  }
  const hv = v => Math.max(20, Math.min(127, Math.round(v + (Math.random() - .5) * 14)));

  /** Build band layers. melody: [{n,t,d}], returns { chords:[names], key, minor, layers:[{part,name,inst,events}] } */
  function generate({ melody, key, minor, bpm, bars, style, parts }) {
    const st = STYLES[style] || STYLES.pop, beat = 60 / bpm, barLen = 4 * beat, len = bars * barLen;
    if ((key == null || minor == null) && melody.length) ({ key, minor } = detectKey(melody));
    key = key || 0; minor = !!minor;
    const segsPerBar = bars <= 1 ? 2 : 1, segs = bars * segsPerBar, segLen = barLen / segsPerBar;
    const chords = harmonize(melody, { key, minor, segLen, segs, beat });
    const sw = t => { if (!st.swing) return t; const pos = t / (beat / 2); return Math.abs(pos - Math.round(pos)) < 1e-6 && Math.round(pos) % 2 === 1 ? t + st.swing * beat : t; };
    const layers = [];
    const note = (evs, n, t, d, vel) => { if (t >= len - 1e-4) return; const end = Math.min(len - 0.003, t + d); evs.push({ type: 'on', n, vel: hv(vel), t }, { type: 'off', n, t: end }); };
    if (parts.chords) {
      const evs = []; let prev = null;
      chords.forEach((c, s) => {
        const ns = voice(c, prev, st.sevenths), t0 = s * segLen; prev = ns;
        const hit = (t, d, vel, strum = 0) => ns.forEach((n, i) => note(evs, n, sw(t0 + t) + i * strum, d, vel - i * 3));
        switch (st.chord) {
          case 'halves': for (let b = 0; b < segLen / beat - 0.01; b += 2) hit(b * beat, 1.9 * beat, 82); break;
          case 'stab': hit(0, 1.6 * beat, 86); if (segLen >= 4 * beat - .01) hit(2.5 * beat, 0.45 * beat, 70); break;
          case 'lofi': hit(0, segLen - .05, 72, 0.028); break;
          case 'pulse': for (let e = 1; e < segLen / (beat / 2); e += 2) hit(e * beat / 2, 0.35 * beat, 78); break;
          case 'strum': for (let e = 0; e < segLen / (beat / 2) - .01; e++) hit(e * beat / 2, 0.45 * beat, e % 2 ? 66 : 88, e % 2 ? -0.012 : 0.014); break;
          default: hit(0, segLen - .03, 70);
        }
      });
      evs.forEach(e => { if (e.t < 0) e.t = 0; });
      layers.push({ part: 'chords', inst: st.chordInst, name: 'Chords', events: evs });
    }
    if (parts.bass) {
      const evs = [];
      chords.forEach((c, s) => {
        let r = 36 + ((c.root - 36) % 12 + 12) % 12; if (r > 45) r -= 12; const fifth = r + 7, t0 = s * segLen, nb = Math.round(segLen / beat);
        const nextRoot = chords[(s + 1) % chords.length].root;
        switch (st.bass) {
          case 'pop': for (let b = 0; b < nb; b += 2) note(evs, r, t0 + b * beat, 1.8 * beat, 96); if (nb >= 4) note(evs, fifth, t0 + 3.5 * beat, .45 * beat, 74); break;
          case 'b808': note(evs, r, t0, 1.5 * beat, 110); if (nb >= 4) note(evs, r, t0 + 2.5 * beat, 1.2 * beat, 96); break;
          case 'walk': { const steps = [r, r + (c.minor ? 3 : 4), fifth]; let appr = 36 + ((nextRoot - 36) % 12 + 12) % 12; if (appr > 45) appr -= 12; for (let b = 0; b < nb; b++) note(evs, b === nb - 1 ? appr + (appr > r ? -1 : 1) : steps[b % 3], sw(t0 + b * beat), .9 * beat, b ? 82 : 98); break; }
          case 'offbeat': for (let e = 1; e < nb * 2; e += 2) note(evs, r, t0 + e * beat / 2, .4 * beat, 100); break;
          case 'eighths': for (let e = 0; e < nb * 2; e++) note(evs, r, t0 + e * beat / 2, .42 * beat, e % 2 ? 80 : 98); break;
          default: note(evs, r, t0, segLen - .03, 90);
        }
      });
      layers.push({ part: 'bass', inst: st.bassInst, name: 'Bass', events: evs });
    }
    if (parts.drums) layers.push({ part: 'drums', inst: null, name: 'Beat', events: beatEvents(style, bpm, bars) });
    for (const l of layers) l.events.sort((a, b) => a.t - b.t || (a.type === 'off' ? -1 : 1));
    return { chords: chords.map(c => c.name), key, minor, layers };
  }
  function beatEvents(style, bpm, bars) {
    const st = STYLES[style] || STYLES.pop, pat = BEATS[st.drums], step = 60 / bpm / 4, evs = [];
    for (let b = 0; b < bars; b++) for (const [slot, p] of Object.entries(pat)) for (let i = 0; i < 16; i++) {
      const c = p[i]; if (c === '.') continue; let t = (b * 16 + i) * step; if (st.swing && i % 4 === 2) t += st.swing * step * 2;
      evs.push({ type: 'drum', slot, vel: hv(VEL[c]), t });
    }
    if (style === 'rock' || style === 'edm') evs.push({ type: 'drum', slot: 'crash', vel: 100, t: 0 });
    return evs.sort((a, b) => a.t - b.t);
  }
  root.HBBand = { STYLES, BEATS, MINORISH, harmonize, detectKey, generate, beatEvents, candidates };
})(typeof window !== 'undefined' ? window : globalThis);
