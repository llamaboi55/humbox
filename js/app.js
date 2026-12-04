/* Humbox — main thread: UI, looper, MIDI, training. MIT license. */
'use strict';
(() => {
const $ = s => document.querySelector(s);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SCALES = { 'Major': [0, 2, 4, 5, 7, 9, 11], 'Minor': [0, 2, 3, 5, 7, 8, 10], 'Harmonic minor': [0, 2, 3, 5, 7, 8, 11], 'Melodic minor': [0, 2, 3, 5, 7, 9, 11], 'Dorian': [0, 2, 3, 5, 7, 9, 10], 'Phrygian': [0, 1, 3, 5, 7, 8, 10], 'Lydian': [0, 2, 4, 6, 7, 9, 11], 'Mixolydian': [0, 2, 4, 5, 7, 9, 10], 'Locrian': [0, 1, 3, 5, 6, 8, 10], 'Major pentatonic': [0, 2, 4, 7, 9], 'Minor pentatonic': [0, 3, 5, 7, 10], 'Blues': [0, 3, 5, 6, 7, 10], 'Phrygian dominant': [0, 1, 4, 5, 7, 8, 10], 'Hungarian minor': [0, 2, 3, 6, 7, 8, 11], 'Japanese': [0, 1, 5, 7, 8], 'Whole tone': [0, 2, 4, 6, 8, 10], 'Chromatic': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
const SLOTS = { kick: 'Kick', snare: 'Snare', hhc: 'Closed hat', hho: 'Open hat', clap: 'Clap', tomlo: 'Low tom', tomhi: 'High tom', rim: 'Rim', cow: 'Cowbell', crash: 'Crash', shaker: 'Shaker', boom: '808 boom' };
const GMN = { kick: 36, snare: 38, hhc: 42, hho: 46, clap: 39, tomlo: 45, tomhi: 50, rim: 37, cow: 56, crash: 49, shaker: 70, boom: 35 };
const KITS = ['TR-808', 'LinnDrum', 'CR-8000', 'RZ-1', 'MFB-512'];
const KITDESC = { 'TR-808': 'Hip-hop, trap', 'LinnDrum': '80s pop', 'CR-8000': 'Vintage Roland', 'RZ-1': 'Lo-fi, crunchy', 'MFB-512': 'Electro, techno' };
const TRACK = [['ENV', 'Loudness'], ['AAA', 'Open mouth'], ['OOO', 'Round lips'], ['EEE', 'Wide smile'], ['PITCH', 'How high']];
const SAY = { kick: '“b” or “boom”', snare: '“k”, “pf” or “psh”', hhc: '“ts” or “t”', hho: '“tsss”', clap: 'a clap or “ksh”', tomlo: '“dum”', tomhi: '“dip”', rim: 'a tongue click', cow: '“tonk”', crash: '“pshhh”', shaker: '“chk”', boom: 'a deep “boom”' };
const ICON = {
  mic: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  play: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
  stop: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>',
  metro: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M8.5 3h7l3.5 18H5z"/><path d="M12 16l5-9" stroke-linecap="round"/></svg>',
  gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
  Keys: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3fe0c5" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v8M12 5v8M16 5v8"/></svg>',
  Orchestra: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3fe0c5" stroke-width="2" stroke-linecap="round"><path d="M14 3l7 7M5 19c-2-2 0-6 3-9l4 4c-3 3-7 5-7 5z"/></svg>',
  Winds: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3fe0c5" stroke-width="2" stroke-linecap="round"><path d="M3 18L19 5M7 14.5h.01M10 12h.01M13 9.5h.01"/></svg>',
  'Mallets & plucked': '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3fe0c5" stroke-width="2" stroke-linecap="round"><path d="M4 16h16M6 20h12M8 4l3 9M16 4l-3 9"/></svg>',
  Bass: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3fe0c5" stroke-width="2" stroke-linecap="round"><path d="M3 15c3 0 3-6 6-6s3 6 6 6 3-6 6-6"/></svg>',
  Synth: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3fe0c5" stroke-width="2" stroke-linejoin="round"><path d="M3 17V7l5 10V7l5 10V7l5 10V7"/></svg>',
};
const DEF = { v: 5, autotune: true, tuneStrength: 0.8, gateOffset: 7, setup: false, pro: false, autoKey: true, bandStyle: 'pop', trigOn: false, pitchOn: true, gain: 1.5, gate: -52, sens: 0.65, strict: 0.5, win: 12, trigHold: 90,
  key: 0, scale: 'Major', mute: [], octave: 0, lo: 28, hi: 100, clar: 0.75, stick: 0.4, release: 40, bend: 'off', bendRange: 2, retrig: true,
  chords: false, chordType: 'triad', voicing: 'close', bass: false, inst: 'lead', kit: 'TR-808', instVol: 0.9, drumVol: 0.9, rev: 0.22, del: 0, internal: true, monitor: 0,
  pads: [['Kick', 'kick', 36], ['Snare', 'snare', 38], ['Hi-hat', 'hhc', 42], ['Open hat', 'hho', 46], ['Clap', 'clap', 39], ['Tom', 'tomlo', 45], ['Rim', 'rim', 37], ['Crash', 'crash', 49]].map(([name, slot, note]) => ({ name, slot, note, fixedVel: false })),
  cc: [[true, 11], [true, 74], [false, 71], [false, 1], [false, 2]].map(([on, num]) => ({ on, num, target: 'none' })),
  midiOut: '', pitchCh: 1, drumCh: 10, bpm: 90, bars: 'free', metro: false, countIn: true, quant: false, latency: 10 };
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
let S = Object.assign(structuredClone(DEF), store.get('humbox2.s') || {});
if (S.v < 3) { S.v = 3; S.sens = 0.65; S.gate = Math.min(S.gate, -48); }
if (S.v < 4) { S.v = 4; S.quant = false; S.autotune = true; }
if (S.v < 5) { S.v = 5; S.bars = 'free'; S.metro = false; if (S.inst === 'piano') S.inst = 'lead'; S.gateOffset = 7; }
let TS = store.get('humbox2.t'); if (!Array.isArray(TS) || TS.length !== 9) TS = Array.from({ length: 9 }, () => []);
if (!store.get('humbox2.s5')) { S.trigOn = TS.slice(0, 8).some(a => a.length); store.set('humbox2.s5', 1); }   // melody-only until drums are trained
let saveT; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { store.set('humbox2.s', S); store.set('humbox2.t', TS); }, 250); };
const toastEl = $('#toast'); let toastT; function toast(msg, ms = 2600) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => toastEl.hidden = true, ms); }

/* ================= audio ================= */
let studio = null;
function applyStudio() { // studio sound: low-cut, presence, air, glue compression, limiter
  if (!studio) return; const on = S.autotune, t = ac.currentTime, set = (prm, v) => prm.setTargetAtTime(v, t, 0.05);
  set(studio.hp.frequency, on ? 38 : 10); set(studio.pres.gain, on ? 2.5 : 0); set(studio.air.gain, on ? 2.5 : 0); set(studio.make.gain, on ? 1.35 : 1);
  studio.glue.threshold.value = on ? -18 : 0; studio.glue.ratio.value = on ? 2.5 : 1; studio.glue.attack.value = 0.02; studio.glue.release.value = 0.2;
  comp.threshold.value = on ? -3 : -9; comp.ratio.value = on ? 20 : 5;
}
let ac = null, node = null, inGain = null, stream = null, micOn = false, comp = null, outGain = null, recDest = null, starting = null;
const player = HBSound.player;
async function buildContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  ac = new AC({ latencyHint: 'interactive' });              // created after the mic opens: avoids iPad Safari's sample-rate distortion bug
  if (ac.state !== 'running') await ac.resume();
  if (!ac.audioWorklet) throw new Error('This browser has no AudioWorklet. Update iPadOS/Safari or use Chrome.');
  await ac.audioWorklet.addModule('js/worklet.js?v=7');
  node = new AudioWorkletNode(ac, 'humbox', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
  inGain = ac.createGain(); inGain.gain.value = S.gain; inGain.connect(node);
  comp = ac.createDynamicsCompressor(); comp.knee.value = 6; comp.attack.value = 0.002; comp.release.value = 0.15;   // final limiter
  studio = { pre: ac.createGain(), hp: ac.createBiquadFilter(), pres: ac.createBiquadFilter(), air: ac.createBiquadFilter(), glue: ac.createDynamicsCompressor(), make: ac.createGain() };
  studio.hp.type = 'highpass'; studio.pres.type = 'peaking'; studio.pres.frequency.value = 3200; studio.pres.Q.value = 0.8; studio.air.type = 'highshelf'; studio.air.frequency.value = 9500;
  studio.pre.connect(studio.hp).connect(studio.pres).connect(studio.air).connect(studio.glue).connect(studio.make).connect(comp);
  outGain = ac.createGain(); comp.connect(outGain).connect(ac.destination); applyStudio();
  try { recDest = ac.createMediaStreamDestination(); outGain.connect(recDest); } catch (e) { recDest = null; }
  HBSound.init(ac, studio.pre);
  const dg = ac.createGain(); node.connect(dg).connect(studio.pre);
  node.port.onmessage = e => onWorklet(e.data);
  sendParams(); sendTrain(); applySound();
  loadKit(S.kit); setInstrument(S.inst, true);
  for (const l of L.layers) { l.player = HBSound.createPlayer(); l.player.set(l.inst); l.player.poly = true; }
}
async function startAudio(withMic) {
  if (starting) return starting;
  return starting = (async () => {
    try {
      if (withMic && !micOn) {
        try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('The mic needs https or localhost.'); return false; }
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        if (ac) { stopLoop(); liveAllOff(); try { await ac.close(); } catch (e) { } ac = null; } // rebuild so the context runs at the mic's rate
        await buildContext();
        ac.createMediaStreamSource(stream).connect(inGain); micOn = true;
        stream.getAudioTracks()[0].addEventListener('ended', () => { micOn = false; renderTop(); });
      } else if (!ac) await buildContext();
      if (ac.state !== 'running') await ac.resume();
      renderTop(); return true;
    } catch (e) { console.error(e); toast(e.name === 'NotAllowedError' ? 'Microphone blocked. Allow it in Settings → Safari → Microphone.' : 'Could not start audio: ' + e.message, 5000); return false; }
    finally { starting = null; }
  })();
}
function stopMic() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; micOn = false; liveAllOff(); renderTop(); }
let keyLock = false, akHist = new Float32Array(12), akN = 0;
const CHROM = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const listeningForKey = () => S.autoKey && !keyLock;
function lockKey(key, minor, why) { S.key = key; S.scale = minor ? 'Minor' : 'Major'; S.mute = []; keyLock = true; save(); sendParams(); renderPitch(); toast(`Key: ${NN[key]} ${minor ? 'minor' : 'major'}${why ? ' — ' + why : ''}`, 3200); }
function mode() { return S.trigOn && S.pitchOn ? 'both' : S.trigOn ? 'triggers' : S.pitchOn ? 'pitch' : 'none'; }
function sendParams() {
  if (!node) return;
  node.port.postMessage({ type: 'params', p: { mode: mode(), autoGate: true, gateOffset: S.gateOffset, gate: S.gate, sens: S.sens, strict: S.strict, win: S.win, trigHold: S.trigHold, pads: S.pads.map(p => ({ slot: p.slot, fixedVel: p.fixedVel })),
    internal: S.internal, drumVol: S.drumVol, key: S.key, scale: listeningForKey() ? CHROM : SCALES[S.scale], mute: listeningForKey() ? [] : S.mute, lo: S.lo, hi: S.hi, transpose: S.octave * 12, clar: S.clar, stick: S.stick, release: S.release,
    bend: S.bend, bendRange: S.bendRange, retrig: S.retrig, monitor: S.monitor } });
}
function sendTrain() { if (!node) return; node.port.postMessage({ type: 'trainset', sets: TS, peaks: TS.map(a => a.length ? a.reduce((s, x) => s + x.peakDb, 0) / a.length : null) }); }
function applySound() { if (!ac) return; HBSound.setVolume(S.internal ? S.instVol : 0); HBSound.setFx(S.rev, S.del, S.bpm); if (inGain) inGain.gain.setTargetAtTime(S.gain, ac.currentTime, .02); }
async function loadKit(name) { if (!ac) return; try { const slots = await HBSound.loadKit(name); node.port.postMessage({ type: 'kit', slots }); } catch (e) { toast('Could not load the drum kit (offline?)'); } }
let instLoadTok = 0;
async function setInstrument(key, quiet) {
  const info = HBSound.byKey[key] || HBSound.byKey.piano; S.inst = info.key; save(); renderInst();
  if (!ac) return; const tok = ++instLoadTok, bar = $('#instLoad');
  if (info.type === 'sample') { bar.hidden = false; bar.firstElementChild.style.width = '5%'; }
  try { await player.set(info.key, p => { if (tok === instLoadTok) bar.firstElementChild.style.width = Math.round(p * 100) + '%'; }); }
  catch (e) { toast('Could not load ' + info.label + ' (offline?)'); }
  if (tok !== instLoadTok) return; bar.hidden = true; player.poly = S.chords;
  if (!quiet) { S.rev = info.rev; S.del = info.del; applySound(); preview(); }
}
function preview() { if (!ac || !player.ready()) return; const t = ac.currentTime + 0.05, base = 60 + S.key + (player.info.group === 'Bass' ? -24 : 0); [0, 4, 7, 12].forEach((iv, i) => { const n = quantOut(base + iv); player.noteOn(n, 96, t + i * 0.16); player.noteOff(n, t + i * 0.16 + 0.15); }); }
function quantOut(n) { const sc = SCALES[S.scale]; for (let d = 0; d < 12; d++) { if (sc.includes(((n + d - S.key) % 12 + 12) % 12)) return n + d; } return n; }

