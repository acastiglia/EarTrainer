# Ear Trainer

A functional ear training app for iPhone, iPad and Mac, built with SwiftUI, with a web version at <https://acastiglia.github.io/EarTrainer/>. It teaches you to hear each note as a scale degree within a key, the way movable-do solfège does, rather than as an interval from the previous note.

## How it works

Each question:

1. Plays an I–IV–V–I cadence to establish a major key.
2. Plays one note in that key.
3. You press the key on the on-screen piano keyboard where you think the note sits. Any octave counts.
4. The note resolves stepwise to the nearest tonic, lighting each key as it sounds, whether you were right or wrong.

The key changes every five questions, so no fixed pitch becomes a crutch.

## Features

- On the web, a path of 13 levels through major keys, from do and sol to all twelve degrees over a drone. Each level adds a note or two; the start card shows the level's notes and what passing it takes (three sessions of 90% over two days, with no degree below 80%), and suggests the next level once one is passed. Any level can be practised, and Free practice keeps every note set and setting open.
- Practice sets: do–mi–sol, do–mi–sol–do, do–mi–fa–sol–ti (the triad with the tendency tones fa and ti), do–re–mi–fa, sol–la–ti–do, all diatonic degrees, and all twelve chromatic degrees.
- Your own note sets: pick any notes over two octaves on a keyboard, hear them after a cadence, and name, edit or delete the set.
- Keys labelled with solfège, scale-degree numbers or note names.
- Session score and streak, and lifetime accuracy per degree, including the degrees you most often confuse.
- On the web, a history of your sessions: the end of each one compares it with your recent sessions of the same notes and context, marks a personal best, and lists the degrees that recently got better or worse.
- A recorded grand piano (see [Credits](#credits)), with a small built-in synthesizer as the fallback while the samples load or if they can't, and as a choice under Settings › Sound.
- On Mac, and on iPad with a hardware keyboard, the A–K row plays the piano keys, Space replays the note and Return moves to the next question.

## Project layout

```
project.yml                  XcodeGen spec: one multiplatform app target (iOS 17+, macOS 14+)
App/                         SwiftUI app shared by iOS and macOS
Packages/EarTrainerCore/     Foundation-only Swift package: keys, scale degrees, cadences,
                             resolutions, question generation, statistics and the synthesizer
web/                         Web version: TypeScript port of the core, built with Vite
fixtures/                    JSON test cases written by the Swift tests and checked by both cores
web/public/samples/piano/    Recorded piano notes, played by both apps (the Xcode project bundles this folder)
docs/                        Design proposals and project memory (decisions and status)
```

All music and training logic lives in `EarTrainerCore`, which builds and tests on macOS and Linux without Xcode. The app layer handles screens, input and audio playback.

## Getting started

You need Xcode 16 or later and [XcodeGen](https://github.com/yonaskolb/XcodeGen). The `.xcodeproj` is generated from `project.yml` and isn't committed.

```bash
brew install xcodegen
```

```bash
xcodegen generate
```

```bash
open EarTrainer.xcodeproj
```

Choose the **EarTrainer** scheme, then pick an iOS simulator, a device or **My Mac** as the run destination. To run on a device, set your team under *Signing & Capabilities*.

Run `xcodegen generate` again after adding, removing or renaming files.

## Tests

The core package's tests run from the command line:

```bash
swift test --package-path Packages/EarTrainerCore
```

They also run from Xcode with **Product › Test** on the EarTrainer scheme.

CI (`.github/workflows/ci.yml`) runs the core tests on Linux and builds the app for the iOS Simulator and for macOS.

### Web

The web version lives in `web/` and needs Node 22:

```bash
cd web && npm install && npm test
```

`npm run dev` serves it locally. The `Web` workflow runs the tests and build on pull requests, and deploys to GitHub Pages from main.

Both cores are checked against `fixtures/`. After changing the Swift core's behaviour, regenerate the fixtures and commit them:

```bash
UPDATE_FIXTURES=1 swift test --package-path Packages/EarTrainerCore
```

### Screenshots

Screenshot workflows run only for pull requests that change a UI, and only for the UI that changed. To see the iOS UI without a Mac, open a pull request that touches `App/`, `UITests/` or `project.yml`: the **iOS screenshots** workflow posts a comment on it showing every screen, and updates that comment on each push. The images are kept on the `screenshots` branch, one folder per pull request. The workflow can also be run from the Actions tab; the full-size images are in the run's `screenshots` artifact, which holds iPhone and iPad simulator screenshots of the practice, answered, progress and settings screens, with the iPad in both portrait and landscape. Debug builds accept `-screenshot <scene>` as a launch argument to produce them; the landscape shots come from the `EarTrainerUITests` UI test, which rotates the simulator.

Pull requests that touch the web UI (`web/src/ui/`, `web/src/main.ts` or `web/index.html`) get their own comment from the **Web screenshots** workflow: the same four screens of the web app in Chromium at phone, iPad-landscape and desktop sizes. To take them locally, run `npm run build` and then `npm run screenshots -- <output-dir>` in `web/`.

## Roadmap

The MVP covers single notes in major keys. Later phases add minor keys, melodies, chord functions and progressions, and answering by MIDI controller or by singing.

The design and its reasoning are in [`docs/`](docs/README.md): the [main proposal](docs/proposals/ear-trainer.md), the [web version proposal](docs/proposals/web-version.md), a [decision log](docs/memory/decisions.md) and the [current status](docs/memory/status.md).

## License

EarTrainer is free to use and will stay free. The code is under the [EarTrainer License](LICENSE): anyone may use, change and share it, but nobody may charge for it or for access to it, or earn money from it, including through ads. Donations toward hosting costs are fine, and teachers and schools may use it in paid lessons as long as students don't pay for the app itself. It is not an open-source license.

Versions published before 20 Dec 2026 were released under the MIT License. Third-party audio keeps its own license, listed under Credits.

## Credits

The piano samples in `web/public/samples/piano/` come from the [Salamander Grand Piano](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) by Alexander Holm, as packaged by FreePats, and are licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). We changed them: 18 notes were taken from one velocity layer, mixed to mono, trimmed to 4 seconds with a fade-out, normalized and converted to AAC. `scripts/make-piano-samples.sh` rebuilds them from the original release. Both apps also trim their leading silence and normalize them when loading.
