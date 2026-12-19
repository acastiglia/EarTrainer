# Ear Trainer: functional pitch training proposal

Dec 18, 2026

## Summary

Ear Trainer teaches people to hear every note as a **function within a key** (the tonic, the leading tone, the flat sixth) instead of as a distance from the previous note. Each question first establishes a key, then asks what scale degree a note, melody or chord occupies, and answers by resolving it to the tonic. The app targets iPhone, iPad and Mac from one SwiftUI codebase.

## Training method

Every question follows the same loop, so the ear always judges a note against a tonal centre it has just heard.

1. **Establish the key.** A short I–IV–V–I cadence, or a tonic drone under the whole question, establishes a major key. Minor keys (i–iv–V–i) arrive in phase 2.
2. **Play the target.** One note inside that key. Melodies and chords come in later phases.
3. **The learner answers.** They play the note on an on-screen piano keyboard. Its keys are labelled with solfège or numbers for the current key (this should be configurable).
4. **Resolve.** The app plays the target walking stepwise to the nearest tonic (ti–do, fa–mi–re–do, le–sol). Resolution is the core of the method: it teaches what each degree *wants to do*, and plays after every answer, right or wrong.
5. **Next question.** A new target in the same key, and a new key every few questions.

Three rules keep the training relative rather than absolute:

- The key changes often and lands on any of the 12 tonics, so no fixed pitch becomes a crutch.
- Each question can be replayed, and the cadence on its own can be replayed too.
- There is no time pressure by default. Speed rounds are optional, for later levels.

## Comparison with conservatory training

The app’s method is closest to Berklee’s: movable-do, key-centred hearing. Juilliard builds on fixed-do instead. Both schools pair hearing with singing, rhythm and dictation, which the app does not cover yet.