/* ================= output: chords, MIDI, recording ================= */
let midiAccess = null, midiPort = null;
function midi(bytes, when) { if (!midiPort) return; try { if (when && ac) midiPort.send(bytes, performance.now() + Math.max(0, (when - ac.currentTime) * 1000)); else midiPort.send(bytes); } catch (e) { } }
function chordFor(root) {
  if (!S.chords) return [root];
  const sc = SCALES[S.scale], pc = ((root - S.key) % 12 + 12) % 12, idx = sc.indexOf(pc), inS = n => sc.includes(((n - S.key) % 12 + 12) % 12); let iv;
  if (sc.length === 7 && idx >= 0) { const g = k => { const p = idx + k; return sc[p % 7] + 12 * Math.floor(p / 7) - sc[idx]; };
    iv = { triad: [0, g(2), g(4)], seventh: [0, g(2), g(4), g(6)], add9: [0, g(2), g(4), g(8)], sus2: [0, g(1), g(4)], sus4: [0, g(3), g(4)], power: [0, 7, 12], octave: [0, 12] }[S.chordType]; }
  else { const th = inS(root + 4) ? 4 : inS(root + 3) ? 3 : 4, fi = inS(root + 7) ? 7 : inS(root + 6) ? 6 : 7;
    iv = { triad: [0, th, fi], seventh: [0, th, fi, 10], add9: [0, th, fi, 14], sus2: [0, 2, fi], sus4: [0, 5, fi], power: [0, 7, 12], octave: [0, 12] }[S.chordType]; }
  let ns = iv.map(i => root + i); if (S.voicing === 'open' && ns.length >= 3) ns[1] += 12; if (S.voicing === 'low' && ns.length >= 3) ns[ns.length - 1] -= 12; if (S.bass) ns.unshift(root - 12);
  return [...new Set(ns)].filter(n => n >= 0 && n <= 127);
}
const live = new Map(); let liveNote = -1;
function liveNoteOn(root, vel, legato, at) {
  const ns = chordFor(root); live.set(root, ns); liveNote = root;
  for (const n of ns) { if (S.internal) player.noteOn(n, vel, 0, legato && !S.chords); midi([0x90 | (S.pitchCh - 1), n, vel]); rec({ type: 'on', n, vel, lg: legato && !S.chords ? 1 : 0 }, at); }
  rollAdd({ n: root, on: at, off: null });
}
function liveNoteOff(root, legato, at) {
  const ns = live.get(root) || [root]; live.delete(root); if (liveNote === root) liveNote = -1;
  for (const n of ns) { if (S.internal) player.noteOff(n, 0, legato && !S.chords); midi([0x80 | (S.pitchCh - 1), n, 0]); rec({ type: 'off', n, lg: legato && !S.chords ? 1 : 0 }, at); }
  rollEnd(root, at);
}
let lastBendV = 8192;
function liveBend(semis, at) { if (S.internal) player.bend(semis); const v = clamp(Math.round(8192 + semis / S.bendRange * 8191), 0, 16383); if (v !== lastBendV) { lastBendV = v; midi([0xE0 | (S.pitchCh - 1), v & 127, v >> 7]); } rec({ type: 'bend', s: semis }, at); }
function liveAllOff() { for (const r of [...live.keys()]) liveNoteOff(r, false, ac ? ac.currentTime : 0); player.allOff(); }
const padHit = new Array(8).fill(0), padVel = new Array(8).fill(0);
function onTrig(pad, vel, at, fromTouch) {
  const p = S.pads[pad]; if (!p) return;
  padHit[pad] = performance.now(); padVel[pad] = vel;
  if (fromTouch && node && S.internal) node.port.postMessage({ type: 'drum', slot: p.slot, vel });
  midi([0x90 | (S.drumCh - 1), p.note, vel]); setTimeout(() => midi([0x80 | (S.drumCh - 1), p.note, 0]), 60);
  rec({ type: 'trig', pad, vel }, at); rollHit(pad, at);
}
const ccSent = [-1, -1, -1, -1, -1];
function ccOut(vals) {
  for (let i = 0; i < 5; i++) { const c = S.cc[i]; if (!c.on) continue; const v = Math.round(vals[i] * 127); if (v !== ccSent[i]) { ccSent[i] = v; midi([0xB0 | (S.pitchCh - 1), c.num, v]); }
    if (c.target !== 'none' && micOn) HBSound.setMod(c.target, vals[i]); }
}

/* ================= worklet events ================= */
let lvlHist = [];
let UI = { lvl: -120, f: 0, clar: 0, mf: null, note: -1, cc: [0, 0, 0, 0, 0] }, training = null, lastEval = null;
function onWorklet(m) {
  if (m.type === 'eval') { lastEval = m.res; renderPads(); if (sheetKind === 'pad') renderSheet(); return; }
  if (m.type !== 'ev') return;
  for (const e of m.ev) {
    switch (e.type) {
      case 'ui': UI = e; if (training && training.pad === 8 && e.clar > 0.7 && e.lvl > (e.gate ?? -60)) voiceLv.push(e.lvl); lvlHist.push(e.pk ?? e.lvl); if (lvlHist.length > 150) lvlHist.shift(); if (S.pro) ccOut(e.cc);
        if (listeningForKey() && S.pitchOn && e.mf != null && e.clar > 0.8) { akHist[((Math.round(e.mf) % 12) + 12) % 12]++; if (++akN >= 220) { const k = HBBand.detectKey([...akHist].map((d, n) => ({ n, d }))); lockKey(k.key, k.minor, 'notes now snap to it'); } } if (keyDet && e.mf != null && e.clar > 0.8) keyHist[((Math.round(e.mf - S.octave * 12) % 12) + 12) % 12] += 1; wizTick(); break;
      case 'trig': onTrig(e.pad, e.vel, e.at); break;
      case 'on': liveNoteOn(e.note, e.vel, !!e.legato, e.at ?? e.time); break;
      case 'off': liveNoteOff(e.note, !!e.legato, e.time); break;
      case 'bend': liveBend(e.semis, e.time); break;
      case 'sample': onSample(e); break;
    }
  }
}

/* ================= training ================= */
function startTrain(pad, need = 12, keep = false) {
  if (!micOn) { toast('Start the mic first.'); return false; }
  if (!keep) TS[pad] = []; training = { pad, need, got: 0, since: performance.now() }; if (pad === 8) voiceLv = []; liveAllOff();
  node.port.postMessage({ type: 'train', pad }); renderPads(); return true;
}
function stopTrain() { if (!training) return; const was = training.pad; training = null; if (was === 8) adaptToVoice(); node.port.postMessage({ type: 'train', pad: null }); sendTrain(); save(); node.port.postMessage({ type: 'eval' }); renderPads(); if (sheetKind) renderSheet(); }
let voiceLv = [];
function adaptToVoice() { // after the singing step: boost a quiet mic (the noise gate itself is automatic)
  if (voiceLv.length < 20) { voiceLv = []; return; } const v = [...voiceLv].sort((a, b) => a - b); voiceLv = [];
  const typ = v[Math.floor(v.length * .6)];
  if (typ < -34 && S.gain < 8) { const ng = clamp(S.gain * Math.pow(10, (-27 - typ) / 20), S.gain, 8); S.gain = Math.round(ng * 10) / 10; save(); applySound(); toast(`Your mic is quiet, so I boosted it to ${S.gain}×.`, 3500); }
}
function onSample(e) {
  if (!training || e.pad !== training.pad) return;
  TS[e.pad].push({ f: e.f, peakDb: e.peakDb }); if (TS[e.pad].length > 16) TS[e.pad].shift(); training.got++;
  if (e.pad < 8) { padHit[e.pad] = performance.now(); padVel[e.pad] = 100; }
  if (training.got >= training.need) stopTrain(); else { renderPads(); if (sheetKind) renderSheet(); }
}
function trainMeter() {
  const gx = clamp(((UI.gate ?? -60) + 80) / 80 * 100, 0, 100);
  return `<div class="wlevel" style="position:relative"><i id="wlvl"></i><b style="position:absolute;top:0;bottom:0;left:${gx}%;width:2px;background:#fff9" title="noise gate"></b></div><p class="small" id="whint" style="min-height:20px;margin:0 0 6px"></p>`;
}
function hintText() {
  if (!training) return '';
  const recent = lvlHist.slice(-60), pk = recent.length ? Math.max(...recent) : -120, waited = performance.now() - training.since;
  if (training.got > 0) return 'Got it. Keep going, with a short gap between each one.';
  const gt = UI.gate ?? -60;
  if (pk < gt) return waited > 2500 ? 'I can barely hear you. Move closer to the mic, or raise Mic boost in Settings.' : 'Go ahead, I\'m listening…';
  if (pk < gt + 8 && waited > 3000) return 'A bit quiet. Get closer to the mic or make the sound sharper.';
  return waited > 4000 ? 'Leave a short silent gap between sounds.' : 'Listening…';
}
function evalWarnings() {
  if (!lastEval) return [];
  const out = []; for (const [k, n] of Object.entries(lastEval.conf)) { const [a, b] = k.split('>').map(Number); if (b < 0 || n < 2) continue; const na = a === 8 ? 'Singing' : S.pads[a].name, nb = b === 8 ? 'Singing' : S.pads[b].name; out.push(`${na} and ${nb} sound alike (${n} mix-ups). Make them more different or retrain.`); }
  return out.slice(0, 3);
}

