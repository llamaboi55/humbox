/* Humbox audio engine — runs on the real-time audio thread (AudioWorklet).
 * Does all listening (onsets, beatbox classification, pitch, expression) and plays drum samples
 * directly in the audio callback so a detected hit is heard with no extra hop.
 * MIT license. */
'use strict';
const SR = sampleRate;
const Q = 128;                                   // render quantum
const RAW = 16384, RAWM = RAW - 1;               // raw ring buffer (power of two)
const DSF = Math.max(1, Math.round(SR / 16000)); // decimation factor for pitch (~16 kHz)
const DSR = SR / DSF;
const PN = 512;                                  // pitch window at DSR (~32 ms)
const DSL = 4096, DSM = DSL - 1;
const WINS = [8, 12, 17, 23];                    // trigger analysis windows (ms) — Stowell 2010: ~23 ms best accuracy
const NPAD = 8, VOICE = 8;                       // pads 0..7, class 8 = "singing" (ignored)
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const db = e => 10 * Math.log10(e + 1e-12);      // energy -> dB

/* ---------- small DSP helpers ---------- */
function biquadLP(fc, q) {
  const w = 2 * Math.PI * fc / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), a0 = 1 + al;
  return { b0: (1 - c) / 2 / a0, b1: (1 - c) / a0, b2: (1 - c) / 2 / a0, a1: -2 * c / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
}
function bq(f, x) { const y = f.b0 * x + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y; return y; }

const FFTS = {};
function fftPlan(n) {
  if (FFTS[n]) return FFTS[n];
  const bits = Math.log2(n), rev = new Uint16Array(n), cos = new Float32Array(n / 2), sin = new Float32Array(n / 2);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0, x = i; b < bits; b++) { r = (r << 1) | (x & 1); x >>= 1; } rev[i] = r; }
  for (let k = 0; k < n / 2; k++) { cos[k] = Math.cos(2 * Math.PI * k / n); sin[k] = -Math.sin(2 * Math.PI * k / n); }
  // mel filterbank (26 bands, 60 Hz .. min(10 kHz, Nyquist))
  const NM = 26, mel = f => 2595 * Math.log10(1 + f / 700), imel = m => 700 * (Math.pow(10, m / 2595) - 1);
  const lo = mel(60), hi = mel(Math.min(10000, SR * 0.45)), pts = [];
  for (let i = 0; i < NM + 2; i++) pts.push(imel(lo + (hi - lo) * i / (NM + 1)) * n / SR);
  const fb = [];
  for (let m = 1; m <= NM; m++) { const a = pts[m - 1], b = pts[m], c = pts[m + 1], w = [];
    for (let k = Math.max(1, Math.floor(a)); k <= Math.min(n / 2 - 1, Math.ceil(c)); k++) { const v = k < b ? (k - a) / (b - a) : (c - k) / (c - b); if (v > 0) w.push(k, v); }
    if (!w.length) { const k = Math.max(1, Math.min(n / 2 - 1, Math.round(b))); w.push(k, 1); }
    fb.push(w); }
  const dct = []; for (let k = 1; k <= 12; k++) { const row = new Float32Array(NM); for (let m = 0; m < NM; m++) row[m] = Math.cos(Math.PI * k * (m + 0.5) / NM); dct.push(row); }
  return FFTS[n] = { n, rev, cos, sin, re: new Float32Array(n), im: new Float32Array(n), fb, dct, NM };
}
function fft(p) {
  const { n, rev, cos, sin, re, im } = p;
  for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let size = 2; size <= n; size <<= 1) { const h = size >> 1, st = n / size;
    for (let i = 0; i < n; i += size) for (let j = 0; j < h; j++) { const k = j * st, a = i + j, b = a + h, wr = cos[k], wi = sin[k], tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; } }
}

