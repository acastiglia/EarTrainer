# Status

Last updated 19 Dec 2026.

## Built

- **Core (Swift and TypeScript):** major keys; cadence and drone contexts; resolutions; the presets do–mi–sol, do–mi–sol–do, do–re–mi–fa, sol–la–ti–do, diatonic and chromatic; degree-first question generation; the key arpeggio prompt; statistics and confusions; the additive `ToneRenderer`. Both cores are checked against `fixtures/`.
- **Native app (iOS, iPadOS, macOS):** Practice, Progress and Settings; on-screen keyboard and A–K typing row; solfège, number and note-name labels; iPad layouts in both orientations.
- **Web app** (<https://acastiglia.github.io/EarTrainer/>): the same screens, plus practice options the native app lacks: practice key, question count, ending a session early, auto-advance, playable keys after an answer, the key arpeggio with Replay Arpeggio, one- or two-octave keyboard, several labels at once, dimmed keys and reset of progress.
- **CI:** core tests on Linux, iOS and macOS builds, web tests and deploy, and per-UI screenshot comments on pull requests.

## In progress

- A more piano-like synthesizer (option 3 of *Future work: realistic sound*): PR #19.
- Recorded piano (option 1), stacked on #19: samples, the sampler in both cores, loading and a Sound setting in both apps. The native app hasn't been built locally; CI checks it, and it needs a listen on a device.

## Open items

- Check on a real iPhone that web audio comes back after Safari loses focus.
- The native app doesn't have the web app's practice options yet.
- Presets spanning more than one octave would need the keyboard range to follow the preset.

- Drone prompts can exceed the gain ceiling (with the synth as well as the piano), which scales the whole clip down, so the target is quieter than alone. Lower `peak` or the drone and voice levels.
- `ci.yml` ignores `web/**`, so a change to only the sample files doesn't run the native build.

## Next steps

- Web step 4: PWA manifest and service worker for offline use, and Playwright end-to-end tests.
- Native parity for the practice options.
- A second, soft velocity layer, so the cadence's quieter chords sound darker as well as quieter (about 800 KB more).
- Phase 2 of the proposal: minor keys, melodies, levels and adaptive weighting.