/* ================= looper / transport ================= */
const L = { layers: [], playing: false, origin: 0, rec: null, schedTo: 0, clickTo: 0, countEnd: 0, timer: null, nextId: 1 };
const loopLen = () => S.bars === 'free' ? null : S.bars * 4 * 60 / S.bpm;
function rec(ev, at) {
  const r = L.rec; if (!r || at == null) return;
  const t = at - S.latency / 1000 - r.start; const len = loopLen();
  if (t < -0.08) return; if (len && t >= len + 0.05) return;
  let tt = Math.max(0, t); if (len && tt >= len) tt = len - 0.002;
  r.events.push({ ...ev, t: tt });
}
function newRec(start) { return { start, events: [], inst: S.inst, chords: S.chords }; }
function onRecBtn() {
  if (!micOn && !L.rec) { startAudio(true).then(ok => ok && micOn && onRecBtn()); return; }
  if (L.rec) { finishRec(true); return; }
  if (!micOn) toast('Tip: start the mic to record your voice.');
  const now = ac.currentTime, len = loopLen();
  if (!L.playing) {
    const beat = 60 / S.bpm, start = now + 0.12 + (S.countIn ? 4 * beat : 0);
    L.origin = start; L.playing = true; L.schedTo = now; L.clickTo = S.countIn ? start - 4 * beat : start; L.countEnd = start;
    L.rec = newRec(start); startTimer(); setTimeout(renderLayers, 0);
  } else if (len) {
    let k = Math.ceil((now - L.origin) / len); if (L.origin + k * len - now < 0.12) k++;
    L.rec = newRec(L.origin + k * len); setTimeout(renderLayers, 0);
  } else { // Song mode: hum freely. If there's already a take, it plays along so you can add a part over it.
    const start = now + 0.08;
    if (L.layers.length) { L.origin = start; L.schedTo = now; L.clickTo = start; L.countEnd = start; for (const l of L.layers) if (l.free) l.playStart = start; L.playing = true; startTimer(); }
    L.rec = newRec(start); L.playFrom = start; if (!L.timer) { L.origin = start; L.clickTo = start; L.countEnd = start; L.playing = true; startTimer(); }
  }
  renderTop(); renderLayers();
}
function finishRec(manual) {
  const r = L.rec; if (!r) return; L.rec = null; const len = loopLen();
  const evs = r.events; if (!evs.some(e => e.type === 'on' || e.type === 'trig')) { if (manual || len) toast(micOn ? 'Nothing was recorded. Hum a bit louder or closer to the mic.' : 'Start the mic first, then record.'); renderTop(); renderLayers(); if (!len) stopLoop(); return; }
  const end = len || Math.max(0.5, (ac.currentTime - r.start));
  const open = new Set(); for (const e of evs) { if (e.type === 'on') open.add(e.n); else if (e.type === 'off') open.delete(e.n); }
  for (const n of open) evs.push({ type: 'off', n, t: end - 0.003 });
  if (S.quant && len) quantize(evs, len);
  evs.sort((a, b) => a.t - b.t || (a.type === 'off' ? -1 : 1));
  const hasNotes = evs.some(e => e.type === 'on'), hasDrums = evs.some(e => e.type === 'trig');
  const info = HBSound.byKey[r.inst];
  if (!len && !L.layers.length) { // first song take: find its tempo so Autotune and the band line up with how you hummed
    const tp = HBBand.detectTempo(evs.filter(e => e.type === 'on' || e.type === 'trig').map(e => e.t));
    L.song = tp && tp.fit > 0.55 ? tp : { bpm: S.bpm, phase: 0, fit: 0 }; if (tp && tp.fit > 0.55) { S.bpm = tp.bpm; save(); applySound(); }
  }
  const layer = { id: L.nextId++, raw: evs, events: evs, chords: r.chords, inst: r.inst, len: end, free: !len, from: len ? r.start + len : Infinity, muted: false,
    name: hasNotes && hasDrums ? info.label + ' + drums' : hasNotes ? info.label : 'Drums', color: hasNotes ? '#3fe0c5' : '#ff6b4a', player: HBSound.createPlayer() };
  layer.player.set(r.inst); layer.player.poly = r.chords || !info.mono;
  L.layers.push(layer); tuneLayer(layer);
  if (hasNotes && listeningForKey()) { const k = HBBand.detectKey(notesOf(layer)); lockKey(k.key, k.minor, 'from your melody'); }
  renderLayers(); renderTop();
  if (!len) { stopLoop(); setTimeout(() => { onPlayBtn(); toast(S.autotune ? 'Here it is with Autotune ✨  Flip the switch to hear your raw take.' : 'Playing back your take.', 3500); }, 150); }
}
function tuneLayer(l) { // the Autotune switch: play/export the polished version, keep the raw take for Off
  if (!l.raw || l.band) return;
  if (!S.autotune) { l.events = l.raw; return; }
  const info = HBSound.byKey[l.inst] || {}, len = l.free ? null : loopLen(), sg = L.song || { phase: 0, fit: 1 };
  l.events = HBBand.polish(l.raw, { len, bpm: S.bpm, key: S.key, scale: SCALES[S.scale], strength: S.tuneStrength, legato: !!info.mono && !l.chords, melody: !l.chords,
    offset: l.free ? sg.phase : 0, timing: l.free && sg.fit <= 0.55 ? 0 : 1 });
}
function setAutotune(on) {
  S.autotune = on; save(); for (const l of L.layers) { l.player.allOff(); tuneLayer(l); } applyStudio(); renderTop();
  toast(on ? 'Autotune on: notes snapped to the key and the beat, blips cleaned up, studio sound' : 'Autotune off: your raw take', 2600);
}
function quantize(evs, len) { // snap note starts and hits to 1/16, keep note lengths
  const g = 60 / S.bpm / 4, shift = new Map();
  for (const e of evs) { if (e.type === 'on' || e.type === 'trig') { const q = (Math.round(e.t / g) * g) % len; if (e.type === 'on') shift.set(e.n, q - e.t); e.t = q; } else if (e.type === 'off' && shift.has(e.n)) { e.t = clamp(e.t + shift.get(e.n), 0, len - 0.002); shift.delete(e.n); } }
}
function startTimer() { stopTimer(); L.timer = setInterval(tick, 25); tick(); }
function stopTimer() { clearInterval(L.timer); L.timer = null; }
function click(t, acc) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = acc ? 1760 : 1100; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(acc ? 0.3 : 0.16, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.05); }
function tick() {
  if (!ac || !L.playing) return;
  const now = ac.currentTime, ahead = now + 0.14, len = loopLen(), beat = 60 / S.bpm;
  if (L.rec && len && now >= L.rec.start + len) finishRec(false);
  // metronome + count-in
  while (L.clickTo < ahead) { const inCount = L.clickTo < L.countEnd - 1e-4; if (S.metro || inCount) { const bi = Math.round((L.clickTo - L.origin) / beat); click(L.clickTo, ((bi % 4) + 4) % 4 === 0); } L.clickTo += beat; }
  const from = L.schedTo, to = ahead;
  for (const l of L.layers) {
    if (l.muted) continue;
    if (l.free) { if (!l.playStart) continue; for (const e of l.events) { const at = l.playStart + e.t; if (at >= from && at < to) play(l, e, at); } continue; }
    if (!len) continue;
    const c0 = Math.floor((from - L.origin) / len), c1 = Math.floor((to - L.origin) / len);
    for (let c = Math.max(0, c0); c <= c1; c++) { const cs = L.origin + c * len; if (cs + 1e-4 < l.from) continue;
      for (const e of l.events) { const at = cs + e.t; if (at >= from && at < to) play(l, e, at); } }
  }
  L.schedTo = to;
  if (L.layers.length && L.layers.every(l => l.free) && !L.rec) { const endAt = Math.max(...L.layers.map(l => (l.playStart || 0) + l.len)); if (now > endAt + 0.3) { L.playing = false; stopTimer(); renderTop(); } }
}
function play(l, e, at) {
  if (e.type === 'trig') { const p = S.pads[e.pad]; if (!p) return; if (S.internal) node.port.postMessage({ type: 'drum', slot: p.slot, vel: e.vel, when: at }); midi([0x90 | (S.drumCh - 1), p.note, e.vel], at); midi([0x80 | (S.drumCh - 1), p.note, 0], at + 0.06); setTimeout(() => { padHit[e.pad] = performance.now(); padVel[e.pad] = e.vel; }, (at - ac.currentTime) * 1000); }
  else if (e.type === 'drum') { if (S.internal) node.port.postMessage({ type: 'drum', slot: e.slot, vel: e.vel, when: at }); const gm = GMN[e.slot] || 36; midi([0x90 | (S.drumCh - 1), gm, e.vel], at); midi([0x80 | (S.drumCh - 1), gm, 0], at + 0.06); }
  else if (e.type === 'on') { if (S.internal) l.player.noteOn(e.n, e.vel, at, !!e.lg); midi([0x90 | (S.pitchCh - 1), e.n, e.vel], at); }
  else if (e.type === 'off') { if (S.internal) l.player.noteOff(e.n, at, !!e.lg); midi([0x80 | (S.pitchCh - 1), e.n, 0], at); }
  else if (e.type === 'bend') { setTimeout(() => l.player.bend(e.s), Math.max(0, (at - ac.currentTime) * 1000)); }
}
function onPlayBtn() {
  if (!ac) { startAudio(false).then(ok => ok && onPlayBtn()); return; }
  if (L.playing) { stopLoop(); return; }
  if (!L.layers.length) { toast('Nothing to play yet. Tap ● to record.'); return; }
  const now = ac.currentTime + 0.06; L.origin = now; L.schedTo = now - 0.001; L.clickTo = now; L.countEnd = now; L.playing = true; L.playFrom = now;
  for (const l of L.layers) { if (l.free) l.playStart = now; else l.from = now; }
  startTimer(); renderTop();
}
function stopLoop() { if (L.rec) finishRec(false); L.playing = false; stopTimer(); if (node) node.port.postMessage({ type: 'stopSched' }); for (const l of L.layers) l.player.allOff(); renderTop(); }


/* ================= band: chords, bass and drums written for your melody ================= */
const PARTCOL = { chords: '#7aa2ff', bass: '#3fc6e0', drums: '#ff6b4a' };
function notesOf(l) { const out = [], on = new Map(); for (const e of l.events) { if (e.type === 'on') on.set(e.n, e); else if (e.type === 'off' && on.has(e.n)) { const s = on.get(e.n); on.delete(e.n); out.push({ n: e.n, t: s.t, d: Math.max(0.03, e.t - s.t) }); } } return out; }
function melodyNotes() { return L.layers.filter(l => !l.band && !l.free).flatMap(notesOf); }
let bandParts = { chords: true, bass: true, drums: true }, lastBand = null;
function openBand(beatOnly) {
  const hasDrums = L.layers.some(l => l.events.some(e => e.type === 'trig' || e.type === 'drum'));
  bandParts = beatOnly ? { chords: false, bass: false, drums: true } : { chords: true, bass: true, drums: !hasDrums };
  openSheet('band', beatOnly);
}
async function makeBand() {
  if (!ac) { if (!(await startAudio(false))) return; }
  const songMode = S.bars === 'free' && L.layers.some(l => l.free && !l.band);
  if (S.bars === 'free' && !songMode) { S.bars = 2; renderTop(); }
  const st = HBBand.STYLES[S.bandStyle], fresh = !L.layers.length;
  if (fresh || (!songMode && !L.layers.some(l => !l.band))) setBpm(st.bpm);
  const mel = songMode ? L.layers.filter(l => l.free && !l.band).flatMap(notesOf).map(n => ({ ...n, t: n.t - L.song.phase })).filter(n => n.t > -0.1) : melodyNotes(); let key = S.key, minor = HBBand.MINORISH.includes(S.scale);
  if (mel.length && listeningForKey()) { const k = HBBand.detectKey(mel); key = k.key; minor = k.minor; lockKey(key, minor, 'from your melody'); }
  const songLen = songMode ? Math.max(...L.layers.filter(l => l.free && !l.band).map(l => l.len)) : 0, barLen = 4 * 60 / S.bpm;
  const bars = songMode ? Math.max(1, Math.ceil((songLen - L.song.phase - 0.05) / barLen)) : S.bars;
  const gen = HBBand.generate({ melody: mel, key, minor, bpm: S.bpm, bars, style: S.bandStyle, parts: bandParts });
  if (songMode) for (const g of gen.layers) for (const e of g.events) e.t += L.song.phase;
  // replace earlier band parts of the same kind
  for (const part of Object.keys(bandParts)) if (bandParts[part]) for (const l of L.layers.filter(x => x.band === part)) { l.player.allOff(); L.layers.splice(L.layers.indexOf(l), 1); }
  const now = ac.currentTime;
  if (songMode) {
    for (const g of gen.layers) { const player = HBSound.createPlayer(); if (g.inst) { await player.set(g.inst); player.poly = true; }
      L.layers.push({ id: L.nextId++, events: g.events, inst: g.inst || S.inst, len: L.song.phase + bars * barLen, free: true, muted: false, band: g.part, name: `${st.label} ${g.name.toLowerCase()}`, color: PARTCOL[g.part], player }); }
    lastBand = gen; renderLayers(); stopLoop(); onPlayBtn(); if (sheetKind === 'band') renderSheet();
    toast(gen.layers.some(l => l.part === 'chords') ? `Chords: ${gen.chords.join(' – ')}` : `${st.label} beat added`, 3500); return;
  }
  if (!L.playing) { L.origin = now + 0.08; L.schedTo = now; L.clickTo = L.origin; L.countEnd = L.origin; L.playing = true; for (const l of L.layers) if (!l.free) l.from = L.origin; startTimer(); }
  for (const g of gen.layers) {
    const player = HBSound.createPlayer(); if (g.inst) { await player.set(g.inst); player.poly = true; }
    L.layers.push({ id: L.nextId++, events: g.events, inst: g.inst || S.inst, len: loopLen(), free: false, from: now, muted: false, band: g.part, name: `${st.label} ${g.name.toLowerCase()}`, color: PARTCOL[g.part], player });
  }
  lastBand = gen; renderLayers(); renderTop(); if (sheetKind === 'band') renderSheet();
  toast(gen.layers.some(l => l.part === 'chords') ? `Chords: ${gen.chords.join(' – ')}` : `${st.label} beat added`, 3500);
}

