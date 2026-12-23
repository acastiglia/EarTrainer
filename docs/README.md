# Docs

Design documents and project memory for Ear Trainer, written for both people and AI agents working on the repo.

| Folder | What it holds | When to update it |
| --- | --- | --- |
| [`manual/`](manual/) | The user manual for learners | When a change alters what learners see or do |
| [`contributing/`](contributing/) | Developer documentation: philosophy, architecture, the learning path and possible future work | When a change alters how the code is organised, how the path is configured, or what might come next |
| [`proposals/`](proposals/) | Design proposals: the reasoning behind the app and its larger features | When a design changes, or a new feature needs a write-up before code |
| [`memory/`](memory/) | Short, current notes: decisions made and the state of the work | At the end of any change that settles a decision or changes what is built |

## User manual

- [User manual](manual/README.md): how to use the web app, for learners.

## Developer documentation

- [Contributing](contributing/README.md): where to start, and what to do before a pull request.
- [Philosophy and architecture](contributing/architecture.md): what the app is for, its layers, and what happens in a question.
- [The learning path](contributing/learning-path.md): how curricula, courses and mastery are defined, and how to change them.
- [Possible future work](contributing/future-work.md): ideas by theme, with links to their designs.

## Proposals

- [Scale-degree ear training](proposals/ear-trainer.md): the training method, features, architecture and phases of the app, and future work on realistic sound.
- [Static web version](proposals/web-version.md): how the web app ports the core and where it is hosted.
- [Session history](proposals/session-history.md): recording each practice session, comparing it with earlier ones on the same exercise, and showing progress over time.
- [Progressive exercises](proposals/progressive-exercises.md): a guided path of levels from the tonic triad to all twelve degrees, with unlock rules and weighting, based on Berklee, Kodály and research.
- [Custom note sets and levels](proposals/note-sets-and-levels.md): note sets learners can make, levels and paths built on them, the UI for both, and the implementation plan.
- [More instrument sounds](proposals/instrument-sounds.md): guitar, organ, voice and others from openly licensed samples, their licences and size, how they would be cut down, and the plan for Settings › Sound.
- [Note set packs](proposals/note-set-packs.md): named collections of note sets (bluegrass, blues, pentatonic, modes, jazz chord tones, chord colours) that learners add from the Notes picker, without lengthening it.
- [One codebase for every platform](proposals/platforms.md): making the web app installable and offline, wrapping it with Capacitor or Tauri for app stores and desktops if wanted, and freezing the SwiftUI app.
- [Curricula, courses and exercise types](proposals/curriculum.md): courses with an objective and exercises that are all melodies of 1 to 6 notes (naming a note is the one-note melody), with room for other exercise types later, difficulty, mastery and a planner that weights what comes next; web only at first.
- [A simpler, less wordy UI](proposals/ui-simplification.md): visuals over numbers, details on tap and explanations in place the first time something matters, screen by screen, with the explanation copy in one module; web only.

The first two proposals began as shared Claude Docs; the copies here are the ones to read and change. Date each change to a decision, and record it in `memory/decisions.md` too.

## Memory

- [Decisions](memory/decisions.md): a log of settled decisions and why, newest last. Read it before changing anything it covers.
- [Status](memory/status.md): what is built on each platform, what is in progress and what comes next.

Keep these files short and factual. Replace stale lines rather than appending corrections, and don't record personal details about anyone.
