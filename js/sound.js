/* Humbox sound engine: sampled instruments, synths, effects. MIT license. */
'use strict';
window.HBSound = (() => {
  let ac = null, bus = null, manifest = null;
  const base = 'samples/';
  const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

  /* -------- instrument catalogue -------- */
  // group, label, type, mono (legato glide when not in chord mode), glide seconds, fx sends, release
  const INST = [
    ['piano', 'Grand Piano', 'Keys', 's', 0, 0, .22, 0, 1.0],
    ['epiano', 'Electric Piano', 'Keys', 's', 0, 0, .2, .12, .8],
    ['organ', 'Organ', 'Keys', 's', 0, 0, .25, 0, .12],
    ['strings', 'Strings', 'Orchestra', 's', 0, 0, .35, 0, .45],
    ['cello', 'Cello', 'Orchestra', 's', 1, .05, .3, 0, .3],
    ['choir', 'Choir', 'Orchestra', 's', 0, 0, .4, 0, .5],
    ['flute', 'Flute', 'Winds', 's', 1, .04, .3, .1, .2],
    ['sax', 'Alto Sax', 'Winds', 's', 1, .04, .22, .08, .2],
    ['trumpet', 'Trumpet', 'Winds', 's', 1, .035, .25, .08, .18],
    ['ocarina', 'Ocarina', 'Winds', 's', 1, .04, .3, .1, .2],
    ['marimba', 'Marimba', 'Mallets & plucked', 's', 0, 0, .2, 0, .6],
    ['vibes', 'Vibraphone', 'Mallets & plucked', 's', 0, 0, .3, .1, 1.0],
    ['kalimba', 'Kalimba', 'Mallets & plucked', 's', 0, 0, .25, .12, .8],
    ['guitar', 'Nylon Guitar', 'Mallets & plucked', 's', 0, 0, .2, 0, .8],
    ['fbass', 'Finger Bass', 'Bass', 's', 1, .03, .05, 0, .15],
    ['ubass', 'Upright Bass', 'Bass', 's', 1, .03, .08, 0, .2],
    ['sbass', 'Synth Bass', 'Bass', 's', 1, .03, .05, 0, .12],
    ['sub', 'Sub Bass', 'Bass', 'y', 1, .05, 0, 0, .08],
    ['b808', '808 Bass', 'Bass', 'y', 1, .07, .05, 0, .4],
    ['reese', 'Reese Bass', 'Bass', 'y', 1, .06, .05, 0, .15],
    ['acid', 'Acid Bass', 'Bass', 'y', 1, .06, .08, .15, .1],
    ['lead', 'Smooth Lead', 'Synth', 'y', 1, .06, .25, .3, .2],
    ['supersaw', 'Supersaw', 'Synth', 'y', 0, 0, .3, .2, .3],
    ['square', 'Square Lead', 'Synth', 'y', 1, .04, .2, .25, .12],
    ['chip', 'Chiptune', 'Synth', 'y', 1, 0, .1, .2, .06],
    ['pad', 'Warm Pad', 'Synth', 'y', 0, 0, .45, .1, 1.4],
    ['pluck', 'Pluck', 'Synth', 'y', 0, 0, .25, .3, .3],
    ['bell', 'FM Bell', 'Synth', 'y', 0, 0, .35, .15, 1.2],
    ['brass', 'Synth Brass', 'Synth', 'y', 0, 0, .25, .1, .2],
  ].map(([key, label, group, t, mono, glide, rev, del, rel]) => ({ key, label, group, type: t === 's' ? 'sample' : 'synth', mono: !!mono, glide, rev, del, rel }));
  const byKey = Object.fromEntries(INST.map(i => [i.key, i]));

  /* -------- synth presets -------- */
  const SY = {
    sub: { osc: [['sine', 0, 1, 0], ['triangle', 1200, .12, 0]], fc: 1200, q: .7, a: .004, d: .1, s: 1, r: .08, g: .55, drive: 1.6 },
    b808: { osc: [['sine', 0, 1, 0]], fc: 3000, q: .7, pe: 12, pt: .045, a: .002, d: 1.4, s: .35, r: .35, g: .55, drive: 3.2 },
    reese: { osc: [['sawtooth', -16, .5, -.4], ['sawtooth', 16, .5, .4], ['sine', -1200, .6, 0]], fc: 650, q: 4, lfo: [.25, 300], a: .01, d: .3, s: .9, r: .15, g: .32 },
    acid: { osc: [['sawtooth', 0, 1, 0]], fc: 420, q: 13, fenv: 6, fdec: .22, a: .003, d: .25, s: .7, r: .08, g: .3, drive: 1.4 },
    lead: { osc: [['sawtooth', -6, .45, -.25], ['sawtooth', 6, .45, .25], ['square', -1200, .25, 0]], fc: 2400, kt: .5, q: 2.2, fenv: 2.2, fdec: .3, a: .008, d: .25, s: .85, r: .2, g: .27, vib: [5.3, 9, .3] },
    supersaw: { osc: [-24, -14, -6, 0, 6, 14, 24].map((d, i) => ['sawtooth', d, .2, (i - 3) / 3.2]), fc: 4200, kt: .3, q: .9, fenv: 1.8, fdec: .4, a: .012, d: .35, s: .8, r: .3, g: .2 },
    square: { osc: [['square', 0, .5, 0], ['square', 1203, .14, .2]], fc: 3000, kt: .4, q: 1.2, a: .005, d: .1, s: .9, r: .12, g: .24, vib: [5.5, 7, .35] },
    chip: { osc: [['pulse', 0, .55, 0]], fc: 14000, q: .7, a: .002, d: .06, s: .85, r: .06, g: .22 },
    pad: { osc: [['sawtooth', -11, .3, -.6], ['sawtooth', 11, .3, .6], ['sawtooth', -3, .25, -.2], ['triangle', 1200, .2, .2]], fc: 1500, kt: .3, q: .8, a: .45, d: 1, s: .85, r: 1.4, g: .26, vib: [4.5, 4, .6] },
    pluck: { osc: [['sawtooth', 0, .55, -.15], ['square', 5, .22, .15]], fc: 500, kt: .7, q: 3.5, fenv: 12, fdec: .16, a: .002, d: .35, s: 0, r: .3, g: .35 },
    bell: { osc: [['sine', 0, 1, 0]], fm: [3.5, 4, 1.5], fc: 12000, q: .7, a: .002, d: 2.4, s: 0, r: 1.2, g: .3 },
    brass: { osc: [['sawtooth', 0, .5, -.2], ['sawtooth', 5, .45, .2]], fc: 800, kt: .5, q: 1.2, fenv: 3.5, fdec: .35, a: .04, d: .3, s: .85, r: .2, g: .27 },
  };
  let pulseWave = null, noiseBuf = null;
  const shaperCache = {};
  function shaper(amt) { if (shaperCache[amt]) return shaperCache[amt]; const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(x * amt) / Math.tanh(amt); } return shaperCache[amt] = c; }

  /* -------- effects -------- */
  let dry, revIn, delIn, delL, delR, master, revOut, modF, modV, post;
  function impulse(sec) {
    const sr = ac.sampleRate, len = Math.floor(sr * sec), b = ac.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) { const t = i / len, k = 0.15 + 0.8 * t; lp += ((Math.random() * 2 - 1) - lp) * (1 - k); d[i] = lp * Math.pow(1 - t, 2.8) * (i < sr * 0.012 ? i / (sr * 0.012) : 1); }
      for (let e = 0; e < 7; e++) { const at = Math.floor(sr * (0.008 + Math.random() * 0.05)); if (at < len) d[at] += (Math.random() - .5) * 0.8; }
    }
    return b;
  }
  function init(ctx, destination) {
    ac = ctx;
    master = ac.createGain(); master.connect(destination);
    bus = ac.createGain(); modF = ac.createBiquadFilter(); modF.type = 'lowpass'; modF.frequency.value = 20000; modF.Q.value = 0.7; modV = ac.createGain(); post = ac.createGain();
    bus.connect(modF).connect(modV).connect(post); dry = ac.createGain(); post.connect(dry).connect(master);
    revIn = ac.createGain(); const conv = ac.createConvolver(); conv.buffer = impulse(2.8); revOut = ac.createGain(); revOut.gain.value = 0.9;
    post.connect(revIn).connect(conv).connect(revOut).connect(master);
    delIn = ac.createGain(); delL = ac.createDelay(2); delR = ac.createDelay(2); const fbL = ac.createGain(), fbR = ac.createGain(), dlp = ac.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 3500;
    fbL.gain.value = fbR.gain.value = 0.38; const mrg = ac.createChannelMerger(2);
    post.connect(delIn).connect(dlp).connect(delL); delL.connect(fbL).connect(delR); delR.connect(fbR).connect(delL);
    delL.connect(mrg, 0, 0); delR.connect(mrg, 0, 1); mrg.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const N = 64, re = new Float32Array(N), im = new Float32Array(N); for (let k = 1; k < N; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25); pulseWave = ac.createPeriodicWave(re, im);
    return { bus, master, revIn, delIn };
  }
  function setFx(rev, del, bpm) { if (!ac) return; const t = ac.currentTime; revIn.gain.setTargetAtTime(rev, t, .05); delIn.gain.setTargetAtTime(del, t, .05); const d = 60 / bpm * 0.75; delL.delayTime.setTargetAtTime(d, t, .05); delR.delayTime.setTargetAtTime(d, t, .05); }
  function setMod(target, v) { if (!ac) return; const t = ac.currentTime;
    if (target === 'filter') modF.frequency.setTargetAtTime(220 * Math.pow(2, v * 6.3), t, .02);
    else if (target === 'volume') modV.gain.setTargetAtTime(0.12 + 0.88 * v, t, .02);
    else if (target === 'reverb') revOut.gain.setTargetAtTime(0.2 + 1.6 * v, t, .05);
    else if (target === 'reset') { modF.frequency.setTargetAtTime(20000, t, .02); modV.gain.setTargetAtTime(1, t, .02); revOut.gain.setTargetAtTime(0.9, t, .05); } }
  function setVolume(v) { if (bus) bus.gain.setTargetAtTime(v, ac.currentTime, .03); }

  /* -------- sample loading -------- */
  async function getManifest() { if (!manifest) manifest = await (await fetch(base + 'manifest.json')).json(); return manifest; }
  const loaded = {}, loading = {};
  async function fetchDecode(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const ab = await r.arrayBuffer(); return await ac.decodeAudioData(ab); }
  function makeLoop(buf) { // find the sustained part, then bake an equal-power crossfade so it loops seamlessly
    const sr = buf.sampleRate, blk = Math.floor(sr * 0.04), ch = []; for (let c = 0; c < buf.numberOfChannels; c++) ch.push(buf.getChannelData(c));
    const d = ch[0], rms = []; for (let i = 0; i + blk <= d.length; i += blk) { let s = 0; for (let j = 0; j < blk; j++) s += d[i + j] * d[i + j]; rms.push(Math.sqrt(s / blk)); }
    const mx = Math.max(...rms); let last = rms.length - 1; while (last > 0 && rms[last] < mx * 0.45) last--;
    const le = Math.max(sr * 0.6, last * blk), ls = Math.max(sr * 0.25, le * 0.4), xf = Math.min(Math.floor(sr * 0.12), Math.floor((le - ls) / 2));
    for (const a of ch) for (let i = 0; i < xf; i++) { const g = i / xf, A = Math.cos(g * Math.PI / 2), B = Math.sin(g * Math.PI / 2), di = Math.floor(le - xf + i), si = Math.floor(ls - xf + i); a[di] = a[di] * A + a[si] * B; }
    return [ls / sr, le / sr];
  }
  async function loadInstrument(key, onProgress) {
    const info = byKey[key]; if (!info || info.type !== 'sample') return null;
    if (loaded[key]) return loaded[key]; if (loading[key]) return loading[key];
    return loading[key] = (async () => {
      const m = (await getManifest()).instruments[key]; let done = 0;
      const samples = await Promise.all(m.notes.map(async n => { const buf = await fetchDecode(`${base}${key}/${n}.${m.ext}`); done++; onProgress && onProgress(done / m.notes.length); return { note: n, buf, loop: m.sustain ? makeLoop(buf) : null }; }));
      return loaded[key] = { key, samples: samples.sort((a, b) => a.note - b.note), sustain: m.sustain };
    })();
  }
  async function loadKit(name) { // returns {slot: Float32Array} decoded at context rate
    const m = (await getManifest()).kits[name], out = {}, fallback = name === 'TR-808' ? null : (await getManifest()).kits['TR-808'];
    const slots = ['kick', 'snare', 'hhc', 'hho', 'clap', 'tomlo', 'tomhi', 'rim', 'cow', 'crash', 'shaker', 'boom'];
    await Promise.all(slots.map(async s => { const k = m.slots.includes(s) ? name : fallback && fallback.slots.includes(s) ? 'TR-808' : null; if (!k) return;
      try { const b = await fetchDecode(`${base}kits/${k}/${s}.m4a`); const d = new Float32Array(b.length); for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] += x[i] / b.numberOfChannels; } out[s] = d; } catch (e) { console.warn(e); } }));
    return out;
  }

  /* -------- voices -------- */
  function sampleVoice(inst, info, note, vel, when, cents) {
    let best = inst.samples[0]; for (const s of inst.samples) if (Math.abs(s.note - note) < Math.abs(best.note - note)) best = s;
    const src = ac.createBufferSource(); src.buffer = best.buf; src.playbackRate.value = Math.pow(2, (note - best.note) / 12); src.detune.value = cents;
    if (best.loop) { src.loop = true; src.loopStart = best.loop[0]; src.loopEnd = best.loop[1]; }
    const amp = ac.createGain(), tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 1800 + 16000 * Math.pow(vel / 127, 1.5); tone.Q.value = 0.5;
    const g = 0.75 * Math.pow(vel / 127, 1.1); amp.gain.setValueAtTime(0, when); amp.gain.linearRampToValueAtTime(g, when + (best.loop ? 0.025 : 0.003));
    src.connect(tone).connect(amp).connect(bus); src.start(when);
    return { srcs: [src], rate: [src], base: best.note, amp, rel: info.rel,
      glide(n, t) { const r = Math.pow(2, (n - best.note) / 12); src.playbackRate.setTargetAtTime(r, ac.currentTime, Math.max(0.005, t / 3)); },
      bend(c) { src.detune.setTargetAtTime(c, ac.currentTime, 0.008); } };
  }
  function synthVoice(info, note, vel, when, cents) {
    const p = SY[info.key], f = mtof(note), amp = ac.createGain(), pre = ac.createGain(), fl = ac.createBiquadFilter(), srcs = [], oscs = [];
    fl.type = 'lowpass'; const fc = Math.min(18000, p.fc * (p.kt ? Math.pow(f / 261.6, p.kt) : 1) * (0.6 + 0.6 * vel / 127)); fl.frequency.value = fc; fl.Q.value = p.q;
    if (p.fenv) { fl.frequency.setValueAtTime(Math.min(18000, fc * p.fenv), when); fl.frequency.exponentialRampToValueAtTime(fc, when + p.fdec); }
    let lfo = null; if (p.lfo) { lfo = ac.createOscillator(); lfo.frequency.value = p.lfo[0]; const lg = ac.createGain(); lg.gain.value = p.lfo[1]; lfo.connect(lg).connect(fl.frequency); lfo.start(when); srcs.push(lfo); }
    let vib = null; if (p.vib) { vib = ac.createOscillator(); vib.frequency.value = p.vib[0]; const vg = ac.createGain(); vg.gain.setValueAtTime(0, when); vg.gain.linearRampToValueAtTime(p.vib[1], when + p.vib[2] + .2); vib.connect(vg); vib.start(when); srcs.push(vib); vib._g = vg; }
    for (const [type, det, gain, pan] of p.osc) {
      const o = ac.createOscillator(); if (type === 'pulse') o.setPeriodicWave(pulseWave); else o.type = type;
      o.frequency.value = f; o._d = det; o.detune.value = det + cents;
      if (p.pe) { o.frequency.setValueAtTime(f * Math.pow(2, p.pe / 12), when); o.frequency.exponentialRampToValueAtTime(f, when + p.pt); }
      if (vib) vib._g.connect(o.detune);
      const g = ac.createGain(); g.gain.value = gain; o.connect(g);
      if (pan && ac.createStereoPanner) { const pn = ac.createStereoPanner(); pn.pan.value = pan; g.connect(pn).connect(pre); } else g.connect(pre);
      o.start(when); srcs.push(o); oscs.push(o);
    }
    if (p.fm) { const m = ac.createOscillator(); m.frequency.value = f * p.fm[0]; m._d = 0; m._r = p.fm[0]; const mg = ac.createGain(); mg.gain.setValueAtTime(f * p.fm[1], when); mg.gain.exponentialRampToValueAtTime(Math.max(.5, f * p.fm[1] * .04), when + p.fm[2]); m.connect(mg); for (const o of oscs) mg.connect(o.frequency); m.start(when); srcs.push(m); oscs.push(m); }
    if (p.drive) { const ws = ac.createWaveShaper(); ws.curve = shaper(p.drive); pre.connect(ws).connect(fl); } else pre.connect(fl);
    const peak = p.g * Math.pow(vel / 127, 0.9) * 1.25;
    amp.gain.setValueAtTime(0, when); amp.gain.linearRampToValueAtTime(peak, when + p.a); amp.gain.setTargetAtTime(Math.max(1e-4, peak * p.s), when + p.a, p.d / 3);
    fl.connect(amp).connect(bus);
    return { srcs, amp, rel: p.r,
      glide(n, t) { const nf = mtof(n), now = ac.currentTime; for (const o of oscs) o.frequency.setTargetAtTime(nf * (o._r || 1), now, Math.max(.004, t / 3)); fl.frequency.setTargetAtTime(Math.min(18000, p.fc * (p.kt ? Math.pow(nf / 261.6, p.kt) : 1)), now, .05); },
      bend(c) { const now = ac.currentTime; for (const o of oscs) o.detune.setTargetAtTime(c + (o._d || 0), now, .008); } };
  }
  function release(v, when) {
    const t = Math.max(when || 0, ac.currentTime), g = v.amp.gain;
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); }
    g.setTargetAtTime(0, t, v.rel / 4); const end = t + v.rel * 1.6 + .05; for (const s of v.srcs) try { s.stop(end); } catch (e) { }
    setTimeout(() => { try { v.amp.disconnect(); } catch (e) { } }, (end - ac.currentTime) * 1000 + 200);
  }

  /* -------- player: polyphony, mono legato glide, bend -------- */
  function createPlayer() { const pl = {
    inst: null, info: byKey.piano, voices: new Map(), cents: 0, poly: false, legatoPending: null,
    async set(key, onProgress) { this.allOff(); this.info = byKey[key] || byKey.piano; this.inst = this.info.type === 'sample' ? await loadInstrument(key, onProgress) : null; return this.info; },
    ready() { return this.info.type === 'synth' || !!this.inst; },
    mono() { return this.info.mono && !this.poly; },
    noteOn(n, vel, when = 0, legato = false) {
      if (!ac || !this.ready()) return; when = Math.max(when, ac.currentTime);
      if (this.mono()) {
        const cur = [...this.voices.entries()].pop();
        if (cur && (legato || this.legatoPending != null)) { const [on, v] = cur; this.voices.delete(on); v.glide(n, this.info.glide || .03); this.voices.set(n, v); this.legatoPending = null; return; }
        for (const [k, v] of this.voices) { release(v, when); this.voices.delete(k); }
      }
      if (this.voices.has(n)) { release(this.voices.get(n), when); this.voices.delete(n); }
      const v = this.info.type === 'sample' ? sampleVoice(this.inst, this.info, n, vel, when, this.cents) : synthVoice(this.info, n, vel, when, this.cents);
      this.voices.set(n, v); this.legatoPending = null;
      if (this.voices.size > 24) { const [k, ov] = this.voices.entries().next().value; release(ov, when); this.voices.delete(k); }
    },
    noteOff(n, when = 0, legato = false) {
      const v = this.voices.get(n); if (!v) return;
      if (legato && this.mono()) { this.legatoPending = n; return; }
      release(v, when); this.voices.delete(n);
    },
    bend(semis) { this.cents = semis * 100; for (const v of this.voices.values()) v.bend(this.cents); },
    allOff() { for (const v of this.voices.values()) release(v, 0); this.voices.clear(); this.legatoPending = null; this.cents = 0; },
  }; return pl; }
  const player = createPlayer();

  return { INST, byKey, init, setFx, setMod, setVolume, loadKit, loadInstrument, getManifest, player, createPlayer, get ctx() { return ac; } };
})();