/* ================= MIDI file export ================= */
function buildMidi() {
  const PPQ = 480, tps = S.bpm * PPQ / 60, vlq = n => { const b = [n & 127]; while (n >>= 7) b.unshift((n & 127) | 128); return b; }, str = s => [...s].map(c => c.charCodeAt(0) & 127);
  const trk = b => [...str('MTrk'), (b.length >>> 24) & 255, (b.length >> 16) & 255, (b.length >> 8) & 255, b.length & 255, ...b];
  const us = Math.round(60000000 / S.bpm), tracks = [[0, 0xFF, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255, 0, 0xFF, 0x58, 4, 4, 2, 24, 8, 0, 0xFF, 0x2F, 0]];
  for (const l of L.layers) {
    if (l.muted) continue;
    // clean-up: drop blips shorter than 30 ms
    const opens = new Map(), drop = new Set(); l.events.forEach((e, i) => { if (e.type === 'on') opens.set(e.n, i); else if (e.type === 'off' && opens.has(e.n)) { const j = opens.get(e.n); if (e.t - l.events[j].t < 0.03) { drop.add(i); drop.add(j); } opens.delete(e.n); } });
    const notes = [], drums = [];
    l.events.forEach((e, i) => { if (drop.has(i)) return; const tk = Math.max(0, Math.round(e.t * tps)); if (e.type === 'trig' || e.type === 'drum') { const nn = e.type === 'drum' ? GMN[e.slot] || 36 : S.pads[e.pad].note; drums.push([tk, 0x90 | (S.drumCh - 1), nn, e.vel], [tk + 60, 0x80 | (S.drumCh - 1), nn, 0]); }
      else if (e.type === 'on') notes.push([tk, 0x90 | (S.pitchCh - 1), e.n, e.vel]); else if (e.type === 'off') notes.push([tk, 0x80 | (S.pitchCh - 1), e.n, 0]);
      else if (e.type === 'bend') { const v = clamp(Math.round(8192 + e.s / S.bendRange * 8191), 0, 16383); notes.push([tk, 0xE0 | (S.pitchCh - 1), v & 127, v >> 7]); } });
    for (const [list, nm] of [[notes, l.name], [drums, 'Drums']]) { if (!list.length) continue; list.sort((a, b) => a[0] - b[0] || ((a[1] & 0xF0) === 0x80 ? -1 : 1));
      const out = [0, 0xFF, 0x03, ...vlq(str(nm).length), ...str(nm)]; let last = 0; for (const [tk, st, a, b] of list) { out.push(...vlq(tk - last), st, a, b); last = tk; } out.push(0, 0xFF, 0x2F, 0); tracks.push(out); }
  }
  const head = [...str('MThd'), 0, 0, 0, 6, 0, 1, 0, tracks.length, (PPQ >> 8) & 255, PPQ & 255];
  return new Uint8Array([...head, ...tracks.flatMap(trk)]);
}
async function shareOrDownload(blob, name) {
  try { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare && navigator.canShare({ files: [f] }) && navigator.maxTouchPoints > 1) { await navigator.share({ files: [f], title: name }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
}
function exportMidi() { if (!L.layers.length) { toast('Record something first.'); return; } shareOrDownload(new Blob([buildMidi()], { type: 'audio/midi' }), 'humbox-loop.mid'); }
let bouncing = false;
function bounce() {
  if (!L.layers.length) { toast('Record something first.'); return; } if (!recDest || !window.MediaRecorder) { toast('Audio recording is not supported in this browser.'); return; } if (bouncing) return;
  if (!L.playing) onPlayBtn();
  const len = loopLen(), now = ac.currentTime; let start = now, dur;
  if (len) { let k = Math.ceil((now - L.origin) / len); if (L.origin + k * len - now < 0.05) k++; start = L.origin + k * len; dur = len * (len < 4 ? 2 : 1); } else { dur = Math.max(...L.layers.map(l => l.len)) + 0.5; }
  bouncing = true; toast(len ? 'Recording audio from the next loop…' : 'Recording audio…', 2000);
  setTimeout(() => { const chunks = [], mr = new MediaRecorder(recDest.stream); mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    mr.onstop = () => { bouncing = false; const type = mr.mimeType || 'audio/webm', blob = new Blob(chunks, { type }); shareOrDownload(blob, 'humbox-loop.' + (type.includes('mp4') ? 'm4a' : 'webm')); };
    mr.start(); setTimeout(() => mr.stop(), (dur + 1.2) * 1000); }, Math.max(0, (start - now) * 1000));
}

/* ================= key detection ================= */
let keyDet = false, keyHist = new Float32Array(12), keyTimer = null;
const KMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KMIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
function corr(a, b) { const ma = a.reduce((x, y) => x + y) / 12, mb = b.reduce((x, y) => x + y) / 12; let n = 0, da = 0, db = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db || 1); }
function toggleKeyDetect() {
  if (!keyDet) { if (!micOn) { toast('Start the mic first.'); return; } keyHist.fill(0); keyDet = true; renderPitch(); toast('Hum or sing your melody… tap again when done (or wait 10 s).'); keyTimer = setTimeout(() => keyDet && toggleKeyDetect(), 10000); return; }
  keyDet = false; clearTimeout(keyTimer); renderPitch();
  if (keyHist.reduce((a, c) => a + c) < 40) { toast('Not enough singing heard. Try again.'); return; }
  let best = [-2, 0, 'Major']; for (let k = 0; k < 12; k++) { const r = [...keyHist.slice(k), ...keyHist.slice(0, k)], cM = corr(r, KMAJ), cm = corr(r, KMIN); if (cM > best[0]) best = [cM, k, 'Major']; if (cm > best[0]) best = [cm, k, 'Minor']; }
  S.autoKey = true; lockKey(best[1], best[2] === 'Minor');
}

/* ================= rendering ================= */
const rollNotes = [], rollHits = [];
function rollAdd(n) { rollNotes.push(n); if (rollNotes.length > 400) rollNotes.shift(); }
function rollEnd(root, at) { for (let i = rollNotes.length - 1; i >= 0; i--) if (rollNotes[i].n === root && rollNotes[i].off == null) { rollNotes[i].off = at; break; } }
function rollHit(pad, at) { rollHits.push({ pad, at }); if (rollHits.length > 400) rollHits.shift(); }
function renderTop() {
  $('#micBtn').classList.toggle('live', micOn); $('#micTxt').textContent = micOn ? 'Listening' : 'Start'; $('#micIco').innerHTML = ICON.mic;
  for (const [id, on] of [['#trigTgl', S.trigOn], ['#pitchTgl', S.pitchOn]]) { $(id).classList.toggle('on', on); $(id).setAttribute('aria-pressed', on); }
  $('#bpmBtn').textContent = S.bpm + ' BPM'; $('#metroBtn').innerHTML = ICON.metro; $('#metroBtn').classList.toggle('on-acc', S.metro);
  $('#playBtn').innerHTML = L.playing ? ICON.stop : ICON.play; $('#setBtn').innerHTML = ICON.gear;
  const r = $('#recBtn'); r.classList.toggle('on', !!L.rec && ac && ac.currentTime >= L.rec.start); r.classList.toggle('wait', !!L.rec && !(ac && ac.currentTime >= L.rec.start));
  const at = $('#tuneBtn'); if (at) { at.classList.toggle('on', S.autotune); at.setAttribute('aria-pressed', S.autotune); at.querySelector('span').textContent = S.autotune ? 'On' : 'Off'; }
  $('#undoBtn').disabled = !L.layers.length;
  $('#barsSeg').innerHTML = `<button data-b="free" class="${S.bars === 'free' ? 'sel' : ''}" title="Hum a whole song freely">Song</button><button data-b="${S.bars === 'free' ? 2 : S.bars}" class="${S.bars !== 'free' ? 'sel' : ''}" title="Build a repeating loop">Loop</button>`
    + (S.bars !== 'free' ? [1, 2, 4, 8].map(n => `<button data-b="${n}" class="bars ${S.bars === n ? 'sel2' : ''}" title="${n} bar loop">${n}</button>`).join('') : '');
}
function renderPads() {
  $('#pads').innerHTML = S.pads.map((p, i) => { const n = TS[i].length, cls = ['pad', editPads ? 'edit' : '', training && training.pad === i ? 'hit' : ''].join(' ');
    return `<button class="${cls}" data-p="${i}"><span class="dots">${Array.from({ length: 6 }, (_, k) => `<i class="${k < Math.ceil(n / 2) ? 'f' : ''}"></i>`).join('')}</span><b>${esc(p.name)}</b><small>${SLOTS[p.slot] || '—'}</small><span class="vel"><i></i></span></button>`; }).join('');
  const any = TS.slice(0, 8).some(a => a.length), w = evalWarnings();
  $('#trigHint').innerHTML = training ? `<b style="color:var(--trig)">Listening for ${training.pad === 8 ? 'singing' : esc(S.pads[training.pad].name)}…</b> ${training.got}/${training.need}` :
    !S.trigOn ? 'Beatbox drums are off. Tap <b>Drums</b> at the top to turn them on. Can\'t beatbox? Use <b>Add beat</b> below.' : w.length ? '⚠ ' + esc(w[0]) : any ? (editPads ? 'Tap a pad to edit or retrain it.' : '') : 'Works right away for kick, snare and hat. Tap <b>Train</b> to teach it your own sounds.';
  $('#editPadsBtn').classList.toggle('on-acc', editPads); $('#editPadsBtn').textContent = editPads ? 'Done' : 'Train';
  $('#kitBtn').textContent = S.kit;
}
const DECAYS = ['piano', 'epiano', 'marimba', 'vibes', 'kalimba', 'guitar', 'pluck', 'bell', 'b808'];
function renderInst() { const i = HBSound.byKey[S.inst]; $('#instName').textContent = i.label; $('#instIco').innerHTML = ICON[i.group] || ''; $('#instSub').textContent = (DECAYS.includes(i.key) ? 'Fades out like the real thing' : 'Holds as long as you hum') + ' · tap to change'; }
function renderPitch() {
  $('#keyBtn').textContent = listeningForKey() ? 'Key: listening…' : (S.autoKey ? 'Auto · ' : '') + `${NN[S.key]} ${S.scale}`; $('#octTxt').textContent = 'Oct ' + (S.octave > 0 ? '+' : '') + S.octave;
  $('#chordBtn').textContent = S.chords ? 'Chords: ' + ({ triad: 'triads', seventh: '7ths', add9: 'add9', sus2: 'sus2', sus4: 'sus4', power: 'power', octave: 'octaves' }[S.chordType]) : 'Chords off'; $('#chordBtn').classList.toggle('on-acc', S.chords);
  $('#bendBtn').textContent = { off: 'Bend off', intelli: 'IntelliBend', tru: 'TruBend' }[S.bend]; $('#bendBtn').classList.toggle('on-acc', S.bend !== 'off');
  $('#detectBtn').textContent = keyDet ? 'Listening… tap to set key' : 'Detect key'; $('#detectBtn').classList.toggle('on-acc', keyDet);
}
function renderMeters() { $('#meters').innerHTML = TRACK.map(([l, d], i) => `<button class="meter ${S.cc[i].on ? '' : 'off'}" data-m="${i}" aria-label="${l} ${d}"><span class="bar"><i id="mb${i}"></i></span><b>${l}</b><small>CC ${S.cc[i].num}</small></button>`).join(''); }
function renderLayers() {
  const el = $('#lanes');
  if (!L.layers.length && !L.rec) { el.innerHTML = `<div class="empty"><button class="bigrec" data-act2="rec" aria-label="Record">●</button><div><b>${S.bars === 'free' ? 'Hum a song' : 'Record a loop'}</b><span>${S.bars === 'free' ? 'Tap record, hum or sing your tune, then tap stop. You\'ll hear it back on a real instrument with Autotune.' : 'Tap record and hum or beatbox. The loop repeats so you can add more on top.'}</span></div></div>`; $('#undoBtn').disabled = true; return; }
  const lab = l => l.band ? 'Band' : l.free ? 'Song take' : 'Loop';
  el.innerHTML = L.layers.map(l => `<div class="lane ${l.muted ? 'muted' : ''}"><div class="lh"><i style="background:${l.color}"></i><div class="ln"><b>${esc(l.name)}</b><small>${lab(l)}${l.inst && l.events.some(e => e.type === 'on') ? ' · ' + esc((HBSound.byKey[l.inst] || {}).label || '') : ''}</small></div><button class="mini ${l.muted ? 'act' : ''}" data-mute="${l.id}" title="Mute" aria-label="Mute">M</button><button class="mini" data-del="${l.id}" title="Delete" aria-label="Delete">✕</button></div><canvas class="lc" data-lc="${l.id}"></canvas></div>`).join('')
    + (L.rec ? `<div class="lane recl"><div class="lh"><i style="background:var(--rec)"></i><div class="ln"><b>Recording…</b><small>${esc(HBSound.byKey[S.inst].label)}</small></div></div><canvas class="lc" data-lc="rec"></canvas></div>` : '');
  $('#undoBtn').disabled = !L.layers.length;
}
function songLen() { const fl = L.layers.filter(l => l.free).map(l => l.len); let n = fl.length ? Math.max(...fl) : 0; if (L.rec && ac && S.bars === 'free') n = Math.max(n, ac.currentTime - L.rec.start); return n; }
function playPos(len) { if (!ac || !L.playing) return -1; const now = ac.currentTime; if (loopLen()) return ((now - L.origin) % len + len) % len; return L.rec && !L.layers.length ? now - L.rec.start : now - (L.playFrom || L.origin); }
function drawLanes() {
  const len = loopLen() || songLen(); if (!len) return; const beat = 60 / S.bpm, off = !loopLen() && L.song ? L.song.phase : 0, now = ac ? ac.currentTime : 0;
  for (const c of document.querySelectorAll('canvas.lc')) {
    const g = c._g || (c._g = c.getContext('2d')), [W, H] = fit(c, g); g.clearRect(0, 0, W, H);
    const id = c.dataset.lc, l = id === 'rec' ? null : L.layers.find(x => x.id === +id); if (id !== 'rec' && !l) continue;
    const evs = id === 'rec' ? (L.rec ? L.rec.events : []) : l.events, base = id === 'rec' && L.rec && !loopLen() ? L.rec.start - (L.playFrom || L.rec.start) : 0;
    for (let b = 0; off + b * beat < len; b++) { g.fillStyle = b % 4 ? '#ffffff08' : '#ffffff16'; g.fillRect((off + b * beat) / len * W, 0, 1, H); }
    const ns = evs.filter(e => e.type === 'on').map(e => e.n), lo = ns.length ? Math.min(...ns) - 1 : 54, hi = ns.length ? Math.max(...ns) + 1 : 70, span = Math.max(10, hi - lo);
    const col = l ? l.color : '#ffcf5a', on = new Map(), y = n => H - 6 - (n - lo) / span * (H - 12), X = t => (base + t) / len * W;
    for (const e of evs) {
      if (e.type === 'on') on.set(e.n, e.t);
      else if (e.type === 'off' && on.has(e.n)) { const st = on.get(e.n); on.delete(e.n); g.fillStyle = col; g.fillRect(X(st), y(e.n) - 2.5, Math.max(2, X(e.t) - X(st)), 5); }
      else if (e.type === 'trig' || e.type === 'drum') { const ln = e.type === 'drum' ? ({ kick: 0, snare: 1, clap: 1, hhc: 2, hho: 3, shaker: 3 }[e.slot] ?? 2) : e.pad % 4; g.fillStyle = '#ff6b4a'; g.fillRect(X(e.t) - 1, 5 + ln * (H - 10) / 4, 2.5, (H - 10) / 4 - 2); }
    }
    if (id === 'rec' && L.rec) for (const [n, st] of on) { g.fillStyle = col; g.fillRect(X(st), y(n) - 2.5, Math.max(2, X(now - L.rec.start) - X(st)), 5); }
    const ph = playPos(len); if (ph >= 0 && ph <= len) { g.fillStyle = L.rec ? '#ff4d5e' : '#ffffffcc'; g.fillRect(ph / len * W, 0, 1.5, H); }
  }
}
const wheel = $('#wheelC'), wc = wheel.getContext('2d'), roll = $('#roll'), rc = roll.getContext('2d');
function fit(c, g) { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1; if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); } g.setTransform(d, 0, 0, d, 0, 0); return [r.width, r.height]; }
function drawWheel() {
  const [W, H] = fit(wheel, wc), cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 4, ri = R * 0.6; wc.clearRect(0, 0, W, H);
  const sc = listeningForKey() ? CHROM : SCALES[S.scale], act = UI.note >= 0 ? ((UI.note % 12) + 12) % 12 : -1;
  for (let i = 0; i < 12; i++) {
    const pc = (S.key + i) % 12, inS = sc.includes(i), muted = S.mute.includes(pc), a0 = -Math.PI / 2 + (i - .47) * Math.PI / 6, a1 = -Math.PI / 2 + (i + .47) * Math.PI / 6;
    wc.beginPath(); wc.arc(cx, cy, R, a0, a1); wc.arc(cx, cy, ri, a1, a0, true); wc.closePath();
    wc.fillStyle = pc === act ? '#3fe0c5' : inS && !muted ? '#2a303e' : '#191c24'; wc.fill();
    if (i === 0) { wc.strokeStyle = '#3fe0c588'; wc.lineWidth = 1.5; wc.stroke(); }
    const am = -Math.PI / 2 + i * Math.PI / 6, rm = (R + ri) / 2; wc.fillStyle = pc === act ? '#04201c' : inS && !muted ? '#eef0f5' : '#4a5063';
    wc.font = `${inS ? 650 : 400} ${Math.max(12, R * .085)}px Inter,-apple-system,system-ui,sans-serif`; wc.textAlign = 'center'; wc.textBaseline = 'middle'; wc.fillText(NN[pc], cx + Math.cos(am) * rm, cy + Math.sin(am) * rm);
    if (muted && inS) { wc.strokeStyle = '#ff6b4a99'; wc.lineWidth = 2; const x = cx + Math.cos(am) * rm, y = cy + Math.sin(am) * rm; wc.beginPath(); wc.moveTo(x - 9, y + 9); wc.lineTo(x + 9, y - 9); wc.stroke(); }
  }
  if (UI.mf != null && S.pitchOn) { const pcf = ((((UI.mf) - S.key) % 12) + 12) % 12, a = -Math.PI / 2 + pcf * Math.PI / 6; wc.strokeStyle = '#ff6b4a'; wc.lineWidth = 3; wc.lineCap = 'round'; wc.beginPath(); wc.moveTo(cx + Math.cos(a) * ri * .86, cy + Math.sin(a) * ri * .86); wc.lineTo(cx + Math.cos(a) * (R + 2), cy + Math.sin(a) * (R + 2)); wc.stroke(); }
  wc.textAlign = 'center'; wc.textBaseline = 'middle'; wc.fillStyle = '#eef0f5'; wc.font = `750 ${R * .26}px -apple-system,system-ui,sans-serif`;
  const label = UI.note >= 0 ? NN[((UI.note % 12) + 12) % 12] + (Math.floor(UI.note / 12) - 1) : !micOn ? '' : S.pitchOn ? '—' : 'off';
  wc.fillText(label, cx, cy - R * .07);
  wc.font = `${Math.max(12, R * .075)}px -apple-system,system-ui,sans-serif`; wc.fillStyle = '#9198ab';
  const sub = !micOn ? 'Tap Start' : UI.mf != null ? `${UI.f.toFixed(0)} Hz · ${((UI.mf - Math.round(UI.mf)) * 100).toFixed(0)}¢` : S.chords && live.size ? (live.get(liveNote) || []).length + ' notes' : 'Hum or sing';
  wc.fillText(sub, cx, cy + R * .15);
}
function drawRoll() { // "Now": the last few seconds of what you're humming or beatboxing
  const [W, H] = fit(roll, rc); rc.clearRect(0, 0, W, H); const win = 6;
  if (!ac) { rc.fillStyle = '#5d6478'; rc.font = '13px Inter,system-ui'; rc.fillText('Your notes appear here as you hum.', 10, H / 2 + 4); return; }
  const now = ac.currentTime, t0 = now - win, x = t => (t - t0) / win * W;
  const vis = rollNotes.filter(n => (n.off ?? now) > t0), ns = vis.map(n => n.n), lo = ns.length ? Math.min(...ns) - 2 : 52, hi = ns.length ? Math.max(...ns) + 2 : 72, span = Math.max(12, hi - lo), y = n => H - 4 - (n - lo) / span * (H - 8);
  rc.fillStyle = '#3fe0c5'; for (const n of vis) { const s0 = Math.max(n.on, t0), e = n.off ?? now; rc.fillRect(x(s0), y(n.n) - 2.5, Math.max(2, x(e) - x(s0)), 5); }
  rc.fillStyle = '#ff6b4a'; for (const h of rollHits) if (h.at > t0) rc.fillRect(x(h.at) - 1, 3, 2.5, H - 6);
  if (!vis.length && !rollHits.some(h => h.at > t0)) { rc.fillStyle = '#5d6478'; rc.font = '12px Inter,system-ui'; rc.fillText(micOn ? 'Listening… hum or sing' : 'Tap Start to use your mic', 10, H / 2 + 4); }
}
function frame() {
  const now = performance.now(), l = clamp((UI.lvl + 80) / 80, 0, 1);
  $('#micLvl').style.setProperty('--l', (micOn ? l * 100 : 0) + '%');
  document.querySelectorAll('.pad').forEach((p, i) => { const hit = now - padHit[i] < 120; p.classList.toggle('hit', hit || (training && training.pad === i)); const v = p.querySelector('.vel i'); if (v) v.style.width = (now - padHit[i] < 600 ? padVel[i] / 127 * 100 : 0) + '%'; });
  for (let i = 0; i < 5; i++) { const b = document.getElementById('mb' + i); if (b) b.style.height = (UI.cc[i] * 100) + '%'; }
  if (L.rec) { const r = $('#recBtn'), on = ac && ac.currentTime >= L.rec.start; r.classList.toggle('on', on); r.classList.toggle('wait', !on); }
  const wl = document.getElementById('wlvl'); if (wl) wl.style.width = clamp(((UI.pk ?? UI.lvl) + 80) / 80 * 100, 0, 100) + '%'; const wh = document.getElementById('whint'); if (wh) { const t = hintText(); if (wh.textContent !== t) wh.textContent = t; }
  const ck = $('#clock'); if (ck) { const len = loopLen(); let txt; if (len && L.playing) { const pp = playPos(len), bt = 60 / S.bpm, b = Math.floor(pp / bt); txt = `${Math.floor(b / 4) + 1}.${b % 4 + 1}`; } else { const t = L.playing ? Math.max(0, playPos(songLen() || 1)) : 0; txt = `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`; } if (ck.textContent !== txt) ck.textContent = txt; ck.classList.toggle('live', !!L.rec); }
  drawWheel(); drawRoll(); drawLanes(); requestAnimationFrame(frame);
}

