# Status

Last updated 19 Dec 2026.

## Built

- **Core (Swift and TypeScript):** major keys; cadence and drone contexts; resolutions; the presets do–mi–sol, do–mi–sol–do, do–re–mi–fa, sol–la–ti–do, diatonic and chromatic; degree-first question generation; the key arpeggio prompt; statistics and confusions; the additive `ToneRenderer`. Both cores are checked against `fixtures/`.
- **Native app (iOS, iPadOS, macOS):** Practice, Progress and Settings; on-screen keyboard and A–K typing row; solfège, number and note-name labels; iPad layouts in both orientations.
- **Web app** (<https://acastiglia.github.io/EarTrainer/>): the same screens, plus practice options the native app lacks: practice key, question count, ending a session early, auto-advance, playable keys after an answer, the key arpeggio with Replay Arpeggio, one- or two-octave keyboard, several labels at once, dimmed keys and reset of progress.
- **Sound:** a recorded grand piano (Salamander, 18 samples) played by a sampler in both cores, with the piano-like synthesizer for drones, as the fallback and as a Sound setting. The native app builds in CI but hasn't been listened to on a device.
- **CI:** core tests on Linux, iOS and macOS builds, web tests and deploy, and per-UI screenshot comments on pull requests.

## Open items

- Check on a real iPhone that web audio comes back after Safari loses focus.
- The native app doesn't have the web app's practice options yet.
- Presets spanning more than one octave would need the keyboard range to follow the preset.
- Listen to the recorded piano on an iPhone, an iPad and a Mac, in both apps.
- Drone prompts can exceed the gain ceiling (with the synth as well as the piano), which scales the whole clip down, so the target is quieter than alone. Lower `peak` or the drone and voice levels.

## Next steps

- Web step 4: PWA manifest and service worker for offline use, and Playwright end-to-end tests.
- Native parity for the practice options.
- Session history: record each session, compare it with earlier ones on the same exercise, chart progress, and export and import progress. See the [session history proposal](../proposals/session-history.md).
- Render at 22.05 kHz instead of 44.1 kHz to halve render time. The synthesizer has almost nothing above 10 kHz; the recordings have a little more, so compare clips at both rates before switching.
- A second, soft velocity layer, so the cadence's quieter chords sound darker as well as quieter (about 800 KB more).
- Phase 2 of the proposal: minor keys, melodies, levels and adaptive weighting.
