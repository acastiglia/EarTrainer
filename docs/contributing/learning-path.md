# The learning path

The path is defined as data in TypeScript, in `web/src/core/curriculum/`. There is no configuration file or editor: to change it, edit the code and its tests. It exists only in the web app.

This page explains the model, where each setting lives and how to make common changes. For the reasoning, see the [curriculum proposal](../proposals/curriculum.md).

## The model

```
Curriculum            "Scale degrees: major keys"
├── planner           how the next question is chosen
├── units             headings that group courses, for display only
└── courses           in order
    └── Course        "Mi"
        ├── tones, newTones      the notes it uses, and which are new
        ├── exercises            what it asks
        │   └── Exercise         "3 notes": type, params, difficulty 1–5, core or not
        └── pass.points          how much must be mastered
```

The types are in [`course.ts`](../../web/src/core/curriculum/course.ts). Every exercise today is a **melody of 1 to 6 notes** after a cadence or over a drone; naming a note is the one-note melody. A melody can also have some notes filled in, so the learner plays only the missing ones.

There are two built-in curricula, listed in `builtInCurricula.ts`:

- **Scale degrees: major keys** (`scaleDegrees.ts`) is the default. It mixes single notes with melodies and drones.
- **Classic levels** (`classicLevels.ts`) has one single-note exercise per course.

Both take their 13 courses' notes from the **Major keys path** in `core/level.ts`.

### The default curriculum

| Course | Exercises, with difficulty (**bold** = core) | Points |
| --- | --- | --- |
| 1 · Do, Sol | **1 note (1)** | 1 |
| 2 · Mi | **1 note (1)**, 1 note over a drone (2), fill in 1 of 3 (2), 3 notes (3) | 1 |
| 3 · Upper do | **1 note (1)**, fill in 1 of 3 (2), 3 notes (3), fill in 2 of 4 (3), 4 notes (4) | 1 |
| 4 · Re | **1 note (1)**, fill in 1 of 3 (2), 3 notes (3) | 1 |
| 5 · La | **1 note (2)**, fill in 1 of 4 (3), 4 notes (5), 1 note over a drone (3) | 2 |
| 6–13 · Fa, Ti, Te, Me and Le, Fi, Ra, All twelve, Drone | **1 note**, the same as Classic levels | 2, 2, 2, 3, 3, 3, 3, 4 |

Courses 6 to 13 are placeholders until they are designed.

## How a learner moves through it

**Mastering an exercise.** Over the learner's last 30 attempts at it:

- at least 85% of questions right, where a melody counts only if every note asked for is right;
- at least 80% right on each scale degree, over at least 5 notes;
- on at least 2 different days.

**Passing a course** takes both of these:

- every **core** exercise is mastered;
- the difficulties of its mastered exercises add up to at least its **points**.

In every course today, the core exercise alone earns enough points. The others are there to stretch the learner, not to hold them back.

**Moving on.** The app suggests the first course not yet passed, but the learner can choose any. Mastery and passes are never taken away. If a mastered exercise drops below 70% over 20 attempts, it is marked as needing review and comes up more.

**Mastering a harder exercise covers easier ones.** It also masters any exercise that is otherwise the same, uses only a subset of its notes and is no more difficult. So passing a later course can pass earlier ones.

### Identity: how practice is matched to exercises

Attempts are matched to an exercise by its **identity**, a string of everything that changes what is heard:

```
dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave|fill1
type     |notes      |length|context|cadence|range|1 note missing
```

Notes are written as `semitones above do.octave`. The same exercise in two courses, or in free practice, therefore shares its history.

> **Changing anything in an exercise's identity, such as its notes, length or context, loses learners' progress on it.** Changing a course's `id` loses its passed status. Titles, objectives, points and difficulty are safe to change. A test lists every built-in identity to catch accidental changes.

## How the next question is chosen

Questions come in **blocks** of 5, each in one key and with one context, a cadence or a drone. For each question, two weighted draws are made.

**1. Which exercise?** Each exercise in the course has a weight from the learner's standing on it:

| Status | Meaning | Weight |
| --- | --- | --- |
| Frontier | Not mastered, at the lowest unmastered difficulty | 4 |
| Stretch | Not mastered, 1 or 2 difficulty steps above the frontier | 1 |
| Too hard | Not mastered, 3 or more steps above | 0 |
| Needs review | Mastered, but slipping | 2 |
| Mastered, stale | Not practised for 3 days or more | 1 |
| Mastered, recent | | 0.5 |

An exercise's weight halves for each time in a row it was just asked. A stretch exercise drops to 0.5 if the learner got fewer than half of the last 10 right. The first question of a block chooses among all exercises; the rest stay in its context.

