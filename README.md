# Humbox

**Free, open-source voice-to-MIDI.** Beatbox and it plays real drum machines. Hum or sing and it plays real instruments and chords, in key. Then loop it all into a track, right in your browser. Works on iPad, phone and desktop.

**Use it:** https://llamaboi55.github.io/humbox/ (on iPad: open in Safari, then Share → Add to Home Screen)

## Made for people without an instrument
- **Hum a song, hear it back:** tap ●, hum or sing your whole song (no click, no loop), and tap ● again. Humbox finds your tempo and key and plays the whole thing back on a real instrument with Autotune. Add band then follows your full song.
- **Understands held vs short notes:** hold a note and it holds. "Du-du-du" gives separate notes. A note only restarts when your volume drops fast, the way a consonant does, never on normal wobble.
- **Automatic noise gate:** continuously follows your room's background noise and ignores your own singing. Nothing to set up.
- **Auto key:** just hum. Humbox works out your key in a few seconds and snaps every note to it, so even shaky singing sounds in tune. No music theory needed.
- **Add band:** record a melody loop, pick a style (Pop, Hip-hop, Lo-fi, EDM, Rock, Ballad), and Humbox writes chords, a bassline and drums that fit your melody. Chords are chosen by dynamic programming over the chords in your key, scoring how well each fits your notes plus common progressions. The idea is inspired by Microsoft Research's MySong.
- **Add beat:** can't beatbox? One tap gives you a drum loop to hum over.
- **✨ Autotune switch:** one on/off toggle. When it's on, your recordings snap to the key and the beat, stray blips and octave slips are cleaned up, loudness is evened out, pitch wobble is removed, and the mix gets studio sound (EQ, glue compression, limiter). When it's off, you hear your raw take. Light, Medium and Strong settings are in Settings.
- **Easy mode** by default. MIDI out, expression controls and pitch bend live in Settings → Pro mode.

## What's inside

- **Beatbox triggers** fire in ~8–13 ms (Fast mode), or ~23 ms in Accurate mode. Detection and drum playback both run on the real-time audio thread. 8 trainable pads plus a "singing" class so melodies never set off drums. Training warns you when two of your sounds are too alike. Works untrained for kick, snare and hat.
- **Pitch to notes** uses the McLeod Pitch Method with octave-error guarding, a median filter, and a "settle before switching" rule, so glides don't spit out blips. Adjustable stickiness. IntelliBend and TruBend pitch-bend modes. 17 scales, auto key detection, and you can mute single notes on the wheel.
- **Chords** from a single hummed note: triads, 7ths, add9, sus, power or octaves, with voicing options and a bass note.
- **Expression trackers**: loudness plus aaa / ooo / eee mouth shapes, sent as MIDI CC. They can also drive built-in filter, volume or reverb.
- **29 sounds**: Steinway grand, electric piano, organ, strings, cello, choir, flute, alto sax, trumpet, ocarina, marimba, vibes, kalimba, nylon guitar, 3 sampled basses and 12 synths (sub, 808, reese, acid, smooth lead, supersaw, square, chiptune, pad, pluck, FM bell, brass). Wind and bass sounds glide legato as you sing.
- **5 drum machines**: TR-808, LinnDrum, CR-8000, RZ-1, MFB-512.
- **Looper**: 1/2/4/8 bars or free, count-in, metronome, beat-snapping, layers with mute and undo. Export **MIDI** (one track per layer, short blips cleaned out) or **audio**.
- **Web MIDI out** to any DAW (Chrome or Edge on desktop), with separate melody and drum channels.
- Setup wizard, "hear yourself" monitor, works offline once loaded, and profiles export and import.

## Using it with a DAW
Chrome or Edge on a computer: make a virtual MIDI port (Windows: loopMIDI; Mac: Audio MIDI Setup → IAC Driver → Device is online). Then go to Settings → MIDI out → Connect, and pick the port. Melody goes out on channel 1 and drums on channel 10. iPad Safari has no Web MIDI, so use **Save MIDI** and open the file in GarageBand, Logic or any DAW.

## How it's tested
The scripts in [`tests/`](tests) run the audio engine offline against real singing from the vocadito dataset (scored against pYIN) and against synthetic beatbox sets. Current numbers:
- 85–89% of sung frames within 50 cents, with 0% octave errors
- Kick/snare/hat/rim plus open-hat recognition: 86–97% after training, with no double triggers
- 0–2 false drum hits per 9 s of singing in Both mode
- Harmonizer (`tests/bandtest.js`): Twinkle Twinkle → C | Am | F | G; with no melody → I–IV–V–I

## Run locally
```
python3 -m http.server 8000   # then open http://localhost:8000
```
The mic needs https or localhost.

## License
Code: MIT. Sample credits and licenses: see [CREDITS.md](CREDITS.md).
