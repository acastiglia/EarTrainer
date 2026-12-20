# Status

Last updated 19 Dec 2026.

## Built

- **Core (Swift and TypeScript):** major keys; cadence and drone contexts; resolutions; note sets, with built-ins do–mi–sol, do–mi–sol–do, do–mi–fa–sol–ti (the triad with the tendency tones), do–re–mi–fa, sol–la–ti–do, diatonic and chromatic, and exercise identities; degree-first question generation; the key arpeggio prompt; statistics and confusions; session records and `SessionHistory` (comparison with recent sessions, personal best, moved degrees, trend); levels and the built-in 13-level Major keys path, the Standard unlock rule with its progress view for the level card, and per-path progress with the suggested level (no UI yet); the additive `ToneRenderer`. Both cores are checked against `fixtures/`.
- **Native app (iOS, iPadOS, macOS):** Practice, Progress and Settings; on-screen keyboard and A–K typing row; solfège, number and note-name labels; iPad layouts in both orientations. Custom note sets, as on the web: the grouped Notes picker with New Note Set… and Edit in the practice header, and the editor sheet; the keyboard switches from C4–C6 to two octaves from the tonic while the set has octave-1 notes other than upper do. Not yet run on a device or simulator.
- **Web app** (<https://acastiglia.github.io/EarTrainer/>): the same screens, plus practice options the native app lacks: practice key, question count, ending a session early, auto-advance, playable keys after an answer, the key arpeggio with Replay Arpeggio, one- or two-octave keyboard, several labels at once, dimmed keys and reset of progress. Custom note sets: a grouped Notes picker, and an editor sheet (toggle keys over two octaves, Start from chips, Hear It, rename, delete); the keyboard shows two octaves while the chosen set has octave-1 notes other than upper do. Session history: each finished session is saved under `earTrainer.sessions` (answers, replays, response times, settings), and the end-of-session summary compares it with recent sessions of the exercise, marks a personal best and lists degrees that moved. Reset Progress clears it.
- **Sound:** a recorded grand piano (Salamander, 18 samples) played by a sampler in both cores, with the piano-like synthesizer for drones, as the fallback and as a Sound setting. The native app builds in CI but hasn't been listened to on a device.
- **CI:** core tests on Linux, iOS and macOS builds, web tests and deploy, and per-UI screenshot comments on pull requests.

## Open items

- Check on a real iPhone that web audio comes back after Safari loses focus.
- The native app doesn't have the web app's practice options yet.
- Settings › Keyboard range still reads One octave while a custom set forces two; it could say so.
- Listen to the recorded piano on an iPhone, an iPad and a Mac, in both apps.
- Level 12 (All twelve) differs from level 11 (Ra) only by dropping upper do, because upper do stays in play from level 3 to 11 and level 12 is the Chromatic set. Decide whether to keep both, and whether level 7 should be the Diatonic set (free-practice Diatonic sessions don't count toward it today).
- Drone prompts can exceed the gain ceiling (with the synth as well as the piano), which scales the whole clip down, so the target is quieter than alone. Lower `peak` or the drone and voice levels.

## Next steps

- The progression MVP, steps 6 and 7 of the [implementation plan](../proposals/note-sets-and-levels.md#implementation-plan) cut down (see `decisions.md`): levels, the path, the unlock rule and path progress are in both cores; the web path UI is next (the Path and Free practice switch, the level card with its unlock rows, the question header, the unlock line in the summary, the Path screen). Steps 1 to 3 are done and step 4 (session history) has recording and the end-of-session summary on the web. Later: the weighted generator (step 5), path editing, rule presets, test-out checks, levels 15 and 16, the unlock demonstration and the native path.
- Web step 4: PWA manifest and service worker for offline use, and Playwright end-to-end tests.
- Native parity for the practice options.
- Session history, the rest of step 4: the web Progress screen (exercise picker, trend, recent sessions, per-exercise accuracy), then export and import, then the native app. Recording and the end-of-session summary are done on the web. See the [session history proposal](../proposals/session-history.md).
- Render at 22.05 kHz instead of 44.1 kHz to halve render time. The synthesizer has almost nothing above 10 kHz; the recordings have a little more, so compare clips at both rates before switching.
- Velocity layers: either another single layer, or a second, soft layer for quiet notes such as the cadence chords (about 800 KB more). See *Future update: velocity layers* in the main proposal.
- Phase 2 of the proposal: minor keys, melodies, levels and adaptive weighting. Levels and weighting are designed in the [progressive exercises proposal](../proposals/progressive-exercises.md).