/* ================= sheets ================= */
const sheet = $('#sheet'), card = $('#card'); let sheetKind = null, sheetArg = null;
function openSheet(kind, arg) { sheetKind = kind; sheetArg = arg; sheet.hidden = false; renderSheet(); }
function closeSheet() { if (training && sheetKind !== 'wizard') stopTrain(); sheetKind = null; sheet.hidden = true; card.innerHTML = ''; }
sheet.addEventListener('click', e => { if (e.target === sheet && sheetKind !== 'wizard') closeSheet(); });
const head = (title, sub) => `<div class="sh-head"><h3>${title}</h3><button data-act="close" class="icon" aria-label="Close">✕</button></div>${sub ? `<p>${sub}</p>` : ''}`;
const sw = (k, on) => `<button class="switch ${on ? 'on' : ''}" data-sw="${k}" role="switch" aria-checked="${!!on}"></button>`;
const range = (k, label, min, max, step, val, fmt) => `<div class="row"><label for="r_${k}">${label}</label><input type="range" id="r_${k}" data-r="${k}" min="${min}" max="${max}" step="${step}" value="${val}"><span class="v" id="v_${k}">${fmt ? fmt(val) : val}</span></div>`;
const FMT = { gate: v => v + ' dB', gain: v => (+v).toFixed(1) + '×', pct: v => Math.round(v * 100) + '%', ms: v => v + ' ms', clar: v => Math.round((1 - (v - .55) / .4) * 100) + '%' };
function renderSheet() {
  const k = sheetKind; if (!k) return; let h = '';
  if (k === 'inst') {
    const groups = [...new Set(HBSound.INST.map(i => i.group))];
    h = head('Instrument', 'Real sampled instruments and synths. Wind and bass sounds glide smoothly between notes as you sing.') + groups.map(g => `<h4>${g}</h4><div class="grid">${HBSound.INST.filter(i => i.group === g).map(i => `<button class="opt ${S.inst === i.key ? 'sel' : ''}" data-inst="${i.key}"><b>${i.label}</b><small>${DECAYS.includes(i.key) ? 'Fades out' : 'Holds notes'}${i.mono ? ' · glides' : ''}</small></button>`).join('')}</div>`).join('');
  } else if (k === 'kit') {
    h = head('Drum kit', 'Classic drum machines. Your trained sounds stay the same when you switch.') + `<div class="grid">${KITS.map(n => `<button class="opt trig ${S.kit === n ? 'sel' : ''}" data-kit="${n}"><b>${n}</b><small>${KITDESC[n]}</small></button>`).join('')}</div>`;
  } else if (k === 'key') {
    h = head('Key & scale', 'Notes snap to this scale, which makes wobbly singing sound in tune. Tap notes on the wheel to mute them.') +
      `<div class="grid" style="grid-template-columns:1fr"><button class="opt ${S.autoKey ? 'sel' : ''}" data-act="autokey"><b>Auto: find my key</b><small>${S.autoKey ? (keyLock ? 'Found: ' + NN[S.key] + ' ' + S.scale.toLowerCase() + ' · tap to listen again' : 'Listening… just hum') : 'Best if you don\'t know music theory'}</small></button></div><h4>Or choose a key</h4><div class="grid" style="grid-template-columns:repeat(6,1fr)">${NN.map((n, i) => `<button class="opt ${S.key === i ? 'sel' : ''}" data-key="${i}" style="align-items:center"><b>${n}</b></button>`).join('')}</div>
      <h4>Scale</h4><div class="grid">${Object.keys(SCALES).map(s => `<button class="opt ${S.scale === s ? 'sel' : ''}" data-scale="${s}"><b>${s}</b></button>`).join('')}</div>
      <div class="btns"><button data-act="detect">Detect key from my voice</button></div>`;
  } else if (k === 'bpm') {
    h = head('Tempo') + `<div class="row"><label>Beats per minute</label><div class="step"><button data-bpm="-5">−5</button><button data-bpm="-1">−1</button><span style="font-size:22px;color:var(--ink);min-width:60px;text-align:center">${S.bpm}</span><button data-bpm="1">+1</button><button data-bpm="5">+5</button></div></div>
      <div class="btns"><button data-act="tap" style="flex:1;min-height:64px">Tap tempo</button></div>
      <div class="row"><label>Metronome</label>${sw('metro', S.metro)}</div><div class="row"><label>Count-in before recording</label>${sw('countIn', S.countIn)}</div>
      <div class="row"><label>Snap recordings to the beat (1/16)</label>${sw('quant', S.quant)}</div>`;
  } else if (k === 'pad') {
    const i = sheetArg, p = S.pads[i], n = TS[i].length, tr = training && training.pad === i, acc = lastEval && lastEval.per[i];
    h = head(esc(p.name)) + `<div class="row"><label>Name</label><input type="text" data-pn="${i}" value="${esc(p.name)}" maxlength="14" style="width:150px"></div>
      <h4>Train it with your voice</h4><p>Press record, then make ${SAY[p.slot] || 'your sound'} about 10 times with short gaps. Make them the way you'll really play them.</p>
      ${trainMeter()}<button class="big-rec ${tr ? 'on' : ''}" data-act="train">${tr ? 'Listening…<br>' + training.got + '/' + training.need : n ? 'Retrain' : 'Record'}</button>
      <div class="samples">${Array.from({ length: 12 }, (_, k) => `<i class="${k < (tr ? training.got : n) ? 'f' : ''}"></i>`).join('')}</div>
      <p style="text-align:center">${n ? `${n} samples saved` : 'Untrained'}${acc ? ` · recognised correctly ${Math.round(acc[0] / acc[1] * 100)}% of the time` : ''}</p>
      ${evalWarnings().filter(w => w.includes(p.name)).map(w => `<div class="warnbox">${esc(w)}</div>`).join('')}
      <div class="btns"><button data-act="addmore" ${n ? '' : 'disabled'}>Add more samples</button><button data-act="clearpad" class="danger" ${n ? '' : 'disabled'}>Clear samples</button></div>
      <h4>Sound</h4><div class="grid">${Object.entries(SLOTS).map(([s, l]) => `<button class="opt trig ${p.slot === s ? 'sel' : ''}" data-slot="${s}"><b>${l}</b></button>`).join('')}</div>
      <h4>MIDI</h4><div class="row"><label>MIDI note</label><input type="number" min="0" max="127" data-pnote="${i}" value="${p.note}"></div>
      <div class="row"><label>Fixed velocity (ignore how hard you hit)</label>${sw('fixedVel', p.fixedVel)}</div>`;
  } else if (k === 'settings') {
    h = head('Settings') +
      `<div class="row"><label><b>Pro mode</b><br><span class="small">MIDI out to a DAW, expression controls, pitch bend</span></label>${sw('pro', S.pro)}</div><h4>Microphone</h4>${range('gain', 'Mic boost', 0.5, 8, 0.1, S.gain, FMT.gain)}<div class="row"><label>Noise gate<br><span class="small">Automatic: follows your room's background noise</span></label><span class="v" id="nfv">${UI.nf != null ? 'room ' + Math.round(UI.nf) + ' dB' : ''}</span></div>
      ${range('gateOffset', 'Ignore background noise', 3, 15, 1, S.gateOffset, v => ({ 3: 'less', 15: 'more' }[v] || v + ' dB'))}
      ${range('monitor', 'Hear yourself (headphones only)', 0, 1, 0.01, S.monitor, FMT.pct)}
      <h4>Drums</h4>${range('sens', 'Hit sensitivity', 0, 1, 0.01, S.sens, FMT.pct)}
      <div class="row"><label>Speed vs accuracy</label><div class="seg">${[[8, 'Instant'], [12, 'Fast'], [17, 'Balanced'], [23, 'Accurate']].map(([w, l]) => `<button data-win="${w}" class="${S.win === w ? 'sel' : ''}">${l}</button>`).join('')}</div></div>
      ${range('strict', 'Ignore sounds that match no pad', 0, 1, 0.01, S.strict, FMT.pct)}${range('trigHold', 'Pause melody after a hit', 0, 300, 10, S.trigHold, FMT.ms)}
      <div class="row"><label>Train “singing” so it never sets off drums</label><button data-act="trainvoice">${TS[8].length ? 'Retrain (' + TS[8].length + ')' : 'Train'}</button></div>
      <h4>Melody</h4>${range('clar', 'Pick up soft or breathy notes', 0.55, 0.95, 0.01, S.clar, FMT.clar)}${range('stick', 'Stickiness (steadier notes)', 0, 1, 0.01, S.stick, FMT.pct)}
      ${range('release', 'Note release', 10, 200, 5, S.release, FMT.ms)}
      <div class="row"><label>New note on each syllable</label>${sw('retrig', S.retrig)}</div>
      ${S.pro ? `<div class="row"><label>Pitch bend</label><div class="seg">${[['off', 'Off'], ['intelli', 'IntelliBend'], ['tru', 'TruBend']].map(([b, l]) => `<button data-bend="${b}" class="${S.bend === b ? 'sel' : ''}">${l}</button>`).join('')}</div></div>
      ${range('bendRange', 'Bend range (match your synth)', 1, 12, 1, S.bendRange, v => '±' + v)}` : ''}
      <div class="row"><label>Chord type</label><select data-sel="chordType">${[['triad', 'Triads'], ['seventh', '7ths'], ['add9', 'Add 9'], ['sus2', 'Sus 2'], ['sus4', 'Sus 4'], ['power', 'Power'], ['octave', 'Octaves']].map(([v, l]) => `<option value="${v}" ${S.chordType === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="row"><label>Chord voicing</label><select data-sel="voicing">${[['close', 'Close'], ['open', 'Open'], ['low', 'Low']].map(([v, l]) => `<option value="${v}" ${S.voicing === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="row"><label>Add bass note to chords</label>${sw('bass', S.bass)}</div>
      <h4>Autotune</h4><div class="row"><label>Autotune switch</label>${sw('autotune', S.autotune)}</div><div class="row"><label>How hard it corrects</label><div class="seg">${[[0.5, 'Light'], [0.8, 'Medium'], [1, 'Strong']].map(([v, l]) => `<button data-tune="${v}" class="${S.tuneStrength === v ? 'sel' : ''}">${l}</button>`).join('')}</div></div>
      <h4>Sound</h4><div class="row"><label>Built-in sounds (turn off when using a DAW)</label>${sw('internal', S.internal)}</div>
      ${range('instVol', 'Instrument volume', 0, 1.5, 0.01, S.instVol, FMT.pct)}${range('drumVol', 'Drum volume', 0, 1.5, 0.01, S.drumVol, FMT.pct)}
      ${range('rev', 'Reverb', 0, 1, 0.01, S.rev, FMT.pct)}${range('del', 'Echo', 0, 0.8, 0.01, S.del, FMT.pct)}
      ${S.pro ? `<h4>MIDI out <span class="small">(Chrome or Edge on a computer; iPad Safari has no Web MIDI, so use Save MIDI)</span></h4>
      <div class="row"><label>Output</label><select data-act-sel="midiOut"><option value="">None</option>${midiAccess ? [...midiAccess.outputs.values()].map(o => `<option value="${esc(o.id)}" ${S.midiOut === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('') : ''}</select><button data-act="midi">${midiAccess ? 'Refresh' : 'Connect'}</button></div>
      <div class="row"><label>Melody channel</label><input type="number" min="1" max="16" data-num="pitchCh" value="${S.pitchCh}"></div><div class="row"><label>Drum channel</label><input type="number" min="1" max="16" data-num="drumCh" value="${S.drumCh}"></div>
      ${TRACK.map(([l], i) => `<div class="row"><label>${l} → CC</label><input type="number" min="0" max="127" data-ccnum="${i}" value="${S.cc[i].num}"><select data-cctgt="${i}">${[['none', 'No built-in effect'], ['filter', 'Built-in: filter'], ['volume', 'Built-in: volume'], ['reverb', 'Built-in: reverb']].map(([v, t]) => `<option value="${v}" ${S.cc[i].target === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`).join('')}
      <h4>Recording</h4>${range('latency', 'Latency compensation', 0, 80, 1, S.latency, FMT.ms)}` : ''}
      <h4>Profile</h4><div class="btns"><button data-act="export">Export profile</button><label class="opt" style="min-height:44px;justify-content:center;border:1px solid var(--line);border-radius:12px;padding:0 14px;cursor:pointer">Import profile<input type="file" accept=".json,application/json" data-act-file="import" hidden></label><button data-act="wizard">Run setup again</button><button data-act="reset" class="danger">Reset everything</button></div>
      <h4>About</h4><p class="small">Humbox is free and open source (MIT). Piano: Splendid Grand Piano (AKAI, public domain). Other instruments: FluidR3 GM by Frank Wen (CC BY 3.0). Drum machines: public-domain samples via smpldsnds. Code and credits: github.com/llamaboi55/humbox</p>`;
  } else if (k === 'band') {
    const beatOnly = sheetArg, mel = melodyNotes().length;
    h = head(beatOnly ? 'Add a beat' : 'Add a band', beatOnly ? 'Pick a style and Humbox drops in a drum loop. Hum or sing over it.' : mel ? 'Humbox writes chords, a bassline and drums that fit the melody you recorded.' : 'No melody yet. Humbox will play a backing track in your key to sing over. Record a melody first and the chords will follow it.') +
      `<h4>Style</h4><div class="grid">${Object.entries(HBBand.STYLES).map(([k2, st]) => `<button class="opt ${S.bandStyle === k2 ? 'sel' : ''}" data-style="${k2}"><b>${st.label}</b><small>${st.desc} · ${st.bpm} BPM</small></button>`).join('')}</div>` +
      (beatOnly ? '' : `<h4>Parts</h4>${['chords', 'bass', 'drums'].map(p2 => `<div class="row"><label>${{ chords: 'Chords', bass: 'Bassline', drums: 'Drums' }[p2]}</label>${`<button class="switch ${bandParts[p2] ? 'on' : ''}" data-part="${p2}" role="switch" aria-checked="${bandParts[p2]}"></button>`}</div>`).join('')}`) +
      `<div class="btns"><button class="primary" data-act="makeband">${lastBand && !beatOnly ? 'Make it again' : beatOnly ? 'Add beat' : 'Make the band'}</button></div>` +
      (lastBand && lastBand.chords.length && !beatOnly ? `<p>Chords: <b style="color:var(--ink)">${lastBand.chords.join(' – ')}</b> in ${NN[lastBand.key]} ${lastBand.minor ? 'minor' : 'major'}. Tap again for a different style.</p>` : '');
  } else if (k === 'wizard') { h = wizardHTML(); }
  card.innerHTML = h; card.classList.toggle('wizard', k === 'wizard');
}
// one delegated handler for every sheet control
card.addEventListener('click', async e => {
  const b = e.target.closest('button, [data-act]'); if (!b) return; const d = b.dataset;
  if (d.act === 'close') return closeSheet();
  if (d.inst) { await startAudio(false); setInstrument(d.inst); renderSheet(); return; }
  if (d.kit) { S.kit = d.kit; save(); await startAudio(false); await loadKit(S.kit); renderPads(); renderSheet(); setTimeout(() => ['kick', 'hhc', 'snare', 'hhc'].forEach((s, i) => setTimeout(() => node.port.postMessage({ type: 'drum', slot: s, vel: 105 }), i * 180)), 50); return; }
  if (d.key) { S.key = +d.key; S.mute = []; S.autoKey = false; keyLock = true; afterPitchChange(); renderSheet(); return; }
  if (d.scale) { S.scale = d.scale; S.mute = []; S.autoKey = false; keyLock = true; afterPitchChange(); renderSheet(); return; }
  if (d.bpm) { setBpm(S.bpm + +d.bpm); renderSheet(); return; }
  if (d.tune) { S.tuneStrength = +d.tune; save(); for (const l of L.layers) { l.player.allOff(); tuneLayer(l); } renderSheet(); return; }
  if (d.sw === 'autotune') { setAutotune(!S.autotune); renderSheet(); return; }
  if (d.style) { S.bandStyle = d.style; save(); renderSheet(); return; }
  if (d.part) { bandParts[d.part] = !bandParts[d.part]; renderSheet(); return; }
  if (d.win) { S.win = +d.win; save(); sendParams(); renderSheet(); return; }
  if (d.bend) { S.bend = d.bend; save(); sendParams(); renderPitch(); renderSheet(); return; }
  if (d.slot) { const p = S.pads[sheetArg]; p.slot = d.slot; p.note = { kick: 36, snare: 38, hhc: 42, hho: 46, clap: 39, tomlo: 45, tomhi: 50, rim: 37, cow: 56, crash: 49, shaker: 70, boom: 35 }[d.slot]; save(); sendParams(); renderPads(); renderSheet(); if (node) node.port.postMessage({ type: 'drum', slot: d.slot, vel: 110 }); return; }
  if (d.sw === 'pro') { S.pro = !S.pro; save(); renderAll(); renderSheet(); if (!S.pro) { HBSound.setMod('reset'); if (S.bend !== 'off') { S.bend = 'off'; sendParams(); } } return; }
  if (d.sw) { if (sheetKind === 'pad' && d.sw === 'fixedVel') S.pads[sheetArg].fixedVel = !S.pads[sheetArg].fixedVel; else S[d.sw] = !S[d.sw]; save(); sendParams(); applySound(); renderTop(); renderPitch(); if (d.sw === 'internal' && !S.internal) liveAllOff(); renderSheet(); return; }
  switch (d.act) {
    case 'detect': closeSheet(); toggleKeyDetect(); break;
    case 'makeband': await makeBand(); break;
    case 'autokey': S.autoKey = true; keyLock = false; akHist.fill(0); akN = 0; save(); sendParams(); renderPitch(); renderSheet(); toast('Hum for a few seconds and Humbox will find your key.'); break;
    case 'tap': { const t = performance.now(); taps = taps.filter(x => t - x < 2500); taps.push(t); if (taps.length >= 3) { const iv = (taps[taps.length - 1] - taps[0]) / (taps.length - 1); setBpm(Math.round(60000 / iv)); renderSheet(); } break; }
    case 'train': if (training && training.pad === sheetArg) stopTrain(); else if (startTrain(sheetArg)) renderSheet(); break;
    case 'addmore': if (startTrain(sheetArg, 6, true)) renderSheet(); break;
    case 'clearpad': TS[sheetArg] = []; save(); sendTrain(); node && node.port.postMessage({ type: 'eval' }); renderPads(); renderSheet(); break;
    case 'trainvoice': closeSheet(); if (startTrain(8, 10)) toast('Sing a few different notes and words…', 4000); break;
    case 'autogate': autoGate(); break;
    case 'midi': await connectMidi(); renderSheet(); break;
    case 'export': shareOrDownload(new Blob([JSON.stringify({ app: 'humbox', v: 2, settings: S, training: TS })], { type: 'application/json' }), 'humbox-profile.json'); break;
    case 'wizard': openSheet('wizard'); wiz = 0; renderSheet(); break;
    case 'reset': if (b.dataset.armed) { localStorage.removeItem('humbox2.s'); localStorage.removeItem('humbox2.t'); location.reload(); } else { b.dataset.armed = 1; b.textContent = 'Tap again to reset'; } break;
    default: if (sheetKind === 'wizard') wizardClick(d.act);
  }
});
let taps = [];
card.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.r) { S[d.r] = parseFloat(t.value); const v = document.getElementById('v_' + d.r); if (v) v.textContent = (FMT[{ gateOffset: 'gate', gate: 'gate', gain: 'gain', monitor: 'pct', sens: 'pct', strict: 'pct', trigHold: 'ms', clar: 'clar', stick: 'pct', release: 'ms', instVol: 'pct', drumVol: 'pct', rev: 'pct', del: 'pct', latency: 'ms' }[d.r]] || (x => '±' + x))(S[d.r]); save(); sendParams(); applySound(); return; }
  if (d.pn != null) { S.pads[+d.pn].name = t.value || 'Pad'; save(); renderPads(); return; }
  if (d.pnote != null) { S.pads[+d.pnote].note = clamp(parseInt(t.value) || 0, 0, 127); save(); return; }
  if (d.num) { S[d.num] = clamp(parseInt(t.value) || 1, 1, 16); save(); return; }
  if (d.ccnum != null) { S.cc[+d.ccnum].num = clamp(parseInt(t.value) || 0, 0, 127); ccSent[+d.ccnum] = -1; save(); renderMeters(); return; }
});
card.addEventListener('change', async e => {
  const t = e.target, d = t.dataset;
  if (d.sel) { S[d.sel] = t.value; save(); liveAllOff(); renderPitch(); }
  if (d.cctgt != null) { S.cc[+d.cctgt].target = t.value; HBSound.setMod('reset'); save(); }
  if (d.actSel === 'midiOut') { S.midiOut = t.value; midiPort = S.midiOut && midiAccess ? midiAccess.outputs.get(S.midiOut) : null; save(); }
  if (d.actFile === 'import') { const f = t.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (j.settings) S = Object.assign(structuredClone(DEF), j.settings); if (Array.isArray(j.training) && j.training.length === 9) TS = j.training; save(); sendParams(); sendTrain(); renderAll(); toast('Profile loaded'); } catch (err) { toast('Could not read that file'); } }
});
async function connectMidi() {
  if (!navigator.requestMIDIAccess) { toast('This browser has no Web MIDI. On iPad, use Save MIDI and open the file in GarageBand or your DAW.', 5000); return; }
  try { midiAccess = await navigator.requestMIDIAccess(); midiAccess.onstatechange = () => sheetKind === 'settings' && renderSheet(); if (S.midiOut) midiPort = midiAccess.outputs.get(S.midiOut) || null; } catch (e) { toast('MIDI permission was denied.'); }
}
function autoGate(cb) {
  if (!micOn) { toast('Start the mic first.'); return; }
  toast('Stay quiet for 2 seconds…', 2200); const vals = [], id = setInterval(() => vals.push(UI.lvl), 30);
  setTimeout(() => { clearInterval(id); vals.sort((a, b) => a - b); const p50 = vals[Math.floor(vals.length * .5)] ?? -70; S.gate = clamp(Math.round(p50 + 6), -78, -38); save(); sendParams(); if (sheetKind === 'settings') renderSheet(); toast(`Noise gate set to ${S.gate} dB`); cb && cb(); }, 2000);
}
function setBpm(v) { S.bpm = clamp(v, 40, 220); save(); applySound(); renderTop(); }
function afterPitchChange() { save(); sendParams(); liveAllOff(); renderPitch(); for (const l of L.layers) if (!l.band) { l.player.allOff(); tuneLayer(l); } }

/* ================= setup wizard ================= */
let wiz = 0, wizState = {};
const WSTEPS = ['welcome', 'mic', 'sing', 'drumsq', 'kick', 'snare', 'hhc', 'done'];
function wizardHTML() {
  const st = WSTEPS[wiz], dots = `<div class="stepdots">${WSTEPS.map((_, i) => `<i class="${i <= wiz ? 'f' : ''}"></i>`).join('')}</div>`;
  const lvl = `<div class="wlevel"><i id="wlvl"></i></div>`;
  if (st === 'welcome') return dots + `<h3>Make music with your voice</h3><p>Beatbox and Humbox plays real drums. Hum or sing and it plays instruments and chords in key. Then loop it all into a track.</p><div class="warnbox">🎧 Wear headphones. Sound from your speakers would get picked up by the mic.</div><div class="btns"><button class="primary" data-act="next">Get started</button><button data-act="skip">Skip setup</button></div>`;
  if (st === 'mic') return dots + `<h3>Allow the microphone</h3><p>Humbox listens on this device only. Nothing is uploaded.</p><div class="btns"><button class="primary" data-act="allow">Allow microphone</button><button data-act="skip">Skip</button></div>`;
  if (st === 'drumsq') return dots + `<h3>Beatbox drums too?</h3><p>Humbox can turn beatboxing ("b", "ts", "k") into real drums. It takes 30 seconds to teach it your sounds. You can always do this later.</p><div class="btns"><button class="primary" data-act="next">Yes, teach my drum sounds</button><button data-act="nodrums">No, just humming</button></div>`;
  if (st === 'quiet') return dots + `<h3>Stay quiet for a moment</h3><p>This measures the noise in your room so Humbox ignores it.</p>${lvl}<div class="btns"><button class="primary" data-act="measure" ${wizState.measuring ? 'disabled' : ''}>${wizState.measuring ? 'Listening…' : 'Measure'}</button><button data-act="next">Skip</button></div>`;
  if (st === 'sing') { const n = TS[8].length; return dots + `<h3>Hum or sing a few notes</h3><p>Sing anything for a few seconds: a few different notes and words. This teaches Humbox that singing isn't a drum.</p>${trainMeter()}<div class="samples">${Array.from({ length: 8 }, (_, k) => `<i class="${k < n ? 'f' : ''}"></i>`).join('')}</div><div class="btns"><button class="primary" data-act="singgo" ${training ? 'disabled' : ''}>${training ? 'Listening…' : n ? 'Again' : 'Start'}</button><button data-act="next">${n ? 'Next' : 'Skip'}</button></div>`; }
  if (['kick', 'snare', 'hhc'].includes(st)) { let pi = S.pads.findIndex(p => p.slot === st); if (pi < 0) pi = ['kick', 'snare', 'hhc'].indexOf(st); const n = TS[pi].length, tr = training && training.pad === pi, nm = { kick: 'kick drum', snare: 'snare', hhc: 'hi-hat' }[st];
    return dots + `<h3>Your ${nm} sound</h3><p>Press record, then say ${SAY[st]} 8 times with short gaps.</p>${trainMeter()}<button class="big-rec ${tr ? 'on' : ''}" data-act="wtrain">${tr ? 'Listening…<br>' + training.got + '/8' : n ? 'Redo' : 'Record'}</button><div class="samples">${Array.from({ length: 8 }, (_, k) => `<i class="${k < (tr ? training.got : n) ? 'f' : ''}"></i>`).join('')}</div><div class="btns"><button class="primary" data-act="next">${n ? 'Next' : 'Skip'}</button></div>`; }
  return dots + `<h3>You're set</h3><p><b>No instrument needed.</b> Tap <b>●</b>, hum your song, and tap <b>●</b> again. Humbox plays the whole thing back on a real instrument with Autotune.</p><p>Then tap <b>Add band</b> for chords, bass and drums that fit your tune. Hold a note and it holds; hum "du-du-du" and you get separate notes.</p><div class="btns"><button class="primary" data-act="finish">Start playing</button></div>`;
}
async function wizardClick(act) {
  const st = WSTEPS[wiz];
  if (act === 'skip') { finishWizard(); return; }
  if (act === 'next') { if (training) stopTrain(); wiz++; renderSheet(); return; }
  if (act === 'allow') { const ok = await startAudio(true); if (ok) { wiz++; renderSheet(); } return; }
  if (act === 'measure') { wizState.measuring = true; renderSheet(); autoGate(() => { wizState.measuring = false; wiz++; renderSheet(); }); return; }
  if (act === 'singgo') { if (startTrain(8, 8)) renderSheet(); return; }
  if (act === 'wtrain') { let pi = S.pads.findIndex(p => p.slot === st); if (pi < 0) pi = ['kick', 'snare', 'hhc'].indexOf(st); if (training) stopTrain(); else if (startTrain(pi, 8)) renderSheet(); return; }
  if (act === 'nodrums') { if (training) stopTrain(); S.trigOn = false; wiz = WSTEPS.indexOf('done'); save(); renderSheet(); return; }
  if (act === 'finish') finishWizard();
}
function finishWizard() { if (training) stopTrain(); if (TS.slice(0, 8).some(a => a.length)) S.trigOn = true; S.setup = true; sendParams(); save(); closeSheet(); renderAll(); }
let wizLast = 0; function wizTick() { if (sheetKind !== 'wizard') return; const el = document.getElementById('wlvl'); if (el) el.style.width = clamp((UI.lvl + 80) / 80 * 100, 0, 100) + '%'; const n = training ? training.got : -1; if (n !== wizLast) { wizLast = n; renderSheet(); } }

/* ================= main controls ================= */
let editPads = false, longT = null;
$('#micBtn').onclick = () => micOn ? stopMic() : startAudio(true);
$('#trigTgl').onclick = () => { S.trigOn = !S.trigOn; save(); sendParams(); renderTop(); renderPads(); document.body.classList.toggle('nodrums', !S.trigOn); if (S.trigOn && !TS.slice(0, 8).some(x => x.length)) toast('Drums on. Tap Train to teach Humbox your beatbox sounds for the best results.', 3500); };
$('#pitchTgl').onclick = () => { S.pitchOn = !S.pitchOn; if (!S.pitchOn) liveAllOff(); save(); sendParams(); renderTop(); };
$('#bpmBtn').onclick = () => openSheet('bpm');
$('#metroBtn').onclick = () => { S.metro = !S.metro; save(); renderTop(); };
$('#recBtn').onclick = onRecBtn; $('#playBtn').onclick = onPlayBtn; $('#setBtn').onclick = () => openSheet('settings');
$('#kitBtn').onclick = () => openSheet('kit'); $('#instBtn').onclick = () => openSheet('inst'); $('#keyBtn').onclick = () => openSheet('key');
$('#editPadsBtn').onclick = () => { editPads = !editPads; if (!editPads && training) stopTrain(); renderPads(); };
$('#octDn').onclick = () => { S.octave = clamp(S.octave - 1, -3, 3); afterPitchChange(); };
$('#octUp').onclick = () => { S.octave = clamp(S.octave + 1, -3, 3); afterPitchChange(); };
$('#chordBtn').onclick = () => { S.chords = !S.chords; player.poly = S.chords; afterPitchChange(); };
$('#bendBtn').onclick = () => { S.bend = { off: 'intelli', intelli: 'tru', tru: 'off' }[S.bend]; save(); sendParams(); renderPitch(); toast({ off: 'Pitch bend off: notes snap to the scale', intelli: 'IntelliBend: notes hold steady until you clearly bend', tru: 'TruBend: every pitch change goes through' }[S.bend]); };
$('#detectBtn').onclick = toggleKeyDetect;
$('#pads').addEventListener('pointerdown', async e => {
  const b = e.target.closest('.pad'); if (!b) return; const i = +b.dataset.p;
  if (editPads) { openSheet('pad', i); return; }
  longT = setTimeout(() => { longT = null; openSheet('pad', i); }, 550);
  if (!ac) await startAudio(false); onTrig(i, 110, ac.currentTime, true);
});
['pointerup', 'pointerleave', 'pointercancel'].forEach(t => $('#pads').addEventListener(t, () => { clearTimeout(longT); longT = null; }));
$('#meters').addEventListener('click', e => { const m = e.target.closest('.meter'); if (!m) return; const c = S.cc[+m.dataset.m]; c.on = !c.on; if (!c.on && c.target !== 'none') HBSound.setMod('reset'); save(); renderMeters(); });
$('#barsSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.b === 'free' ? 'free' : +b.dataset.b; if (v === S.bars) return;
  if (L.layers.length) { toast('Clear your tracks (Undo) to switch between Song and Loop.'); return; } S.bars = v; save(); renderTop(); renderLayers(); });
