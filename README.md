# Humbox

Free, open-source voice-to-MIDI. You hum, sing or beatbox, and it plays instruments, drums and chords, either live into your DAW or as a .mid file. It's one HTML file with no install, no account and no dependencies.

## Features

- **Pitch to MIDI**: real-time pitch tracking (YIN) with key and scale lock across 18 scales, stickiness, stability, release, octave and transpose
- **Detect key**: hum for a few seconds and it sets the key and scale for you
- **Chords**: triad, 7th, add9, sus2, sus4, power or octaves, built from the scale, with close, open or low voicings and an optional bass note
- **Pitch bend**: ± range you choose, for natural slides; or leave it off for a hard auto-tune snap. Glide (portamento) for the built-in synth.
- **Triggers**: 8 beatbox pads plus a "singing" ignore class, trained on your own sounds (kNN on spectral features). Works untrained for kick, snare and hat. Velocity follows how hard you hit.
- **Both mode**: pitch and triggers at the same time, with drum hits kept out of the pitch track
- **Expression to CC**: Envelope (loudness), Vowel (oo → ah), Pitch and Breath, each with its own CC number and smoothing. Each can also drive the built-in filter, volume, resonance or reverb.
- **16 built-in instruments**: Analog Lead, Square Lead, Chiptune, Sub Bass, 808 Bass, Reese Bass, Warm Pad, Strings, Pluck, Electric Piano, Bell, Organ, Flute, Brass, Choir, Marimba
- **4 drum kits** (Trap 808, Boom Bap, Electro, Lo-fi) with 12 sounds, synthesized live
- Reverb and tempo-synced delay
- **Web MIDI out** to any port, with separate pitch and drum channels
- **Recorder**: count-in, metronome, playback, quantized **.mid export** and **audio export**
- Clickable keyboard, live note ring, pitch-trail display
- Settings and training are saved in the browser. Profiles export and import as JSON.

## Run it

The mic needs **https** or **localhost**:

```
python3 -m http.server 8000
# open http://localhost:8000
```

Or push this folder to GitHub and turn on **Pages**. That gives you a free https link that works on your phone too.

## Use it with a DAW

Web MIDI works in Chrome or Edge on desktop.

1. Make a virtual MIDI port. On Windows use [loopMIDI](https://www.tobias-erichsen.de/software/loopmidi.html). On Mac, open Audio MIDI Setup → MIDI Studio → IAC Driver and tick "Device is online".
2. Press **Connect MIDI** and pick the port.
3. Arm a MIDI track in your DAW. Pitch goes out on channel 1 and drums on channel 10, and you can change both.

Safari and iOS have no Web MIDI. On those, record a take and use **Save .mid** instead.

**Use headphones.** Built-in sounds playing through speakers leak into the mic.

## License

MIT
