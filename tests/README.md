# Engine tests

These run the AudioWorklet engine offline in Node (no browser needed).

- `python3 mkbeat.py 1`: makes synthetic beatbox train/test sets (`bb_*.f32`, `bb_lab.json`).
- `node trigtest.js '{"win":12}'`: trigger accuracy, latency, double triggers.
- `node untrained.js`: out-of-the-box kick/snare/hat accuracy.
- `node pitchtest2.js`: pitch accuracy on real singing. Needs `vocadito_10.f32` / `vocadito_14.f32` (48 kHz float32) and pYIN references `*_ref.json`. Make them from the vocadito clips in spotify/basic-pitch `tests/resources` with librosa (`librosa.pyin`, hop 240).
- `node bothtest.js`: false drum hits on singing in Both mode.
