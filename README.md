# Ear Trainer

An ear training app for iPhone, iPad and Mac, built with SwiftUI. It plays an interval, chord or scale and asks you to name it, keeping score in the current session and tracking your accuracy for each item over time.

## Features

- **Intervals**: minor second through octave, played ascending, descending or together.
- **Chords**: triads (major, minor, diminished, augmented) and seventh chords (dominant, major, minor, half-diminished, diminished).
- **Scales**: major, the three minors, the modes, both pentatonics and blues.
- **Settings**: choose which items and playback styles each exercise uses, plus note length and register.
- **Progress**: lifetime accuracy for every item, saved on the device.
- Sound comes from a small built-in synthesizer, so the app ships no audio files.
- Keyboard shortcuts on Mac: <kbd>Space</kbd> replays, <kbd>Return</kbd> moves to the next question.

## Project layout

```
project.yml                  XcodeGen spec: one multiplatform app target (iOS 17+, macOS 14+)
App/                         SwiftUI app shared by iOS and macOS
  EarTrainerApp.swift        App entry point; macOS gets a Settings window
  AppModel.swift             Settings and statistics, saved to UserDefaults
  AudioPlayer.swift          Plays rendered audio through AVAudioEngine
  ContentView.swift          Sidebar navigation
  ExerciseView.swift         The quiz screen
  SettingsView.swift         Exercise and playback options
  ProgressScreen.swift       Per-item accuracy
Packages/EarTrainerCore/     Platform-independent Swift package
  Pitch.swift                MIDI pitches, names, frequencies
  Theory.swift               Intervals, chord qualities, scale types
  Exercise.swift             Exercise kinds, answers, questions, settings
  QuestionGenerator.swift    Random question generation (seedable)
  Statistics.swift           Session score and lifetime statistics
  ToneRenderer.swift         Additive synth that renders notes to PCM samples
```

All music logic lives in `EarTrainerCore`, which depends only on Foundation. It builds and tests on macOS and Linux without Xcode.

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

## Ideas for next steps

- Let the user tap any choice after answering to hear it from the same root.
- Melodic dictation and chord progressions (I–IV–V–I and so on).
- Spaced repetition that weights questions toward weak items (`Statistics.weakest(among:)` is a start).
- Sampled piano sound through `AVAudioUnitSampler`.
- iCloud sync of progress.
