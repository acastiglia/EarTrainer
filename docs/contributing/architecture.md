# Philosophy and architecture

## Philosophy

Ear Trainer exists to make better musicians: people who hear, think and "speak" music, not only name notes. Two ideas follow from that, and design choices are weighed against both.

**Hear notes by their place in the key.** Every question first establishes a key, with a cadence or a drone. The learner then hears a note as do, or as ti pulling up to do, rather than as a distance from the note before. This is why:

- the key changes every few questions, so no fixed pitch becomes a crutch;
- answers are graded by scale degree, in any octave;
- every answer ends by walking stepwise to do, to teach where each note leads.

**Practising should feel like playing.**

- *Exercises sound like music.* Melodies may repeat notes and turn as real phrases do.
- *Answering is playing.* Every key sounds when pressed, right or wrong. When some of a melody's notes are given, the learner still plays the whole phrase, at their own pace, with the given notes named. Marks come at the end, not mid-phrase.
- *The next question is unpredictable, but learning steers it.* New and weak notes come up more often. Repeats are made less likely, not banned, because a ban is a pattern a learner can use without listening.
- *Musical material comes early.* Short melodies appear in a lesson before its single notes are mastered.

Nothing is locked, there is no account, and all data stays in the learner's browser or on their device.

The goal is stated in full in [`CLAUDE.md`](../../CLAUDE.md), and the training method in the [main proposal](../proposals/ear-trainer.md#training-method).

## The two apps

| | Web app | Native app |
| --- | --- | --- |
| Code | `web/` | `App/` and `Packages/EarTrainerCore/` |
| Built with | TypeScript, Web Components, Vite | Swift, SwiftUI, AVFoundation |
| State | The main line of development | Fewer features, not under active development |
| Has the learning path | Yes | No |

The web app is where new work goes. The owner has [decided to freeze the native app](../proposals/platforms.md#decisions), but the steps that carry this out, such as retiring the Swift tests and the rule below, haven't been done.

**Until then, the two cores must behave identically** where they overlap. The Swift tests write JSON test cases to `fixtures/`, and the web tests read them. If you change shared behaviour, such as key spelling, note sets, audio rendering or the Major keys levels:

1. Change the Swift core and its tests.
2. Run `UPDATE_FIXTURES=1 swift test --package-path Packages/EarTrainerCore`.
3. Change the TypeScript core until its tests pass against the new fixtures.
4. Commit all of it together.

Courses and lessons, the planner, exercise types and version 2 session records are exempt: they exist only on the web.

The rest of this page describes the web app. The native app has the same split, with `EarTrainerCore` as its core and `App/` as everything above it.

## Layers of the web app

```
main.ts          Creates the player, the model and the session, and hands them to the UI
  │
ui/              Web Components: screens, the piano keyboard, styles, help text
  │                talks to the app layer through the interfaces in app/contracts.ts
app/             State and side effects: settings, storage, the practice session, audio output
  │
core/            Pure logic: theory, exercises, courses, planner, mastery, audio rendering
```

Each layer may import from the ones below it, never from above.

**`core/`** has no DOM, storage or audio output. The random source for questions, the current time and the time zone are passed in, so tests are deterministic. Its main parts:

| Where | What it does |
| --- | --- |
| `key.ts`, `scaleDegree.ts`, `noteSet.ts`, `cadence.ts`, `drone.ts`, `resolution.ts` | Music theory and the notes an exercise can ask |
| `exercises/` | Exercise types: how an item is generated, played and graded. `melody.ts` decides how melodies move |
| `course/` | Courses, lessons, mastery, progress and the choice of exercise; see [The learning path](learning-path.md) |
| `planner.ts` | Picks the key, the exercise and the note weights for each item |
| `sessionRecord.ts`, `sessionHistory.ts`, `statistics.ts` | What a learner has answered, and comparisons over time |
| `toneRenderer.ts`, `pianoRenderer.ts` | Turn timed notes into audio samples |

**`app/`** connects the core to the browser:

- `AppModel` holds settings, statistics, history and the learner's note sets, and saves them. It delegates the course, progress and chosen lesson to `PracticePath`.
- `PracticeSession` runs the practice loop below.
- `SessionRecorder` collects a session's answers into a record.
- `AudioPlayer` plays the rendered audio. Much of its code works around iOS Safari suspending audio; read its header comment before changing it.
- `storage.ts` reads and writes `localStorage`, under keys starting with `earTrainer.`. The learner's note sets are handled in `customNoteSets.ts`. Missing or malformed data loads as defaults instead of failing.

**`ui/`** draws the state and passes input on. `AppModel` and `PracticeSession` send a `change` event, and screens update from their current state. There is no UI framework. Help text belongs in `explanations.ts`, so its wording stays consistent.

## What happens in a question

1. `PracticeSession` asks the `Planner` for an exercise. On the path, it chooses among the lesson's exercises; in free practice, the learner's settings define the only one.
2. The planner sets the key and note weights, and the exercise type generates an `Item`: the notes played and the notes expected.
3. The exercise type turns the item into timed `NoteEvent`s. `AudioPlayer` renders them to one buffer and plays it. A drone is separate, so it can keep sounding between questions.
4. Each key the learner presses sounds and fills the next expected note. The last one grades the item. When some of a melody's notes are given, the learner plays those too: a given note moves on only when its own degree is played, in any octave, and isn't graded, while a missing note takes any key as the answer.
5. The feedback plays: after a wrong answer the right notes, then in either case the walk to do.
6. The answer is recorded as an attempt. The planner sees it at once, so weak notes come back within the same session.
7. At the end, the session record is saved to the history, and `PracticePath` checks what it mastered and which lessons it passed.

## Choices worth knowing

| Choice | Reason |
| --- | --- |
| A TypeScript port of the core, not WebAssembly | The core is small, so a port costs less than a bridge |
| No UI framework | A small bundle and a simple build |
| Audio is rendered in the core, not built from Web Audio nodes | Both apps sound the same, and the sound can be tested. The web drone is the exception, since it has no fixed length |
| The synthesizer stays beside the recorded piano | It plays drones, which mustn't decay, and stands in while samples load |
| An `ExerciseType` interface with only one type | Naming a note is a one-note melody, so one type covers everything today; singing or chords could be others |

The [decision log](../memory/decisions.md) has the rest.

## Testing and deployment

- Web tests run with Vitest. Those for the core and app layer need no DOM; those for the UI, in `web/tests/ui/`, use happy-dom.
- Tests that involve chance use a seeded random source.
- CI runs the Swift core tests on Linux, and the web tests and build. It doesn't build the native app.
- Merging to main deploys the web app to GitHub Pages when `web/` or `fixtures/` changed.