/* ---------- classifier (z-scored k-nearest-neighbours) ---------- */
function buildModel(sets, win) {
  const ex = [];
  sets.forEach((arr, cls) => (arr || []).forEach(s => { const v = s.f && s.f[win]; if (v) ex.push([cls, v]); }));
  if (!ex.length) return null;
  const D = ex[0][1].length, mu = new Float64Array(D), sd = new Float64Array(D);
  for (const [, v] of ex) for (let i = 0; i < D; i++) mu[i] += v[i] / ex.length;
  for (const [, v] of ex) for (let i = 0; i < D; i++) sd[i] += (v[i] - mu[i]) ** 2 / ex.length;
  for (let i = 0; i < D; i++) sd[i] = Math.max(0.15, Math.sqrt(sd[i]));
  const zs = ex.map(([c, v]) => [c, Float64Array.from(v, (x, i) => (x - mu[i]) / sd[i])]);
  let base = 0;
  if (zs.length > 1) { for (let a = 0; a < zs.length; a++) { let m = 1e9; for (let b = 0; b < zs.length; b++) if (a !== b) m = Math.min(m, d2(zs[a][1], zs[b][1])); base += Math.sqrt(m); } base /= zs.length; }
  else base = Math.sqrt(D);
  return { zs, mu, sd, base: Math.max(base, 0.8), classes: new Set(ex.map(e => e[0])).size };
}
function d2(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return s; }
function nearestOf(model, v, cls) {
  let best = null; const z = Float64Array.from(v, (x, i) => (x - model.mu[i]) / model.sd[i]);
  for (const [c, e] of model.zs) if (c === cls) { const d = Math.sqrt(d2(z, e)); if (best == null || d < best) best = d; }
  return best;
}
function knn(model, v, strict, skip = -1) {
  const z = Float64Array.from(v, (x, i) => (x - model.mu[i]) / model.sd[i]);
  const d = [];
  for (let i = 0; i < model.zs.length; i++) if (i !== skip) d.push([model.zs[i][0], Math.sqrt(d2(z, model.zs[i][1]))]);
  if (!d.length) return { cls: -1, conf: 0 };
  d.sort((a, b) => a[1] - b[1]);
  const k = Math.min(3, d.length), vote = new Map();
  for (let i = 0; i < k; i++) vote.set(d[i][0], (vote.get(d[i][0]) || 0) + 1 / (d[i][1] + 0.15));
  let best = -1, bv = 0, tot = 0; for (const [c, w] of vote) { tot += w; if (w > bv) { bv = w; best = c; } }
  const reject = model.base * (1.6 + (1 - strict) * 3.5);
  if (d[0][1] > reject) return { cls: -1, conf: 0, dist: d[0][1] };
  return { cls: best, conf: bv / tot, dist: d[0][1] };
}

class Humbox extends AudioWorkletProcessor {
  constructor() {
    super();
    this.raw = new Float32Array(RAW); this.t = 0;                 // t = total input samples written
    this.ds = new Float32Array(DSL); this.dt = 0; this.aa1 = biquadLP(DSR * 0.38, 0.5412); this.aa2 = biquadLP(DSR * 0.38, 1.3066); this.dph = 0;
    this.prevX = 0; this.quietMs = 0; this.nf = -70; this.blkMin = 0; this.blkN = 0; this.blkVoiced = false; this.mins = []; this.gate = -52; this.noteRef = -120; this.dipMin = 0; this.dipping = false; this.lvlH = []; this.dipAt = 0; this.slowBB = 1e-9; this.slowHF = 1e-9; this.armed = true; this.lastOn = -1e9; this.onPeak = 0;
    this.envDb = -120; this.envSm = 0;
    this.pend = null; this.trainPad = null;
    this.models = {}; this.sets = Array.from({ length: 9 }, () => []); this.padPeak = new Array(9).fill(null);
    this.p = { mode: 'both', gate: -50, sens: 0.65, strict: 0.5, win: 12, trigHold: 90, pads: [], internal: true, drumVol: 0.9,
      key: 0, scale: [0, 2, 4, 5, 7, 9, 11], mute: [], lo: 24, hi: 108, transpose: 0, clar: 0.75, stick: 0.4, release: 60, autoGate: true, gateOffset: 7,
      bend: 'off', bendRange: 2, retrig: true, monitor: 0 };
    // pitch / note state
    this.nsdf = new Float32Array(PN / 2 + 1); this.pbuf = new Float32Array(PN); this.hist = []; this.pitchQ = 0;
    this.note = -1; this.noteMf = 0; this.vN = 0; this.uMs = 0; this.cand = -1; this.candN = 0; this.lastBend = 0; this.bendHold = 0; this.blockUntil = 0;
    this.lastF = 0; this.lastClar = 0; this.mf = null; this.octN = 0; this.slopeH = []; this.noteVelPeak = -120; this.gapSeen = true;
    this.vowel = [0, 0, 0]; this.ccSm = [0, 0, 0, 0, 0]; this.uiQ = 0; this.events = [];
    this.kick = 0;
    // drum sampler
    this.kit = {}; this.voices = []; this.sched = [];
    this.port.onmessage = e => this.onMsg(e.data);
  }
  onMsg(m) {
    switch (m.type) {
      case 'params': Object.assign(this.p, m.p); this.models = {}; break;
      case 'trainset': this.sets = m.sets; this.padPeak = m.peaks || this.padPeak; this.models = {}; break;
      case 'train': this.trainPad = m.pad; this.pend = null; if (m.pad !== null) this.endNote(); break;
      case 'kit': this.kit = m.slots; break;
      case 'drum': if (m.when && m.when > this.now()) this.sched.push(m); else this.playSlot(m.slot, m.vel); break;
      case 'stopSched': this.sched.length = 0; break;
      case 'eval': this.port.postMessage({ type: 'eval', res: this.evaluate() }); break;
    }
  }
  model() { const w = this.p.win; if (!(w in this.models)) this.models[w] = buildModel(this.sets, w); return this.models[w]; }
  now() { return typeof currentTime !== 'undefined' ? currentTime : this.t / SR; }
  emit(ev) { ev.time = this.now(); if (ev.ago != null) { ev.at = ev.time - ev.ago; delete ev.ago; } this.events.push(ev); }

