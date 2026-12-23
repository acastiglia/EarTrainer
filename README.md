# Ear Trainer

Ear Trainer is a scale-degree ear training app. It teaches you to hear each note by its place in the key, the way movable-do solfège does, rather than as an interval from the previous note. It comes as a web app and as a SwiftUI app for iPhone, iPad and Mac.

**Try the web app: <https://acastiglia.github.io/EarTrainer/>**

New here? Read the [user manual](docs/manual/README.md). Want to help? See [Contributing](#contributing).

## How it works

Each question:

1. Establishes the key, either by playing an I–IV–V–I cadence or a drone on the tonic.
2. Plays one note in that key.
3. You press the key on the on-screen piano keyboard where you think the note sits. Any octave counts.
4. The key you pressed sounds its own note, right or wrong. Then the notes walk stepwise to the nearest tonic, lighting each key as they sound: from the right note after a wrong answer, from the next step after a right one.

The key changes every five questions, so no fixed pitch becomes a crutch. On the web, a new key is introduced by playing its I arpeggio first.

The approach follows the one popularised by Functional Ear Trainer: a cadence sets the key, then you name the note. Ear Trainer is an independent project.

## Features

### Web app

- A guided **Path** of 13 lessons through major keys, from do and sol to all twelve degrees over a drone, each adding a note or two. Every exercise is a melody of 1 to 6 notes after a cadence or over a drone: naming a note is the one-note melody. From lesson 2, the first lessons mix single notes with short melodies, melodies with notes filled in, and notes over a drone. A lesson card shows the objective, the notes, each exercise with its difficulty and status, and the points toward passing; the app suggests the next lesson once one is passed. Nothing is locked, so you can practise any lesson. See the [manual](docs/manual/README.md#path-and-free-practice).
- **Free practice** with any note set and setting: seven built-in sets from do–mi–sol to all twelve degrees, and your own sets, made by toggling keys over two octaves.
- **Notes per question** in Free practice: 1 (name the note) to 6, from the chosen set, a melody entered note by note, after a cadence, over a drone, or either at random, drawn for each key. From 2 notes, **Missing notes** fills part of the melody in: you hear it, then play along, and it waits at each gap for your note.
- Practice options: a fixed or random key, 10, 20, 30, 50 or unlimited questions, a cadence or drone, a one- or two-octave keyboard, auto-advance, the I arpeggio on a new key, how often a note may repeat, dimming keys outside the exercise, and replay buttons for the notes, the key and the arpeggio.
- Keys can be labelled with any combination of solfège syllables, scale degree numbers or note names.
- At the end of a session, a summary that compares it with your recent sessions of the same notes, marks a personal best and lists the degrees that recently got better or worse. A Progress screen shows lifetime accuracy per degree and your most common mix-ups.
- A recorded grand piano (see [Credits](#credits)), with a small built-in synthesizer as the fallback while the samples load, and as a choice under Settings.
- Computer keyboard shortcuts: the A–K row plays piano notes, Space replays the note, Return moves to the next question and Escape ends the session.
- Everything is stored in your browser; there is no account and nothing is sent anywhere.

### Native app (iPhone, iPad, Mac)

The native app currently has fewer features than the web app. It has the Practice, Progress and Settings screens, the on-screen keyboard (and the A–K row on Mac and with an iPad hardware keyboard), Replay Note and Replay Key, solfège, number or note-name labels, a cadence or drone, the recorded piano, your own note sets, accuracy per degree, and iPad layouts in both orientations. It does not yet have the Path, session history, practice options or the key arpeggio. It builds in CI but has not yet been run on a device. See [`docs/memory/status.md`](docs/memory/status.md).

## Project layout

```
project.yml                  XcodeGen spec: one multiplatform app target (iOS 17+, macOS 14+)
App/                         SwiftUI app shared by iOS and macOS
Packages/EarTrainerCore/     Foundation-only Swift package: keys, scale degrees, cadences,
                             resolutions, question generation, statistics and the synthesizer
web/                         Web version: TypeScript port of the core plus the web UI, built with Vite
fixtures/                    JSON test cases written by the Swift tests and checked by both cores
web/public/samples/piano/    Recorded piano notes, played by both apps (the Xcode project bundles this folder)
scripts/                     Piano sample and screenshot helper scripts
docs/                        User manual, developer documentation, design proposals and project memory (decisions and status)
```

All music and training logic lives in `EarTrainerCore` (Swift) and its TypeScript port in `web/src/core`, which build and test without Xcode. The app layers handle screens, input and audio playback. The web UI is plain TypeScript Web Components with no UI framework.

## Getting started

### Web

You need Node 22.

```bash
cd web && npm ci && npm run dev
```

Then open the address Vite prints. To build the site into `web/dist`, run `npm run build`.

### Native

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

Web tests and type check:

```bash
cd web && npm test && npm run typecheck
```

The Swift core's tests run from the command line, on macOS or Linux:

```bash
swift test --package-path Packages/EarTrainerCore
```

They also run from Xcode with **Product › Test** on the EarTrainer scheme.

CI (`.github/workflows/ci.yml`) runs the core tests on Linux. It doesn't build the app for iOS or macOS while the SwiftUI app isn't under active development. The `Web` workflow runs the web tests and build on pull requests, and deploys to GitHub Pages from main.

Both cores are checked against `fixtures/`. After changing the Swift core's behaviour, regenerate the fixtures and commit them:

```bash
UPDATE_FIXTURES=1 swift test --package-path Packages/EarTrainerCore
```

### Screenshots

To see the iOS UI without a Mac, run the **iOS screenshots** workflow from the Actions tab. It no longer runs on pull requests while the SwiftUI app isn't under active development. The images are in the run's `screenshots` artifact, which holds iPhone and iPad simulator screenshots of the practice, answered, progress and settings screens, with the iPad in both portrait and landscape. Debug builds accept `-screenshot <scene>` as a launch argument to produce them; the landscape shots come from the `EarTrainerUITests` UI test, which rotates the simulator.

Pull requests that touch the web UI (`web/src/ui/`, `web/src/main.ts` or `web/index.html`) get their own comment from the **Web screenshots** workflow: the main screens of the web app in Chromium at phone, iPad-landscape and desktop sizes. To take them locally, run `npm run build` and then `npm run screenshots -- <output-dir>` in `web/`.

## Contributing

Issues and pull requests are welcome at <https://github.com/acastiglia/EarTrainer>; the web app links there too, from Settings › About › Source code. Before you start:

- Start with the [developer documentation](docs/contributing/README.md): the philosophy, the architecture and how the learning path is configured.
- Read [`CLAUDE.md`](CLAUDE.md) for the conventions, and the [decision log](docs/memory/decisions.md) and [status](docs/memory/status.md) so you know what has been settled and what is in progress.
- Keep the Swift and TypeScript cores' behaviour identical, checked through `fixtures/`. The exception is the course work, which is web-only until its design settles.
- For a larger feature, write or update a proposal in [`docs/proposals/`](docs/proposals/) first.
- Run the tests (above) before opening a pull request. Changes to a UI get screenshots from CI.

## Documentation

- [User manual](docs/manual/README.md): how to use the web app.
- [Developer documentation](docs/contributing/README.md): the architecture, the learning path and possible future work.
- [Design proposals](docs/proposals/): the reasoning behind the app and its larger features.
- [Decision log](docs/memory/decisions.md) and [status](docs/memory/status.md): what has been decided and what is built.
- [`docs/README.md`](docs/README.md): the index of all of the above.

## Roadmap

Planned, and not yet available in the app: the rest of the Scale degrees course: lessons 6 onward, and a Progress screen by lesson ([proposal](docs/proposals/courses.md)); more instrument sounds ([proposal](docs/proposals/instrument-sounds.md)); packs of ready-made note sets ([proposal](docs/proposals/note-set-packs.md)); and one codebase for every platform: an installable, offline web app, with app store and desktop builds from the same code if wanted, and the SwiftUI app frozen ([proposal](docs/proposals/platforms.md)). A simpler, less wordy UI, with visuals instead of counts and explanations shown in place when first needed, is under way: the practice screen, the Path's start card and the lesson list are done, Progress and Settings are next ([proposal](docs/proposals/ui-simplification.md)). Later courses could cover minor scale degrees, the modes and jazz melodies, and teachers could make courses of their own to export and share ([proposal](docs/proposals/courses.md#custom-courses-later-not-in-the-plan)). Later phases add minor keys, melodies, chord functions and progressions, and answering by MIDI controller or by singing. The [status](docs/memory/status.md) lists what is next.

## License

Ear Trainer is released under the [MIT License](LICENSE).

## Credits

The piano samples in `web/public/samples/piano/` come from the [Salamander Grand Piano](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) by Alexander Holm, as packaged by FreePats, and are licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). We changed them: 18 notes were taken from one velocity layer, mixed to mono, trimmed to 4 seconds with a fade-out, normalized and converted to AAC. `scripts/make-piano-samples.sh` rebuilds them from the original release. Both apps also trim their leading silence and normalize them when loading.