|  | Berklee | Juilliard | This app |
| --- | --- | --- | --- |
| Solfège | Movable do: the tonic is always do ([Berklee Online](https://online.berklee.edu/courses/ear-training-fundamentals), [ET-231](https://college.berklee.edu/courses/et-231)) | Fixed do: do is always C ([a Juilliard instructor’s course page](https://www.emiferguson.com/eartraining)) | Movable do or numbers, with note names as an option |
| Core skills | Sight-singing, plus transcribing rhythms, melodies and harmony ([Ear Training Core](https://college.berklee.edu/node/2464596)) | Rhythm, pitch and musical structure in a required, performance-based class ([Juilliard](https://juilliard.edu/music/classroom-departments)) | Recognising pitch only, for now |
| Production | Singing is central | Singing is central | Planned “sing or play it back” mode once audio input exists |
| Repertoire | Tonal, jazz and popular | Tonal and post-tonal | Tonal at first; intervals kept for post-tonal music |

Research supports both directions. Hearing scale degrees in context is the basis of Karpinski’s model of melodic dictation ([Castro, JMTP](https://journals.ou.edu/jmtp/article/download/607/1438/1429); [*Aural Skills Acquisition*](https://academic.oup.com/book/48998)). Interval identification still predicted dictation scores in one study ([Nichols & Springer](https://pel.psu.edu/files/2021/05/NicholsSpringer.pdf)), so intervals stay in the app as a later module rather than being dropped.

I found no published source confirming whether Berklee teaches do-based or la-based minor. The app’s do-based default is chosen to fit the functional method, where the tonic is always do.

## Functionality

Four exercise types are planned, all built on the loop above. The MVP ships only the first, scale degrees, in major keys; the others follow in the phases below.

| Exercise | The learner hears | The learner answers | Example progression |
| --- | --- | --- | --- |
| Scale degrees | One note after the cadence | Its degree | do–mi–sol → all 7 diatonic → chromatic → two octaves |
| Melodies | 2 to 8 notes | Each degree, in order | 2 diatonic notes → longer phrases → chromatic notes and leaps |
| Chord functions | One chord in the key | Its Roman numeral | I, IV, V → all diatonic triads → sevenths, secondary dominants, borrowed chords |
| Progressions | 3 to 8 chords | Each numeral, in order | I–IV–V–I → ii–V–I and common pop or jazz loops |

Each exercise gains minor keys in phase 2, and modes come later. Around the exercises:

- **Levels and free practice.** The MVP offers free practice with three preset degree sets: do–mi–sol, all diatonic and chromatic. Phase 2 adds a guided path of levels, where each level unlocks the next once accuracy holds steady.
- **Adaptive selection.** From phase 2, degrees the learner confuses come up more often. The MVP picks degrees at random but already records confusions.
- **Progress.** Accuracy per degree and the most common confusions in the MVP. Per-chord accuracy and a streak of practice days come later.
- **Daily session.** Later, a short default session of 20 to 30 questions, so practice fits in a few minutes. The MVP practises without a fixed length.

## UI

The whole UI is built around one practice screen, where the learner spends nearly all their time.

- **Home.** In the MVP, tabs for Practice and Progress, plus Settings (a tab on iPhone and iPad, a Settings window on Mac). Today’s session and the level path join the home screen in later phases.
- **Practice screen.**
  - Top: the key, the practice set, a replay control for the note and one for the cadence, and the session’s score.
  - Bottom: a piano keyboard spanning about two octaves. The tonic is highlighted, and each key carries its degree label for the current key, so the labels move when the key changes.
  - After an answer, the target key lights up, and each key of the resolution lights in turn as it plays. Smooth animation comes in phase 2, along with melodies filling in one slot at a time.
- **Progress.** A grid of degrees showing accuracy, plus a list of the learner’s most common confusions (such as “you hear le as sol”).
- **Settings.** Labels as solfège, numbers or note names (minor keys use do-based solfège by default, with la-based as an option), note length, and cadence or drone. The instrument sound, keys and range join in later phases.

On Mac, keyboard shortcuts cover every action: the A–K row of the computer keyboard as piano keys, Space to replay and Return to continue. In landscape on iPhone and iPad, the keyboard widens to show more keys. The app supports Dynamic Type and VoiceOver, and colour is never the only cue for right or wrong.

## Architecture

The app keeps the draft’s split. A Foundation-only core package holds all the music and training logic and is testable on any platform. A thin SwiftUI and AVFoundation layer handles screens and sound.

*Diagram: All training logic lives in a core package that the app drives (architecture · app layer over a platform-independent core)*

**Core package (`EarTrainerCore`)**

- *Theory:* `Key` (major keys in the MVP, with a mode added in phase 2), `ScaleDegree` (diatonic and chromatic, with solfège and number names), `RomanNumeral` (phase 3), and voicing rules.
- *Context and resolution:* generates the cadence or the drone for a key, and the stepwise path from any degree to the nearest tonic.
- *Exercises:* one generator per exercise type. Each returns a `Question` of timed note events plus the expected answer, which can be one degree or a sequence.
- *Curriculum and scheduler:* level definitions, unlock rules, and weighting toward weak degrees, all in phase 2. The MVP has three fixed presets and random selection.
- *Statistics:* per-degree accuracy and confusions. This already exists in the draft.

**App layer**

- *Practice session:* an `@Observable` model that drives the loop (context, target, answer, resolution, next) and talks to the audio engine.
- *Answer input:* a protocol that turns a key press into a pitch. The on-screen keyboard is the first implementation. MIDI controllers (through CoreMIDI) and pitch detection on audio input slot in later, with no change to the practice loop.
- *Audio:* `AVAudioEngine` with an `AVAudioUnitSampler` for a sampled piano, from phase 2. The MVP plays the draft’s synthesizer through AVAudioEngine; it stays afterwards as the fallback and as a lightweight alternative.
- *Persistence:* in the MVP, settings and statistics saved as JSON on the device. SwiftData for history, with optional iCloud sync through CloudKit, comes in phase 5.

**Carried over from the draft:** the package layout, XcodeGen setup, CI, `Pitch`, `SeededRandomNumberGenerator`, `Statistics`, `ToneRenderer` and the app shell. **Replaced:** the interval, chord and scale quizzes and their settings.

## Phasing

The first release proves the core loop with single notes, and each later phase adds one exercise type on the same engine.

1. **MVP: one loop, done well.** Single-note scale degrees in major keys. A cadence or a drone sets the key, the learner answers on the on-screen keyboard, and the resolution plays. Free practice uses three preset degree sets (do–mi–sol, all diatonic, chromatic). Per-degree accuracy is saved on the device, and the synthesizer provides the sound. iPhone, iPad and Mac.
2. **Minor keys and melodies.** Minor keys, multi-note melodies, a guided level path, adaptive weighting of weak degrees, and a sampled piano.
3. **Harmony.** Chord functions and progressions in Roman numerals.
4. **Production and input.** A “sing or play it back” exercise, answering from a MIDI controller, and audio-interface or microphone input through pitch detection.
5. **Further modules.** Rhythmic dictation, interval recognition without a key (for post-tonal music), modes, iCloud sync, and practice reminders.

**MVP cuts, approved on 18 Dec 2026.** Each cut defers a feature without blocking it later.

| Cut from the MVP | Moves to | What it saves |
| --- | --- | --- |
| Minor keys | Phase 2 | Minor cadences, the minor-solfège setting and a second set of degree labels |
| Guided levels and unlock rules | Phase 2 | Curriculum design and tuning; the presets cover early practice |
| Adaptive weighting | Phase 2 | A scheduler; random selection is enough at first |
| Sampled piano | Phase 2 | Sourcing and licensing samples, plus 5–30 MB of app size; the synthesizer already works |
| SwiftData and iCloud | Phase 5 | A database schema and sync; the draft’s JSON statistics store already works |
| Octave matching | Not planned | Grading compares scale degrees, so any octave counts |
| Searching on the keyboard | Phase 2 setting | Each key press submits an answer, so the MVP has a single interaction model |
| Resolution animation | Phase 2 | Keys light in turn, with no animation work |

**Piano sound in phase 2.** The plan is to bundle one piano SoundFont (`.sf2`) and load it into `AVAudioUnitSampler`, so iOS and macOS sound the same.

- **Built-in sounds:** macOS includes a General MIDI bank (`gs_instruments.dls`, inside Core Audio) with a usable grand piano. iOS offers apps no equivalent, so it would leave the iPhone and iPad versions without a piano.
- **GarageBand:** its instruments are not exposed to other apps, and its licence doesn’t allow redistributing the samples.
- **Candidates:** the Salamander Grand Piano (Creative Commons), the piano from the FluidR3 or GeneralUser GS General MIDI sets, or a small public-domain or CC0 upright. Check each licence before shipping, including any credit it requires.
- **Size:** the exercises need about three octaves and two or three loudness levels. A trimmed SoundFont should fit within roughly 20 MB, against hundreds of MB for a full grand.
- **Fallback:** the synthesizer stays in the app as the default if the SoundFont fails to load, and as a lightweight sound option.

**Staff notation after the MVP.** Once the MVP has been tested on a device, a “Show staff” setting adds a grand staff that shows each question as it plays. The piano keyboard stays the way to answer; the staff only displays what happens.

- **Before the target:** the key signature, plus the cadence’s four chords, or the drone as a held tonic and fifth in the bass clef.
- **On an answer:** the pressed key appears as a note at the octave played, with any accidental the key signature needs. A correct note turns green. A wrong one turns red, and the correct note appears beside it in green, at the target’s octave.
- **Resolution:** its notes are drawn one at a time as they play, in step with the lit keys.
- **Core:** staff placement is pure logic, testable on Linux: the line or space for each spelled note, accidentals against the key signature (naturals and double flats included), ledger lines, key signature layout in both clefs, and offsetting chord notes a second apart. `Key` already spells notes by function.
- **App:** a SwiftUI `Canvas` drawing glyphs from the Bravura music font (SIL Open Font License), since Apple has no notation framework. The CI screenshots check the layout.
- **Layout:** on iPad the staff fills the space above the keyboard. iPhone portrait has no room for both, so the setting is off there by default.
- **Deferred:** answering by tapping the staff, since a tap cannot say which accidental is meant.

The phases have no dates yet.

## Decisions and open questions

**Decided on 18 Dec 2026**

- **Audience:** personal use first, while keeping an App Store release possible later.
- **Labels:** solfège, numbers or note names, chosen in Settings. Minor keys use do-based solfège by default, with la-based as an option.
- **Input:** an on-screen piano keyboard. MIDI controllers and audio-interface input come later.
- **MVP scope:** single notes in major keys, with the cuts listed under Phasing.
- **Key context:** a cadence by default, with a drone as an option.
- **Later modules:** a sing-or-play-it-back exercise, rhythm, and interval recognition for post-tonal music.

**Still open**

Nothing for the MVP.

## Future work: realistic sound

Added 19 Dec 2026. The built-in synthesizer is the only sound today. Three ways to make it more realistic were compared; option 3 is in progress, and options 1 and 2 are kept here as future work.

1. **Recorded piano samples.** Bundle a small set of recorded grand piano notes, such as the Salamander Grand Piano (CC-BY 3.0, credit required), and play them through a small sampler of our own: pick the nearest recorded note, repitch it by playback rate, and apply the same envelope as today. About one sample every minor third over the keyboard's range, at one or two loudness levels, trimmed and compressed to Opus or AAC, comes to roughly 0.5–1 MB.
   - *Web:* decode the samples once, then render each question with an `OfflineAudioContext` so playback stays a single buffer, as it is now.
   - *Native:* load the same files into `AVAudioEngine`, either through `AVAudioUnitSampler` or by mixing buffers in the existing renderer.
   - *Testing:* the core keeps deciding which notes play and when; only the sample lookup and mixing are new, and they can be checked against short synthetic test samples.
2. **A General MIDI SoundFont.** Bundle a SoundFont such as FluidR3 (MIT licence) and play it with `AVAudioUnitSampler` natively and a SoundFont player on the web. It brings other instruments for free (for example a string pad for the drone), but full banks run to many MB, so it would be trimmed to the instruments used (1–3 MB), and two different players make the native and web sound harder to keep identical.
3. **A better synthesizer (in progress).** Improve the additive synthesizer: per-partial decay, slight inharmonicity, more partials in the bass, a short hammer noise, and a light reverb. It needs no download and stays fully deterministic and testable in both cores, but it can only approach a real piano. A possible later improvement is rendering at 22.05 kHz instead of 44.1 kHz: the sound has almost nothing above 10 kHz, so this would halve render time with little audible change.

| | 1. Recorded samples | 2. SoundFont | 3. Better synth |
| --- | --- | --- | --- |
| Realism | High | Medium, depends on the font | Medium, with a ceiling |
| Download size | About 0.5–1 MB | 1–3 MB once trimmed | None |
| Effort | Medium: a small sampler in each app | Medium: two different players | Low to medium |
| Same sound on web and native | Yes, same files and logic | Harder: two SoundFont players | Yes, checked by shared fixtures |
| Other instruments | No | Yes | Only what we synthesize |
| Licence | CC-BY 3.0, credit in the app | MIT | None |

**Recommendation.** Option 1 for the piano, keeping option 3's synthesizer for the drone and as the fallback if samples fail to load. This replaces the phase 2 plan above of a large SoundFont in `AVAudioUnitSampler`: a sampler of our own keeps the web and native apps sounding the same.

**Status, 19 Dec 2026.** Options 3 and 1 are built: struck notes play recordings of the Salamander Grand Piano (velocity layer 10 of 16), and the synthesizer plays the drone and is the fallback. Option 2 remains future work.

### Future update: velocity layers

The Salamander piano was recorded at 16 velocities. A softer layer is darker and rounder; a louder one is brighter, with a harder hammer strike. The app sets each note's volume itself, so the choice of layer changes the tone, not the loudness. Measured on A4, the brightness of the first 50 ms (spectral centroid) rises with the layer:

| Layer | Brightness | Character |
| --- | --- | --- |
| 4 | 622 Hz | Soft and mellow; the hammer is barely heard |
| 7 | 775 Hz | Warm and gentle |
| 10 (shipped) | 869 Hz | Medium; a clear but not hard attack |
| 13 | 971 Hz | Brighter and more articulate |
| 16 | 1258 Hz | Hard and bright; a clear hammer strike |

Two updates are possible:

1. **A different single layer.** Rerun `scripts/make-piano-samples.sh` with another layer. The size stays about 800 KB and no code changes.
2. **A soft layer for quiet notes.** Add layer 4 (or similar) and play notes below a loudness threshold from it, such as the cadence chords at 0.35, so the accompaniment sounds gently played and the target stands out. This adds about 800 KB, a second set of files, and a layer choice in `PianoSamples` (by `event.level`) in both cores, covered by the cross-core fixture.

Comparison clips of each layer, and of soft chords with medium notes, were rendered on 19 Dec 2026; the choice is still open.