  /* ---------- drum playback inside the audio thread ---------- */
  playSlot(slot, vel, delay = 0) {
    const buf = this.kit[slot]; if (!buf) return;
    if (slot === 'hhc') for (const v of this.voices) if (v.slot === 'hho') v.fade = 0.995; // choke open hat
    if (this.voices.length > 24) this.voices.shift();
    this.voices.push({ buf, pos: -delay, g: Math.pow(vel / 127, 1.3) * this.p.drumVol, slot, fade: 1 });
  }
  renderDrums(L, R) {
    for (let vi = this.voices.length - 1; vi >= 0; vi--) {
      const v = this.voices[vi], b = v.buf; let i0 = 0; if (v.pos < 0) { i0 = Math.min(L.length, -v.pos); v.pos += i0; if (i0 >= L.length) continue; }
      const n = Math.min(L.length - i0, b.length - v.pos);
      for (let i = 0; i < n; i++) { const s = b[v.pos + i] * v.g; L[i0 + i] += s; R[i0 + i] += s; if (v.fade < 1) { v.g *= v.fade; } }
      v.pos += n; if (v.pos >= b.length || v.g < 1e-4) this.voices.splice(vi, 1);
    }
  }

  /* ---------- main callback ---------- */
  process(inputs, outputs) {
    const inp = inputs[0] && inputs[0][0], out = outputs[0], L = out[0], R = out[1] || out[0];
    if (this.sched.length) { const lim = this.now() + Q / SR; for (let i = this.sched.length - 1; i >= 0; i--) { const m = this.sched[i]; if (m.when <= lim) { this.playSlot(m.slot, m.vel, Math.max(0, Math.round((m.when - this.now()) * SR))); this.sched.splice(i, 1); } } }
    if (inp) this.analyze(inp);
    if (inp && this.p.monitor > 0) { const g = this.p.monitor; for (let i = 0; i < L.length; i++) { L[i] = inp[i] * g; if (R !== L) R[i] = inp[i] * g; } }
    this.renderDrums(L, R);
    if (this.events.length) { this.port.postMessage({ type: 'ev', ev: this.events }); this.events = []; }
    return true;
  }

