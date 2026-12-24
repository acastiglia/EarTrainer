# The learning path

The path is defined as data in TypeScript, in `web/src/core/course/`. There is no configuration file or editor: to change it, edit the code and its tests. It exists only in the web app.

This page explains the model, where each setting lives and how to make common changes. For the reasoning, see the [course proposal](../proposals/courses.md).

## The model

```
Course                "Scale degrees: major keys"
├── planner           how the next question is chosen
├── units             headings that group lessons, for display only
└── lessons           in order
    └── Lesson        "Mi"
        ├── tones, newTones      the notes it uses, and which are new
        ├── exercises            what it asks
        │   └── Exercise         "3 notes": type, params, difficulty 1–5, core or not
        └── pass.points          how much must be mastered
```

The types are in [`lesson.ts`](../../web/src/core/course/lesson.ts). Every exercise today is a **melody of 1 to 6 notes** after a cadence or over a drone; naming a note is the one-note melody. A melody can also have some notes given, named on screen. The learner still plays the whole melody, but only the missing notes count.

**Scale degrees: major keys** (`scaleDegrees.ts`) is the only built-in course. The app supports several, listed in `builtInCourses.ts`, and shows a switch once there are two.

### The Scale degrees course

It has 13 lessons, whose notes come from the **Major keys path** in `core/level.ts`. (A *level* is the native core's older name for a lesson with one exercise.)

| Lesson | Exercises, with difficulty (**bold** = core) | Points |
| --- | --- | --- |
| 1 · Do, Sol | **1 note (1)** | 1 |
| 2 · Mi | **1 note (1)**, 1 note over a drone (2), fill in 1 of 3 (2), 3 notes (3) | 1 |
| 3 · Upper do | **1 note (1)**, fill in 1 of 3 (2), 3 notes (3), fill in 2 of 4 (3), 4 notes (4) | 1 |
| 4 · Re | **1 note (1)**, fill in 1 of 3 (2), 3 notes (3) | 1 |
| 5 · La | **1 note (2)**, fill in 1 of 4 (3), 4 notes (5), 1 note over a drone (3) | 2 |
| 6–13 · Fa, Ti, Te, Me and Le, Fi, Ra, All twelve, Drone | **1 note**, the last one over a drone | 2, 2, 2, 3, 3, 3, 3, 4 |

Lessons 6 to 13 are placeholders until they are designed.

## How a learner moves through it

**Mastering an exercise.** Over the learner's last 30 attempts at it:

- at least 85% of the notes asked for right, so a partly right melody counts for its right notes;
- at least 80% right on each scale degree, over at least 5 notes;
- on at least 2 different days.

**Passing a lesson** takes both of these:

- every **core** exercise is mastered;
- the difficulties of its mastered exercises add up to at least its **points**.

In every lesson today, the core exercise alone earns enough points. The others are there to stretch the learner, not to hold them back.

**When it's checked.** At the end of each session, for the exercises practised in it, and for the whole saved history when the app loads or the learner switches course.

**Moving on.** The app suggests the first lesson not yet passed, but the learner can choose any. Mastery and passes are never taken away. If a mastered exercise drops below 70% of notes right over its last 20 attempts, it is marked as needing review and comes up more.

**Mastering a harder exercise covers easier ones.** It also masters any exercise that is otherwise the same, uses only a subset of its notes and is no more difficult. So passing a later lesson can pass earlier ones.

### Identity: how practice is matched to exercises

Attempts are matched to an exercise by its **identity**, a string of everything that changes what is heard:

```
dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave|fill1
type     |notes      |length|context|cadence|range|1 note missing
```

Notes are written as `semitones above do.octave`. The same exercise in two lessons, or in free practice, therefore shares its history.

> **Changing anything in an exercise's identity, such as its notes, length or context, loses learners' progress on it.** Titles, objectives, points and difficulty are safe to change. If a change means a lesson's rule is already met, it passes the next time the app loads. A test lists every built-in identity to catch accidental changes.

## How the next question is chosen

Questions come in **blocks** of 5, each in one key and with one context, a cadence or a drone. For each question, two weighted draws are made.

**1. Which exercise?** Each exercise in the lesson has a weight from the learner's standing on it:

| Status | Meaning | Weight |
| --- | --- | --- |
| Frontier | Not mastered, at the lowest unmastered difficulty | 4 |
| Stretch | Not mastered, 1 or 2 difficulty steps above the frontier | 1 |
| Too hard | Not mastered, 3 or more steps above | 0 |
| Needs review | Mastered, but slipping | 2 |
| Mastered, stale | Not practised for 3 days or more | 1 |
| Mastered, recent | | 0.5 |

While the lesson has an unmastered exercise, a mastered one-note exercise weighs at least 3, so single notes stay in the mix with the melodies.

An exercise's weight halves for each time in a row it was just asked. A stretch exercise drops to 0.5 if the learner got under 70% of the notes right over its last 10 questions. The first question of a block chooses among all exercises; the rest stay in its context.

**2. Which notes?** Each scale degree starts at 1, then:

- ×2 if it is new in this lesson, until it has 20 answers;
- ×1.5 if it is weak, below 80% over its last 20 answers in this exercise;
- capped at 3 times the least likely degree;
- reduced if it was just asked, according to the learner's Repeated notes setting.

For melodies, `melodyRule` also favours steps over leaps, while keeping each degree's share in line with these weights.

## Where each setting lives

| To change | Edit |
| --- | --- |
| Exercises, objectives and points of lessons 1 to 5 | `designedLessons` in `course/scaleDegrees.ts` |
| Objectives of lessons 6 to 13 | `interimObjectives` in the same file |
| Which notes each lesson adds | `majorKeysLevels` in `core/level.ts` (shared with Swift, see below) |
| Block length, status weights, new and weak note weights, the cap | `defaultPlannerSettings` in `course/lesson.ts`, or a course's own `planner` |
| Block length for one lesson | `blockLength` on the lesson |
| Mastery and review thresholds | `masteryRule` in `course/mastery.ts` |
| How far stretch reaches, struggling, days until stale, the least weight of a mastered single note | `exerciseChoiceRule` in `course/exerciseChoice.ts` |
| When a note counts as new or weak | `degreeWeightRule` in `course/degreeWeights.ts` |
| How melodies move | `melodyRule` in `exercises/melody.ts` |
| Starting difficulty of an exercise | `dictationDifficulty` in `exercises/dictation.ts` |
| Which courses exist; the first is the default | `course/builtInCourses.ts` |

Paths are relative to `web/src/core/`. Only planner settings can differ between courses; the other rules apply to all of them. The numbers are starting values, to be tuned by testing with learners.

## Common changes

### Design a lesson's exercises

`designedLessons` is matched to lessons by position, so the sixth entry designs lesson 6. This one would give Fa two melody exercises:

```ts
{
  objective: "Hear fa and its pull down to mi",
  exercises: (tones) => [melodyExercise(tones, 3, { missing: 1 }), melodyExercise(tones, 3)],
  points: 2,
},
```

Also remove the first entry of `interimObjectives`, "Add fa…". The two lists are read one after the other, so leaving it there gives every later lesson the wrong objective.

The core one-note exercise is added for you. `melodyExercise(tones, length, options)` sets the difficulty from its parameters; here 3 and 4. Its options are:

| Option | Default | Effect |
| --- | --- | --- |
| `context` | `"cadence"` | `"drone"` plays over a drone |
| `missing` | All notes | How many notes the learner fills in |
| `resolve` | `true` | `false` leaves out the walk to do, and is one step harder |
| `core` | `false` | `true` makes it required to pass |

Things to check:

- **Points are reachable.** They must not exceed the exercises' total difficulty, or the lesson can never be passed. Nothing in the code checks this.
- **Difficulty is what makes melodies appear early.** An exercise 3 or more steps above the core one won't be asked until the learner has moved up.
- **Two notes make poor melodies.** Lesson 1 has none, because do and sol allow too few different ones.

Then update the tests: `web/tests/exerciseTypes.test.ts` lists every identity, and `web/tests/scaleDegrees.test.ts` describes each lesson. A test elsewhere that uses the lesson as an example of a single-note one, as `web/tests/app/practiceSession.test.ts` does with lesson 6, needs another. Update the [course proposal](../proposals/courses.md) and `decisions.md` too.

### Change the order of notes

The Swift core has the same `majorKeysLevels`, checked through `fixtures/levels.json`. Follow the [steps for shared behaviour](architecture.md#the-two-apps). Changing the order also changes most identities, so learners lose progress.

To leave the native core alone, build the lessons' notes with `makeNoteSet` in the course's own file instead.

### Add a course

1. Create a file in `web/src/core/course/` that exports a `Course`, with an `id` and lesson `id`s that no other course uses. `scaleDegrees.ts` is the example to follow.
2. Add it to `builtInCourses`, and export it from `web/src/core/index.ts` so tests can import it. With two courses, the lesson list shows a switch between them.
3. Add tests like those in `scaleDegrees.test.ts`, and its identities to `exerciseTypes.test.ts`.

Give it its own `planner` if its teaching method calls for one, for example longer blocks or no stretch exercises.

### Add an exercise type

Do this only for a task that isn't "play back a melody", such as singing. A variation on melodies is better as a parameter of `dictation`, as filling in missing notes was.

1. Implement `ExerciseType<Params>` from `exercises/exerciseType.ts`.
2. Add its id to `ExerciseTypeID` and `exerciseTypeIDs`, and its params to the `Exercise` union in `lesson.ts`.
3. Run `npm run typecheck` in `web/`. It points to the switches that need a new case, the introduction text to write, and the places in `PracticeSession` and `exerciseChoice.ts` that assume every exercise has notes and a context.
4. Handle its input. `PracticeSession` expects one key press per expected note, or per note of the melody when some are given.
