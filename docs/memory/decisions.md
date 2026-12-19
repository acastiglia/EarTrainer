# Decisions

## Recorded piano through our own sampler (December 2026)

- Notes are played from recordings of the Salamander Grand Piano (Alexander Holm, CC BY 3.0, via FreePats): one velocity layer, every minor third from A2 to C7 (18 files), so no note is resampled by more than a semitone. Each is 4 s of mono 48 kHz AAC, about 40 kB, 750 kB in all. `scripts/make-piano-samples.sh` rebuilds them.
- The files live once, in `web/public/samples/piano/`. The web app fetches them; the Xcode project bundles the same folder as a folder reference.
- Playback is our own sampler in the cores (`PianoSamples`, `PianoRenderer`), not a Web Audio or AVAudioUnitSampler instrument, so both apps keep rendering offline into one buffer, stay identical (checked by `fixtures/piano-render.json`) and keep the synth's fixed gain and reverb. Each pitch plays the nearest recording, resampled with linear interpolation, and fades out linearly over 0.25 s after its event.
- Drones stay synthesized: a recording decays, a drone must not.
- The synthesizer stays as the fallback while the samples load or if they fail, and as the "Synthesizer" choice under Settings › Sound.
- Output stays at 44.1 kHz, so the 48 kHz recordings are resampled. Rendering at 48 kHz (or the device's rate) could be a future improvement.