  analyze(x) {
    const n = x.length, p = this.p;
    // write raw + decimated buffers, energies
    let ebb = 0, ehf = 0, peak = 0, px = this.prevX;
    for (let i = 0; i < n; i++) {
      const s = x[i]; this.raw[(this.t + i) & RAWM] = s; ebb += s * s; const h = s - px; ehf += h * h; px = s; const a = Math.abs(s); if (a > peak) peak = a;
      const y = bq(this.aa2, bq(this.aa1, s)); if (++this.dph >= DSF) { this.dph = 0; this.ds[this.dt & DSM] = y; this.dt++; }
    }
    this.prevX = px; this.t += n; ebb /= n; ehf /= n;
    const lvl = db(ebb);
    // adaptive noise gate: track the quiet floor between sounds (blocks with singing in them are ignored)
    if (this.blkN === 0) { this.blkMin = lvl; this.blkVoiced = false; } else this.blkMin = Math.min(this.blkMin, lvl);
    if (this.lastClar > 0.6 && lvl > this.gate) this.blkVoiced = true;
    if (++this.blkN >= 48) { this.blkN = 0; if (!this.blkVoiced) { this.mins.push(this.blkMin); if (this.mins.length > 20) this.mins.shift(); const m = [...this.mins].sort((a, b) => a - b); this.nf = m[Math.floor(m.length * 0.3)]; } }
    this.gate = p.autoGate ? (this.mins.length ? clamp(this.nf + p.gateOffset, -78, -30) : -30) : p.gate;
    const gateP = this.gate, floor = Math.pow(10, gateP / 10);
    this.envDb = lvl; this.pkMax = Math.max(this.pkMax || -120, lvl);

    // ---- onset detection: fast energy vs slow envelope, broadband and high-passed (percussive) ----
    // a deliberate sound while training gets an easier threshold than live play
    const T = Math.pow(10, (this.trainPad !== null ? 5 : 12 - p.sens * 7) / 10);   // live: 12 dB .. 5 dB rise
    const fl = floor * 0.06;                                    // ratio floor ~12 dB under the gate so quiet mics still register
    const rBB = ebb / (this.slowBB + fl), rHF = ehf / (this.slowHF + fl * 0.1);
    const nowMs = this.t / SR * 1000, pkDb = 20 * Math.log10(peak + 1e-9);
    if (!this.armed && (ebb < this.onPeak * 0.25 || nowMs - this.lastOn > 160)) this.armed = true;
    const loudEnough = lvl > this.gate + 3 || pkDb > this.gate + 14;
    const fromSilence = this.quietMs >= 30 && lvl > this.gate + 2 && rBB > 2;     // any clear sound after a gap counts
    let onset = false;
    const singing = p.mode === 'both' && this.trainPad === null && this.note >= 0 && this.vN > 8; // one mouth: mid-note, only a much sharper sound is a drum
    const Tn = singing ? T * 4 : T;
    if (this.armed && nowMs - this.lastOn > 45 && ((loudEnough && (rBB > Tn || rHF > Tn * 1.6)) || (fromSilence && !singing))) { onset = true; this.armed = false; this.lastOn = nowMs; this.onPeak = ebb; }
    if (lvl < this.gate) this.quietMs += n / SR * 1000; else this.quietMs = 0;
    if (!this.armed) this.onPeak = Math.max(this.onPeak, ebb);
    const aS = 1 - Math.exp(-n / (SR * 0.06)); this.slowBB += (ebb - this.slowBB) * aS; this.slowHF += (ehf - this.slowHF) * aS;

    // ---- triggers ----
    const trigOn = p.mode === 'both' || p.mode === 'triggers' || this.trainPad !== null;
    if (onset && trigOn && !this.pend) {
      this.pend = { start: this.t - n - 48, fired: false, peak: 0 };
    }
    // training the "singing" class: smooth humming has no sharp onsets, so also grab a sample every ~300 ms while voiced
    if (this.trainPad === VOICE && !this.pend && lvl > this.gate + 6 && this.lastClar > 0.7 && nowMs - (this.lastVoiceCap || 0) > 300) {
      this.lastVoiceCap = nowMs; this.pend = { start: this.t - Math.round(23 * SR / 1000) - 1, fired: false, peak };
    }
    if (this.pend) {
      const pd = this.pend, have = this.t - pd.start; pd.peak = Math.max(pd.peak, peak);
      const needFire = Math.round(p.win * SR / 1000), needAll = Math.round(23 * SR / 1000);
      pd.lvlMax = Math.max(pd.lvlMax || -120, lvl);
      if (!pd.fired && this.trainPad === null && have >= needFire) { pd.fired = true; this.resolveTrigger(pd, onset); }
      if (pd.defer) { // tonal onset in Both mode: a drum dies away, singing keeps going
        if (this.t >= pd.defer.at) { const sustained = lvl > pd.lvlMax - 8 && this.lastClar > 0.75; this.pend = null;
          if (!sustained) this.fireTrig(pd.defer.cls, pd.defer.vel, pd); }
      } else if (this.trainPad !== null && have >= needAll) { this.captureTraining(pd); this.pend = null; }
      else if (pd.fired && this.trainPad === null) this.pend = null;
    }

    // ---- pitch every other quantum (~5 ms) ----
    if (++this.pitchQ >= 2) { this.pitchQ = 0; this.pitchStep(lvl); }

    // ---- expression trackers & UI (~every 10 ms) ----
    if (++this.uiQ >= 4) { this.uiQ = 0; this.expression(lvl); }
  }

