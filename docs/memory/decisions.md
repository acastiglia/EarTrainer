# Decisions

Settled decisions and the reason for each, newest last. Change one only after discussing it, and then update the entry rather than adding a contradicting one.

## Product

- **Functional hearing, movable do.** Every question first sets a key with a cadence or drone; the learner names the scale degree. Any octave counts. See [the proposal](../proposals/ear-trainer.md).
- **Resolution after every answer.** The target walks stepwise to the nearest tonic, right or wrong.
- **MVP scope.** Single notes in major keys; minor keys, levels, adaptive weighting and sampled sound wait for phase 2.

## Architecture

- **Foundation-only Swift core.** All theory, question generation, scoring and audio rendering live in `Packages/EarTrainerCore`, so it builds and tests on Linux.
- **Web is a TypeScript port, not WebAssembly.** The core is small, so a port costs less than a Swift–JavaScript bridge. Revisit if phase 3 harmony grows the core. See [the web proposal](../proposals/web-version.md).
- **Plain TypeScript Web Components**, no UI framework, for a small bundle and a simple build.
- **Shared fixtures keep the cores identical.** The Swift `FixtureTests` write `fixtures/*.json`; the web tests read them. A behaviour change regenerates the fixtures and updates both cores in the same PR.
- **GitHub Pages** hosts the web app, deployed from main by `web.yml`. The repo is public.

## Audio

- **Rendered, not streamed.** Each prompt is rendered to one PCM buffer by `ToneRenderer` and played as a whole.
- **Fixed gain.** Each note's gain is `peak / (1 + reverbLevel)` (synth partials are normalised to sum to 1; recordings to a peak of 1), and a mix is scaled down only if it would clip, so the target note is as loud after a cadence as when played alone. The cadence voices play at 0.35.
- **Web audio wakes on every play.** The player resumes the `AudioContext` before each sound and replaces a closed or stuck one, because iOS Safari suspends it when the page loses focus.
- **44.1 kHz sample rate, for now.** Kept on 19 Dec 2026 when the piano-like synthesizer landed. 22.05 kHz would halve render time and is listed as a possible improvement in `status.md`.
- **Recorded piano through our own sampler.** Struck notes play recordings of the Salamander Grand Piano (Alexander Holm, CC BY 3.0, via FreePats): 18 files, one velocity layer, every minor third from A2 to C7 (the spacing it was recorded at), so no note is shifted by more than a semitone. Each is 4 s of mono 48 kHz AAC, about 800 KB in all; `scripts/make-piano-samples.sh` rebuilds them. The files live once, in `web/public/samples/piano/`; the Xcode project bundles that folder.
- **Sampler in the cores** (`PianoSamples`, `PianoRenderer`), not Web Audio or `AVAudioUnitSampler`, so both apps still render one buffer offline, stay identical (`fixtures/piano-render.json`) and share the synth's fixed gain and reverb. Each pitch plays the nearest recording, resampled linearly, with a 0.25 s linear release.
- **The synthesizer stays** for drones (a recording decays, a drone must not), as the fallback while samples load or if they fail, and as the Synthesizer choice under Settings › Sound.

## Practice

- **Degree first, then octave.** The question generator picks a degree uniformly (never the previous one), then one of that degree's notes, so note sets with two dos don't favour the tonic. This scales to sets spanning more octaves.
- **New key every five questions**, any of the 12 tonics. Each practice session starts a fresh key, so with 10, 20, 30 or 50 questions every key gets a full five.
- **Arpeggio prompt order.** With the key arpeggio on, a new key plays cadence, arpeggio, cadence, then the target (or drone with the arpeggio over it), so the arpeggio doesn't give the answer away.
- **One-octave keyboard by default** for beginners, with two octaves as a setting. Both run up from the tonic of the current key (widened to a white key at each end), so any note in octave 0 or 1 is on the keyboard. Notes outside the exercise are dimmed by default.
- **Note sets replace presets.** The notes an exercise asks for are a `NoteSet` (id, title, notes in octave 0 or 1, at least two distinct degrees, sorted by pitch above the tonic). The old presets are built-in sets with the same ids. Settings store `noteSetID`, read the old `preset` key, and an unknown id falls back to Do, Mi, Sol. An exercise's identity is its notes, context, cadence frequency and target range, for example `0.0,4.0,7.0|cadence|every|oneOctave`. See [the proposal](../proposals/note-sets-and-levels.md).

- **Custom note set rules live in both cores** (`CustomNoteSets.swift`, `customNoteSets.ts`, checked by `fixtures/custom-note-sets.json`): the `custom-` id prefix, decoding a stored list, resolution, default titles, the two-octave keyboard rule and the Hear It preview in a given key. Storage, random ids and the random key stay in each app. Both apps save the same JSON, a list of id, title and notes: the web under `earTrainer.noteSets` in localStorage, the native app under `noteSets` in UserDefaults. Entries that are malformed, invalid, repeat an id or lack the `custom-` prefix are skipped on load. Ids are `custom-` plus a random UUID, so they can't collide with built-in ids. An unknown or deleted `noteSetID` resolves to Do, Mi, Sol.
- **Note set editor details.** A new set starts empty. Its default name is the notes' solfège in pitch order, capitalised, without octave marks, as the built-in titles are ("Do, Mi, Sol, Do"); it follows the notes until a name is typed, and clearing the name makes it follow again. Octave-1 keys show a prime (re′) and are read as "Upper re". Start from chips fill octave 0 only. Deleting asks to confirm. On the web, New Note Set… and Edit are on the start card only; the question header's picker lists custom sets but can't open the editor mid-session. The native app has no start card or sessions yet, so its one Notes picker, in the practice header, offers both; a change of set takes effect at the next question.
- **The keyboard follows the note set.** While the chosen set has an octave-1 note other than upper do, practice shows the key-relative two-octave keyboard whatever the range setting; otherwise the setting applies. The native app has no range setting and otherwise keeps its fixed C4–C6 keyboard; it follows the set of the question on screen.
- **Session history details.** Records are JSON with ISO 8601 strings for times (both cores keep them as strings, so they round-trip unchanged); the settings snapshot leaves out `practiceKey` for a random key, `questionCount` for unlimited and `level` off a path. Until the two-octave target range exists, every exercise's target range is `oneOctave`, whatever keyboard is shown; the snapshot's `keyboardRange` is the keyboard shown. A session that never reaches a fixed last question is ended early; an unlimited one never is. Choosing other notes mid-session splits it: the part before is saved as its own session, ended early. Response time runs from the end of the question's first prompt (replays don't restart it), clamped at 0. A personal best needs at least one earlier session of the exercise with as many answers or more; a first session isn't one. Moved degrees use every answer of the exercise, including those of sessions too short to compare, and ties order larger changes first, then lower degrees. The trend skips short sessions and averages session accuracies, as the comparison does.
- **Session summary wording.** "85%, up from 72% over your last 5 Do, Re, Mi, Fa sessions with a cadence" ("in your last … session" for one, "level with" when the rounded percentages match), "Your first … session" with no earlier comparable session, "New personal best", and degrees as "ti: 55% → 80%" in solfège, or numbers when they are the first label style. Sessions under 5 answers show none of the comparison lines, but still the degrees that moved.

## Process

- **Screenshots per UI.** Pull requests that change a UI get a comment with screenshots of only that UI (`ios-screenshots.yml`, `web-screenshots.yml`); images live on the `screenshots` branch.
- **Parallel work in worktrees**, one per task, with shared interfaces defined in the briefs.