**2. Which notes?** Each scale degree starts at 1, then:

- ×2 if it is new in this course, until it has 20 answers;
- ×1.5 if it is weak, below 80% over its last 20 answers in this exercise;
- capped at 3 times the least likely degree;
- reduced if it was just asked, according to the learner's Repeated notes setting.

For melodies, `melodyRule` also favours steps over leaps, while keeping each degree's share in line with these weights.

## Where each setting lives

| To change | Edit |
| --- | --- |
| Exercises, objectives and points of Scale degrees | `designedCourses` in `curriculum/scaleDegrees.ts` |
| Which notes each course adds, in both curricula | `majorKeysLevels` in `core/level.ts` (shared with Swift, see below) |
| Block length, status weights, new and weak note weights, the cap | `defaultPlannerSettings` in `curriculum/course.ts`, or a curriculum's own `planner` |
| Block length for one course | `blockLength` on the course |
| Mastery and review thresholds | `masteryRule` in `curriculum/mastery.ts` |
| How far stretch reaches, struggling, days until stale | `exerciseChoiceRule` in `curriculum/exerciseChoice.ts` |
| When a note counts as new or weak | `degreeWeightRule` in `curriculum/degreeWeights.ts` |
| How melodies move | `melodyRule` in `exercises/melody.ts` |
| Starting difficulty of an exercise | `dictationDifficulty` in `exercises/dictation.ts` |
| Which curricula exist, and the default | `curriculum/builtInCurricula.ts` |

Paths are relative to `web/src/core/`. Only planner settings can differ between curricula; the other rules apply to all of them. The numbers are starting values, to be tuned by testing with learners.

## Common changes

### Design a course's exercises

`designedCourses` is matched to courses by position, so the sixth entry designs course 6. This one would give Fa two melody exercises:

```ts
{
  objective: "Hear fa and its pull down to mi",
  exercises: (tones) => [melodyExercise(tones, 3, { missing: 1 }), melodyExercise(tones, 3)],
  points: 2,
},
```

The core one-note exercise is added for you. `melodyExercise(tones, length, options)` sets the difficulty from its parameters; here 3 and 4. Its options are:

| Option | Default | Effect |
| --- | --- | --- |
| `context` | `"cadence"` | `"drone"` plays over a drone |
| `missing` | All notes | How many notes the learner fills in |
| `resolve` | `true` | `false` leaves out the walk to do, and is one step harder |
| `core` | `false` | `true` makes it required to pass |

Things to check:

- **Points are reachable.** They must not exceed the exercises' total difficulty, or the course can never be passed. Nothing in the code checks this.
- **Difficulty is what makes melodies appear early.** An exercise 3 or more steps above the core one won't be asked until the learner has moved up.
- **Two notes make poor melodies.** Course 1 has none, because do and sol allow too few different ones.

Then update the tests: `web/tests/exerciseTypes.test.ts` lists every identity, and `web/tests/scaleDegrees.test.ts` describes each course. Update the [curriculum proposal](../proposals/curriculum.md) and `decisions.md` too.

### Change the order of notes

Editing `majorKeysLevels` changes both curricula, and the Swift core has the same path, checked through `fixtures/levels.json`. Follow the [steps for shared behaviour](architecture.md#the-two-apps). It also changes most identities, so learners lose progress.

To give one curriculum a different order, build its courses' notes with `makeNoteSet` in its own file instead.

### Add a curriculum

1. Create a file in `web/src/core/curriculum/` that exports a `Curriculum`, with an `id` and course `id`s that no other curriculum uses. `scaleDegrees.ts` is the fuller example.
2. Add it to `builtInCurricula`, which makes the curriculum picker list it, and export it from `web/src/core/index.ts` so tests can import it.
3. Add tests like those in `scaleDegrees.test.ts`, and its identities to `exerciseTypes.test.ts`.

Give it its own `planner` if its teaching method calls for one, for example longer blocks or no stretch exercises.

### Add an exercise type

Do this only for a task that isn't "play back a melody", such as singing. A variation on melodies is better as a parameter of `dictation`, as filling in missing notes was.

1. Implement `ExerciseType<Params>` from `exercises/exerciseType.ts`.
2. Add its id to `ExerciseTypeID` and `exerciseTypeIDs`, and its params to the `Exercise` union in `course.ts`.
3. Run `npm run typecheck` in `web/`. It points to the switches that need a new case, the introduction text to write, and the places in `PracticeSession` and `exerciseChoice.ts` that assume every exercise has notes and a context.
4. Handle its input. `PracticeSession` expects one key press per expected note.