function removeLayer(l) { l.player.allOff(); L.layers.splice(L.layers.indexOf(l), 1); if (!L.layers.some(x => x.free && !x.band)) { for (const b of L.layers.filter(x => x.free && x.band)) { b.player.allOff(); L.layers.splice(L.layers.indexOf(b), 1); } L.song = null; } if (!L.layers.length && L.playing && !L.rec) stopLoop(); renderLayers(); renderTop(); }
$('#lanes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act2 === 'rec') { if (!micOn) startAudio(true).then(ok => ok && onRecBtn()); else onRecBtn(); return; }
  const l = L.layers.find(x => x.id === +(b.dataset.mute || b.dataset.del)); if (!l) return;
  if (b.dataset.mute) { l.muted = !l.muted; if (l.muted) l.player.allOff(); renderLayers(); } else removeLayer(l); });
$('#undoBtn').onclick = () => { const l = L.layers[L.layers.length - 1]; if (l) removeLayer(l); };
$('#tuneBtn').onclick = () => setAutotune(!S.autotune);
$('#beatBtn').onclick = () => openBand(true); $('#bandBtn').onclick = () => openBand(false);
$('#exportBtn').onclick = exportMidi; $('#bounceBtn').onclick = bounce;
$('#wheel').addEventListener('click', e => { const r = wheel.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, R = Math.min(r.width, r.height) / 2; const d = Math.hypot(x, y); if (d < R * .6 || d > R) return;
  let a = Math.atan2(y, x) + Math.PI / 2; if (a < 0) a += Math.PI * 2; const i = Math.round(a / (Math.PI / 6)) % 12, pc = (S.key + i) % 12; if (!SCALES[S.scale].includes(i)) return;
  S.mute = S.mute.includes(pc) ? S.mute.filter(x => x !== pc) : [...S.mute, pc]; afterPitchChange(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetKind && sheetKind !== 'wizard') closeSheet(); if (e.target.tagName === 'INPUT') return; if (e.code === 'Space' && !sheetKind) { e.preventDefault(); onPlayBtn(); } if (e.key === 'r' && !sheetKind) onRecBtn(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) liveAllOff(); else if (ac && ac.state !== 'running') ac.resume(); });

function renderAll() { document.body.classList.toggle('easy', !S.pro); document.body.classList.toggle('nodrums', !S.trigOn); renderTop(); renderPads(); renderInst(); renderPitch(); renderMeters(); renderLayers(); }
renderAll(); requestAnimationFrame(frame);
if (!window.isSecureContext) toast('Open Humbox over https (or localhost) so the mic can work.', 6000);
if (!S.setup) openSheet('wizard');
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
window.humbox = { setAutotune, makeBand, openBand, melodyNotes, get keyLock() { return keyLock; }, S, L, get UI() { return UI; }, buildMidi, chordFor, startAudio, TS };
})();