  /* ---------- trigger features ---------- */
  features(start, ms) {
    const L = Math.min(Math.round(ms * SR / 1000), RAW - 1);
    let n = 256; while (n < L) n <<= 1; if (n > 2048) n = 2048;
    const pl = fftPlan(n), re = pl.re, im = pl.im, len = Math.min(L, n);
    let zc = 0, prev = 0, e = 0, pk = 0;
    for (let i = 0; i < n; i++) {
      if (i < len) { const s = this.raw[(start + i) & RAWM], w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (len - 1)); re[i] = s * w; if (i && (s >= 0) !== (prev >= 0)) zc++; prev = s; e += s * s; const a = Math.abs(s); if (a > pk) pk = a; }
      else re[i] = 0;
      im[i] = 0;
    }
    fft(pl);
    const half = n / 2, binHz = SR / n; let ms_ = 0, cs = 0, lg = 0, ar = 0, cnt = 0, low = 0, tot = 0;
    const pw = new Float32Array(half);
    for (let k = 1; k < half; k++) { const p = re[k] * re[k] + im[k] * im[k]; pw[k] = p; const f = k * binHz; const m = Math.sqrt(p); ms_ += m; cs += m * f; tot += p; if (f < 250) low += p;
      if (f > 100 && f < 8000) { lg += Math.log(p + 1e-14); ar += p; cnt++; } }
    const melE = new Float32Array(pl.NM);
    for (let m = 0; m < pl.NM; m++) { const w = pl.fb[m]; let s = 0; for (let j = 0; j < w.length; j += 2) s += pw[w[j]] * w[j + 1]; melE[m] = Math.log(s + 1e-10); }
    const v = [];
    for (let k = 0; k < 12; k++) { let s = 0; const row = pl.dct[k]; for (let m = 0; m < pl.NM; m++) s += row[m] * melE[m]; v.push(s / 4); }
    const cen = ms_ > 0 ? cs / ms_ : 500;
    // temporal shape: how fast the sound dies inside the window (open vs closed hats, booms vs clicks)
    let q = [0, 0, 0, 0]; for (let i = 0; i < len; i++) { const s = this.raw[(start + i) & RAWM]; q[Math.min(3, (i * 4 / len) | 0)] += s * s; }
    const qmax = Math.max(...q) + 1e-12, qpk = q.indexOf(qmax - 1e-12);
    v.push(Math.log10((q[3] + 1e-12) / qmax) * 1.5, Math.log10((q[2] + q[3] + 1e-12) / (q[0] + q[1] + 1e-12)) * 1.5, qpk * 0.5);
    v.push(Math.log2(Math.max(60, cen) / 1000) * 2, (cnt ? Math.exp(lg / cnt) / (ar / cnt + 1e-14) : 0) * 6, zc / len * 30, Math.log10((low + 1e-12) / (tot + 1e-12)) * 1.5);
    const per = this.periodicity(start, len); v.push(per * 4);
    return { v: v.map(x => +x.toFixed(3)), low: low / (tot + 1e-12), cen, flat: cnt ? Math.exp(lg / cnt) / (ar / cnt + 1e-14) : 0, peakDb: 20 * Math.log10(pk + 1e-9), periodic: per };
  }
  periodicity(start, len) { // normalized autocorrelation peak for 80–500 Hz (voiced singing is high, clicks/noise low)
    const a = Math.round(SR / 500), b = Math.min(Math.round(SR / 80), len - 64); if (b <= a) return 0;
    let best = 0, n = len - b; if (n < 64) return 0;
    let e0 = 0; for (let i = 0; i < n; i++) { const s = this.raw[(start + i) & RAWM]; e0 += s * s; }
    for (let lag = a; lag <= b; lag += 2) { let r = 0, e1 = 0; for (let i = 0; i < n; i++) { const s = this.raw[(start + i) & RAWM], u = this.raw[(start + i + lag) & RAWM]; r += s * u; e1 += u * u; } const c = r / Math.sqrt(e0 * e1 + 1e-12); if (c > best) best = c; }
    return best;
  }
  resolveTrigger(pd, onset) {
    const p = this.p, F = this.features(pd.start, p.win), m = this.model();
    let cls;
    let confident = false;
    if (m) { const r = knn(m, F.v, p.strict); cls = r.cls;
      // instant only when it clearly matches a drum and is clearly further from your singing samples
      const vd = nearestOf(m, F.v, VOICE); confident = r.cls >= 0 && r.cls < NPAD && r.conf >= 0.66 && r.dist < m.base * 2.2 && (vd == null || vd > r.dist * 1.25) && F.periodic < 0.7; }
    else { // untrained: tone-based kick / snare / hat; unvoiced bursts fire now, voiced ones wait to see if they're a sung note
      confident = false;
      if (p.mode === 'both' && F.periodic > 0.6 && F.flat < 0.2) cls = -1;
      else cls = (F.low > 0.25 || F.cen < 900) && F.flat < 0.3 ? 0 : (F.cen > 3800 || F.flat > 0.38) ? 2 : 1;
    }
    if (cls >= 0 && cls < NPAD) {
      const pad = p.pads[cls] || {}, ref = this.padPeak[cls];
      let vel = pad.fixedVel ? 110 : ref != null ? 100 * Math.pow(10, (F.peakDb - ref) / 20 * 0.9) : 127 * Math.pow(clamp((F.peakDb - (this.gate + 6)) / (-4 - (this.gate + 6)), 0.04, 1), 0.7);
      vel = clamp(Math.round(vel), 8, 127);
      const nearSinging = this.note >= 0 || this.t - (this.lastEndT || -1e9) < SR * 0.3;   // right after singing, an 's' or 't' is probably a lyric
      if (p.mode === 'both' && (!confident || nearSinging)) { pd.defer = { cls, vel, at: this.t + Math.round((F.periodic > 0.6 ? 0.045 : 0.035) * SR) }; return; }
      this.fireTrig(cls, vel, pd);
    }
  }
  fireTrig(cls, vel, pd) {
    const p = this.p, pad = p.pads[cls] || {};
    if (p.internal && pad.slot) this.playSlot(pad.slot, vel);
    this.emit({ type: 'trig', pad: cls, vel, ago: (this.t - pd.start - 48) / SR });
    this.blockUntil = this.t + Math.round(p.trigHold * SR / 1000); this.gapSeen = false;
    if (this.note >= 0 && this.vN < 6) this.endNote();
  }
  captureTraining(pd) {
    const f = {}; let peakDb = -120;
    for (const w of WINS) { const F = this.features(pd.start, w); f[w] = F.v; if (w === 23) peakDb = F.peakDb; }
    this.emit({ type: 'sample', pad: this.trainPad, f, peakDb });
  }
  evaluate() { // leave-one-out accuracy + confusions with the current window
    const m = this.model(); if (!m) return null;
    const n = m.zs.length, per = {}, conf = {};
    for (let i = 0; i < n; i++) { const truth = m.zs[i][0], v = Array.from(m.zs[i][1], (z, j) => z * m.sd[j] + m.mu[j]); const r = knn(m, v, 1, i).cls;
      per[truth] = per[truth] || [0, 0]; per[truth][1]++; if (r === truth) per[truth][0]++; else { const k = truth + '>' + r; conf[k] = (conf[k] || 0) + 1; } }
    return { per, conf };
  }

  /* ---------- pitch: McLeod Pitch Method on ~16 kHz signal ---------- */
  mpm() {
    const x = this.pbuf, N = PN, nsdf = this.nsdf, H = N / 2;
    for (let i = 0; i < N; i++) x[i] = this.ds[(this.dt - N + i) & DSM];
    let m = 0; for (let i = 0; i < N; i++) m += x[i] * x[i]; m *= 2;
    if (m < 1e-9) return [0, 0];
    for (let tau = 0; tau <= H; tau++) {
      let r = 0; for (let i = 0; i < N - tau; i++) r += x[i] * x[i + tau];
      nsdf[tau] = m > 0 ? 2 * r / m : 0;
      m -= x[tau] * x[tau] + x[N - 1 - tau] * x[N - 1 - tau];
    }
    const tMin = Math.max(2, Math.floor(DSR / 1100)), tMax = Math.min(H - 1, Math.ceil(DSR / 65));
    // key maxima: highest value between positive-going and negative-going zero crossings
    let pos = 0; while (pos < tMax && nsdf[pos] > 0) pos++;
    const keys = []; let best = 0;
    while (pos < tMax) {
      while (pos < tMax && nsdf[pos] <= 0) pos++;
      let kp = -1, kv = -1;
      while (pos < tMax && nsdf[pos] > 0) { if (nsdf[pos] > kv && pos >= tMin) { kv = nsdf[pos]; kp = pos; } pos++; }
      if (kp > 0) { keys.push(kp); if (kv > best) best = kv; }
    }
    if (!keys.length || best < 0.3) return [0, best];
    const thr = best * 0.9; let tau = keys.find(k => nsdf[k] >= thr);
    const a = nsdf[tau - 1], b = nsdf[tau], c = nsdf[tau + 1], den = a - 2 * b + c;
    const sh = den ? clamp((a - c) / (2 * den), -1, 1) : 0, peakV = b - (a - c) * sh / 4;
    return [DSR / (tau + sh), Math.min(1, peakV)];
  }
  quant(mf) {
    const p = this.p, r = Math.round(mf); let best = -1, bd = 99;
    for (let n = r - 3; n <= r + 3; n++) { const pc = ((n - p.key) % 12 + 12) % 12; if (!p.scale.includes(pc) || p.mute.includes(((n % 12) + 12) % 12) || n < p.lo || n > p.hi) continue; const d = Math.abs(n - mf); if (d < bd) { bd = d; best = n; } }
    return best;
  }
  pitchStep(lvl) {
    const p = this.p;
    const [f, clar] = this.mpm(); this.lastF = f; this.lastClar = clar;
    const held = this.note >= 0, g = this.gate;
    // start strict, continue loose: a held hum survives normal wobble in volume and clarity
    const gv = Math.min(g, this.nf + 5);   // pitch relies on clarity, so a clear hum just above the room noise still counts
    let voiced = f > 60 && f < 1150 && (held ? clar >= Math.min(0.55, p.clar) && lvl > gv - 4 : clar >= p.clar && lvl > gv + 2);
    let mf = voiced ? 69 + 12 * Math.log2(f / 440) + p.transpose : null;
    // octave-jump guard: a sudden exact octave jump during a held note needs extra confirmation
    if (voiced && this.mf != null && Math.abs(Math.abs(mf - this.mf) - 12) < 0.6 && this.note >= 0 && this.octN++ < 3) mf = this.mf; else if (voiced) this.octN = 0;
    this.mf = mf;
    if (!voiced) { if (lvl < g) this.gapSeen = true; }
    const active = (p.mode === 'both' || p.mode === 'pitch') && this.trainPad === null;
    if (!active) { if (this.note >= 0) this.endNote(); return; }
    const stepMs = 2 * Q / SR * 1000;
    if (voiced) {
      this.vN++; this.uMs = 0; this.hist.push(mf); if (this.hist.length > 3) this.hist.shift();
      const med = this.hist.length === 3 ? [...this.hist].sort((a, b) => a - b)[1] : mf;
      const tgt = this.quant(med);
      if (this.note < 0) {
        const stable = this.hist.length >= 2 && Math.abs(this.hist[this.hist.length - 1] - this.hist[this.hist.length - 2]) < 0.7;
        const blocked = this.pend || this.t < this.blockUntil || !this.gapSeen && this.t < this.blockUntil + SR * 0.5;
        if (((this.vN >= 2 && stable) || this.lastClar > 0.93) && !blocked && tgt >= 0) this.startNote(tgt, med, lvl);
      } else {
        // a new note is committed only once the voice has settled on it: glides between notes don't spit out blips
        const hold = Math.round(2 + p.stick * 6);
        this.slopeH.push(mf); if (this.slopeH.length > 4) this.slopeH.shift();
        const slope = this.slopeH.length === 4 ? Math.abs(this.slopeH[3] - this.slopeH[0]) / (3 * stepMs) * 1000 : 0; // semitones / s
        const moving = slope > 18 + (1 - p.stick) * 20;
        if (tgt >= 0 && tgt !== this.note && Math.abs(med - this.note) > 0.5 + p.stick * 0.6) {
          if (tgt === this.cand) this.candN++; else { this.cand = tgt; this.candN = 1; }
          const far = Math.abs(med - this.note) > 2.5;
          if (this.candN >= hold && (!moving || (far && this.candN >= hold * 3))) { this.changeNote(tgt, med); this.cand = -1; }
        } else { this.cand = -1; this.candN = 0; }
        this.bendStep(mf);
        // re-articulation ("du-du", "mm-mm"): a FAST volume drop (consonant) then a rise. Slow swells/tremolo don't count.
        this.lvlH.push(lvl); if (this.lvlH.length > 14) this.lvlH.shift();
        if (p.retrig && this.vN > 14) {
          const recentMax = Math.max(...this.lvlH);
          if (!this.dipping && lvl < recentMax - 10) { this.dipping = true; this.dipMin = lvl; this.dipAt = this.t; }
          if (this.dipping) { this.dipMin = Math.min(this.dipMin, lvl);
            if (this.t - this.dipAt > SR * 0.12) this.dipping = false;                       // never came back: a fade, not a new syllable
            else if (lvl > this.dipMin + 7) { this.dipping = false; this.lvlH.length = 0; this.endNote(); this.vN = 0; return; } }   // new syllable: the next stable pitch starts a fresh note
        }
      }
    } else {
      this.vN = 0; this.hist.length = 0; this.slopeH.length = 0; this.uMs += stepMs;
      if (this.note >= 0 && this.uMs >= p.release) this.endNote();
    }
  }
  velFrom(lvl) { const g = this.gate; return clamp(Math.round(127 * Math.pow(clamp((lvl - g) / (Math.max(g + 20, -12) - g), 0.12, 1), 0.6)), 10, 127); }
  startNote(n, mf, lvl) { this.dipping = false; this.lvlH.length = 0; this.note = n; this.noteMf = mf; this.lastBend = 0; this.bendHold = 0; this.emit({ type: 'on', note: n, vel: this.velFrom(lvl), ago: 0.022 }); }
  changeNote(n, mf) { const vel = this.velFrom(this.envDb); this.emit({ type: 'off', note: this.note, legato: true }); this.note = n; this.noteMf = mf; this.lastBend = 0; this.bendHold = 0; this.emit({ type: 'on', note: n, vel, legato: true }); this.emit({ type: 'bend', semis: 0 }); }
  endNote() { if (this.note < 0) return; this.lastEndT = this.t; this.emit({ type: 'off', note: this.note }); if (this.lastBend !== 0) this.emit({ type: 'bend', semis: 0 }); this.note = -1; this.lastBend = 0; this.cand = -1; this.hist.length = 0; }
  retrigger(lvl) { if (this.note < 0) return; const n = this.note; this.emit({ type: 'off', note: n }); this.emit({ type: 'on', note: n, vel: this.velFrom(lvl), retrig: true }); }
  bendStep(mf) {
    const p = this.p; if (p.bend === 'off') return;
    let dev = mf - this.note;
    if (p.bend === 'intelli') { // hold the note dead-on until you clearly bend away from it
      if (Math.abs(dev) > 0.3) this.bendHold++; else this.bendHold = Math.max(0, this.bendHold - 1);
      if (this.bendHold < 4) dev = 0; else dev = dev - Math.sign(dev) * 0.15;
    }
    dev = clamp(dev, -p.bendRange, p.bendRange);
    if (Math.abs(dev - this.lastBend) > 0.02) { this.lastBend = dev; this.emit({ type: 'bend', semis: +dev.toFixed(3) }); }
  }

  /* ---------- expression: envelope, aaa / ooo / eee vowel trackers, pitch ---------- */
  expression(lvl) {
    const p = this.p, g = this.gate, loud = lvl > g;
    const env = loud ? clamp((lvl - g) / (-10 - g), 0, 1) : 0;
    if (loud && this.lastClar > 0.7) {
      // band energies from the last 1024 raw samples
      const pl = fftPlan(1024), re = pl.re, im = pl.im;
      for (let i = 0; i < 1024; i++) { re[i] = this.raw[(this.t - 1024 + i) & RAWM] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / 1023)); im[i] = 0; }
      fft(pl); const bh = SR / 1024, band = (a, b) => { let s = 0; for (let k = Math.round(a / bh); k <= Math.round(b / bh); k++) s += re[k] * re[k] + im[k] * im[k]; return s + 1e-12; };
      const b1 = band(200, 500), b2 = band(500, 1100), b3 = band(1100, 1800), b4 = band(1800, 3400), tot = b1 + b2 + b3 + b4;
      const ooo = clamp((b1 / tot - 0.35) / 0.5, 0, 1) * clamp(1 - (b3 + b4) / tot * 4, 0, 1);
      const aaa = clamp(((b2 + b3) / tot - 0.25) / 0.5, 0, 1);
      const eee = clamp((b4 / tot) / 0.25, 0, 1) * clamp(1 - b2 / tot * 2.5, 0, 1);
      const sm = 0.35; this.vowel[0] += (aaa - this.vowel[0]) * sm; this.vowel[1] += (ooo - this.vowel[1]) * sm; this.vowel[2] += (eee - this.vowel[2]) * sm;
    } else if (!loud) { for (let i = 0; i < 3; i++) this.vowel[i] *= 0.85; }
    const pit = this.mf != null ? clamp((this.mf - 36) / 48, 0, 1) : this.ccSm[4];
    const raw = [env, this.vowel[0], this.vowel[1], this.vowel[2], pit];
    for (let i = 0; i < 5; i++) this.ccSm[i] += (raw[i] - this.ccSm[i]) * 0.5;
    const pk = this.pkMax; this.pkMax = -120;
    this.emit({ type: 'ui', lvl, pk, gate: this.gate, nf: this.nf, f: this.lastF, clar: this.lastClar, mf: this.mf, note: this.note, cc: this.ccSm.map(v => +v.toFixed(3)), training: this.trainPad });
  }
}
registerProcessor('humbox', Humbox);
