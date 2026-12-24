# Ear Trainer: courses, lessons and exercise types

20 Dec 2026

## Summary

Replace the path of levels with a **course** of **lessons**. A lesson states a learning objective and mixes several **exercise types** that serve it: naming a tone after a cadence, naming it over a drone, resolving it to do, writing down a short melody, completing an arpeggio. Each exercise in a lesson has a **difficulty**. A lesson is passed when its exercises are mastered, with harder exercises counting for more. Within a session, a **planner** chooses which exercise comes next and which notes it asks for, weighted by what the learner has mastered and where they are weak.

The main motivation is to bring harder and more useful skills in early. Melodic dictation with only do and sol is a fair first-week exercise; today it would wait until every degree is learned. Splitting the method (which lessons, in what order, with which exercises) from the machinery (exercise types, scoring, the planner) also lets different teaching methods live in the same app as different courses.

**Web only for now.** The new types live in `web/src/core` and are not in the shared fixtures. The native app keeps today's levels until the design settles, then gets a port. This is a deliberate exception to "keep the two cores identical", recorded in `decisions.md` when the first step lands.

**Revised 21 Dec 2026: one exercise type.** Naming a note is the simplest melodic dictation, a melody of one note. So Identify and Dictation become one type: every exercise is a melody of 1 to 6 notes, after a cadence or over a drone. See [One exercise type](#one-exercise-type). The code keeps the `ExerciseType` interface, so other types can be added later.

Today's 13 levels map onto the new model with no change in behaviour: each level becomes a lesson with one exercise. So the restructure can ship first, and new exercise types are added afterwards one at a time.

## Where the code is today

- **One exercise type.** `Question` (key, degree, octave) knows how to play a cadence or drone prompt, the target and its resolution. `QuestionGenerator` picks the key (a new random key every 5 questions) and the degree (equal weights, except the degree just asked, which is weighted by `RepeatedNotes`). The answer is one pitch, checked by degree.
- **`Level`** is a note set plus context, cadence frequency, target range and an `UnlockRule`. **`LevelPath`** is an ordered list of levels. The built-in path is Major keys with 13 levels.
- **Progress** is judged on `SessionRecord`s with the same exercise identity (notes, context, cadence frequency, range): the last 3 sessions of at least 10 answers, 90% overall, 80% per session and per degree, on 2 days. `PathProgress` stores the passed level ids. Passing a level also passes earlier levels whose notes it includes.
- **Sessions hold one exercise.** `PracticeSession` builds one generator from the level or free-practice note set, records `AnswerRecord`s (key, degree, octave, answered degree, replays, seconds) and checks levels at the end.

The pieces that carry over are the exercise identity idea (practice counts wherever the same exercise appears), the windowed rule with per-degree checks and separate days, sticky progress, no locking, and repeat weighting.

## Concepts

| Term | Meaning | Example |
| --- | --- | --- |
| **Course** | An ordered list of lessons, grouped into units, with a teaching method's defaults for the planner | "Scale degrees: major keys" |
| **Unit** | A heading that groups lessons, for display only | "The tonic triad" |
| **Lesson** | A learning objective, the tones it works with, the exercises that serve it, and how it is passed | "Hear do and sol" |
| **Exercise type** | A kind of task: how an item is generated, played, answered and graded. Written in code | Melodic dictation |
| **Exercise** | An exercise type with its parameters and a difficulty, as used in a lesson | Dictation, 3 notes of do, mi, sol, after a cadence, difficulty 3 |
| **Item** | One generated question of an exercise | The melody mi, sol, do in E♭ |
| **Attempt** | A learner's answer to an item, with its result | Answered mi, sol, mi: 2 of 3 notes right |
| **Mastery** | Whether the learner is reliably good at one exercise now, judged from recent attempts | Mastered on 20 Dec |

A lesson is the new name for a level, and the UI says so too: "Lesson 4 · Re", and "Course" for the whole sequence (decided 20 Dec 2026; renamed 23 Dec 2026, when a curriculum became a course and a course became a lesson, here and in the code). The difference is that a level had exactly one exercise and a lesson has several.

## Exercise types

Each type is a small module behind one interface, so a new type touches one file plus its answer UI.

| Type | The learner hears | The learner answers | Grading | Parameters |
| --- | --- | --- | --- | --- |
| **Identify** (today's exercise) | A cadence or a drone, then one tone | The tone's degree, one key press | Right or wrong | `tones`, `context` (cadence or drone), `cadence` type, `range` |
| **Resolve** | A cadence, then one tone | The tone, then each step to do, as the app already plays after an answer (fa: fa, mi, re, do) | Per note, with partial credit (24 Dec 2026) | `tones`, `context`, `range` |
| **Dictation** | A cadence, then a short melody | Each note of the melody, in order | Per note, with partial credit (24 Dec 2026) | `tones`, `length` (2–6), `maxInterval` (see [Melodies](#melodies)), `context`, `tempo` |
| **Complete the arpeggio** | A cadence, then the first one or two notes of the I, IV or V arpeggio | The remaining notes, up to the top note | Per note | `chords` (I, IV, V), `given` (1 or 2), `direction` |
| Later: **Which way does it lead?** | A cadence, then a tendency tone (ti, fa, le, fi …) | The note it resolves to | Right or wrong | `tones` |
| Later: **Sing it back** | A cadence, then a tone | Sung, judged by pitch detection | Within a tolerance | as Identify |

**Identify over a drone** is Identify with `context: "drone"`. It shows as its own exercise in a lesson, because a lesson lists exercises, not types.

**Feedback.** Each type gives feedback after the answer.
- **Identify and Resolve:** the resolution to do plays, as now.
- **Dictation and Complete the arpeggio:** the correct notes light up in order and play back. A wrong slot is marked, and its correct note is named.

**Answer entry for several notes.** The question shows one slot per note. Each key press fills the next slot, with no undo (the Delete key, built in step 4, was removed on 21 Dec 2026). The answer is checked when the last slot fills, with no Submit button, as the one-note answer works today. Replays work as now: the prompt again, or only the melody.

### The interface

```ts
type ExerciseTypeID = "identify" | "resolve" | "dictation" | "arpeggio";

interface ExerciseType<Params> {
  id: ExerciseTypeID;
  /** Shown above the keyboard: "Name the note", "Write down the 3-note melody". */
  instruction(params: Params): string;
  /** The parameters that change what is heard, in a fixed order; see Identity below. */
  identity(params: Params): string;
  /** A starting difficulty from the parameters; a lesson can override it. */
  defaultDifficulty(params: Params): number;
  /** The degrees an item of these parameters can ask for, for per-degree statistics and weighting. */
  degrees(params: Params): readonly ScaleDegree[];
  generate(params: Params, context: GenerationContext): Item;
  promptEvents(item: Item, params: Params, options: PromptOptions): NoteEvent[];
  /** The item's notes without the context, for the Replay Note button. */
  replayEvents(item: Item, params: Params, noteDuration: number): NoteEvent[];
  feedbackEvents(item: Item, params: Params, noteDuration: number): NoteEvent[];
  grade(item: Item, answers: readonly Pitch[]): ItemResult;
}

interface PromptOptions {
  noteDuration: number;
  /** The I arpeggio between the context and the item, on the first item in a new key. */
  withArpeggio: boolean;
}

interface GenerationContext {
  key: Key;
  random: RandomSource;
  /** Relative weight per degree from the planner (weak degrees up, the last degree down). */
  degreeWeights: ReadonlyMap<ScaleDegree, number>;
}

interface Item {
  id: string;
  key: Key;
  /** Notes played as part of the question that are not asked for, such as an arpeggio's first notes. */
  given: PresetNote[];
  /** The notes the learner must give, in order. */
  expected: PresetNote[];
}

interface ItemResult {
  correct: boolean;
  /** One entry per expected note: the degree asked, the degree answered and whether it matched. */
  notes: { expected: ScaleDegree; answered: ScaleDegree; correct: boolean }[];
}
```

`Question` and `QuestionGenerator` become the Identify type and the planner. Today's prompt code (cadence, drone, arpeggio introduction, rests) moves unchanged into shared helpers, so every type plays the key the same way.

As built in step 1 (20 Dec 2026): `replayEvents` was added and `feedbackEvents` takes the note duration. Replay Key and the arpeggio's place in the prompt depend only on the key and the context, so they are shared helpers in `exercises/prompt.ts` (`contextEvents`, `arpeggioPromptEvents`), not methods. `ExerciseTypeID` was only `"identify"` until step 4.

## One exercise type

Revised 21 Dec 2026. Naming a note and writing down a melody are the same task at different lengths. A one-note melody is today's Identify exercise. Every exercise is now a melody after a cadence or over a drone.

**Why.**
- **One thing to learn.** Learners meet one idea ("play what you heard") with one introduction, not a new type to explain each time.
- **Simpler screens.** One Replay button, no type names in lesson cards, and exercises named by what they ask for: "1 note", "3 notes", "2 notes · drone".
- **The drone for melodies.** Melodies were cadence-only; now any length works over a drone.

**The type.** One type, `dictation`, with these parameters: `tones`, `length` (1–6), `context` (cadence or drone), `cadenceFrequency`, `range`, and, from 2 notes, `shapes` (`maxInterval` since 22 Dec 2026, see *Melodies*) and `missing` (since 22 Dec 2026, see *Filling in missing notes*). Since 21 Dec 2026 also `resolve` (see *Resolution at every length* below).

**Length 1 behaves exactly as Identify does today:**
- **Generation:** the degree is picked by weight, then one of its octaves, so do in two octaves is asked no more often than other degrees. The same random seed gives the same questions.
- **Feedback:** the note resolves stepwise to do, as now. From 2 notes, the melody plays back.
- **Answering:** one key press answers, with no slots. From 2 notes, slots appear.
- **Identity:** today's Identify string, `0.0,4.0,7.0|cadence|every|oneOctave`. Shapes and start note don't apply, so they aren't part of it. Past answers and mastered exercises keep counting with no migration.
- **Records:** attempts saved with type `identify` are read as one-note melodies. New attempts are saved as `dictation`.

**Difficulty**, one formula for every length:

`min(5, length + (1 at 6 or more notes) + (1 at 10 or more notes) + (1 over a drone) + (1 without the resolution))`

At length 1 this is exactly today's Identify difficulty, so Classic levels and the Scale degrees core exercises keep their points. Melodies change slightly: the extra point now comes at 6 notes, not 5, and melodies gain the drone and 10-note steps.

**What stays general.** `ExerciseType`, `ExerciseTypeID`, the `type` field on exercises and attempts, and the planner's choice of exercise all stay. A future type that isn't a melody, such as Sing it back or Which way does it lead?, plugs in as before.

**Free practice** shows "Notes per question" (1–6) in place of the Exercise menu. The Exercise menu returns when a second type exists. Saved settings carry over: Identify becomes 1 note, and Dictation keeps its length.

**Lesson cards** list exercises as "1 note ★", "1 note · drone", "3 notes" and so on. There is one first-time introduction: "You'll hear the key, then a note or a short melody. Play what you heard."

**Resolution at every length** (21 Dec 2026). The walk to do, once Identify's feedback alone, ends every answer, so one note is the shortest melody rather than a special case. After a wrong answer the right melody plays, then the steps from its last note to do; after a right one, only the steps from the note just played (it isn't repeated), and nothing when it ends on do. A lesson exercise can turn this off with `resolve: false` (`melodyExercise(…, { resolve: false })`, id `dictation3NoResolve`, named "3 notes · no resolution"); that adds 1 to its difficulty and `|noResolve` to its identity. Every built-in exercise and free practice resolve.

As built in step 6 (21 Dec 2026): saved data from before step 6 is not carried over, since there were no learners yet (decided 21 Dec 2026). So the identity is `dictation|<notes>|len1|cadence|every|oneOctave` at one note, the same form as longer melodies without the start and shapes, not today's Identify string; attempts saved with type `identify` aren't read; the old free-practice settings and introduction flags are ignored. Generation, feedback, answering and difficulty at one note are as above, and Classic levels keeps its points. The question line reads "Play the note" or "Play the 3 notes". Free practice shows Notes per question (default 1) on its own row. Lesson 4's 3-note melody is difficulty 3 (it was 4); no other Scale degrees difficulty changed.

## Lessons and courses

```ts
interface Exercise {
  /** Unique within the lesson, e.g. "dictation3". */
  id: string;
  type: ExerciseTypeID;
  params: ExerciseParams;
  /** 1 (easiest) to 5. */
  difficulty: number;
  /** A lesson can't be passed until its core exercises are mastered. */
  core: boolean;
}

interface Lesson {
  id: string;
  title: string;
  /** One sentence, shown on the lesson card: "Recognise do, mi and sol after a cadence." */
  objective: string;
  /** The tones the lesson works with; exercises use these unless their params narrow them. */
  tones: NoteSet;
  /** The tones first met in this lesson, for display and for the "new tone" weighting. */
  newTones: PresetNote[];
  exercises: Exercise[];
  pass: PassRule;
  /** Items in a row from one exercise; the course's `blockLength` (5) if unset. */
  blockLength?: number;
}

interface CourseUnit {
  title: string;
  lessonIDs: string[];
}

interface Course {
  id: string;
  title: string;
  /** What the method is and who it suits, shown on the lesson list. */
  description: string;
  units: CourseUnit[];
  lessons: Lesson[];
  planner: PlannerSettings;
}
```

Lessons are defined as data, as levels are today. A course editor, for learners and teachers, is later work; the shape allows it. See [custom courses](#custom-courses-later-not-in-the-plan).

### Identity

An exercise's identity is its type plus the parameters that change what is heard, for example `dictation|0.0,4.0,7.0|len3|startDo|cadence|every|oneOctave`. Difficulty and the `core` flag are not part of it. Mastery is per identity, not per lesson. So the same exercise in two lessons, or in two courses, or in free practice, shares its history, as levels and free practice do today.

For Identify, the identity is today's string, `0.0,4.0,7.0|cadence|every|oneOctave`, so existing history keeps counting.

## Evaluation

### Mastery of an exercise

Sessions now mix exercises, so the window is counted in **attempts**, not sessions. The rule keeps the current one's shape:

| Check | Default | Today's equivalent |
| --- | --- | --- |
| Window | The last 30 attempts of the exercise | 3 sessions of at least 10 answers |
| Overall | Notes right: 85% (items until 24 Dec 2026) | 90% |
| Per degree | 80% of the notes asked on each degree, over at least 5 notes | The same |
| Days | Attempts on at least 2 calendar days | The same |

- **Items and notes.** For one-note types, items and notes are the same thing. For multi-note types, an item earns the share of its asked notes answered right (partial credit, since 24 Dec 2026), and per-degree accuracy counts each note on its own. So 85% asks for the same accuracy at every length. Until then an item was right only if every note was, so 85% of 4-note melodies took 96% of notes: in a simulation, a learner with 90% of notes right met the accuracy rules after 30 items 1% of the time at 4 notes, against 72% with partial credit and about 61% for one note.
- **The "every session at least 80%" check is dropped.** It doesn't fit mixed sessions. The days check still stops one long sitting from passing.
- **Mastery is sticky,** like passing a level today. If accuracy on a mastered exercise falls below 70% over its last 20 attempts, it is marked **Needs review** and the planner brings it back. It stays mastered.
- **Starting values.** These numbers, and the 70% for Needs review, are the defaults for every type (decided 20 Dec 2026), with difficulty, not another threshold, reflecting how much harder long dictation is. Evaluate them in testing.
- **Existing history counts.** A session record from before the change becomes Identify attempts with that session's identity, so learners who passed levels keep the evidence.

### Passing a lesson

A lesson is passed when:

1. every **core** exercise is mastered, and
2. the difficulties of its mastered exercises add up to at least the lesson's `points`.

```ts
interface PassRule {
  /** Sum of the difficulties of mastered exercises needed. */
  points: number;
}
```

Points are set per lesson (decided 20 Dec 2026), so a course can make some lessons passable on Identify alone and require more of others; see [the built-in course](#the-built-in-course).

This is where difficulty does the evaluation work. A lesson can have a small core, for example Identify after a cadence, and several harder optional exercises. A learner reaches the points total by whichever route suits them. A learner who masters 3-note dictation early gets as much credit as one who masters the drone. A method that wants a fixed route marks everything core and sets `points` to the total.

Passed lessons are sticky, as now.

### Passing earlier lessons

Today, passing a level passes earlier levels whose notes it includes. The generalisation:
- Mastering an exercise also masters every exercise of the **same type** and **same other parameters** whose tones are a subset of its tones and whose difficulty is no higher.
- A lesson whose pass rule is then met is passed.

On the built-in course this behaves as today, and it also covers dictation and the other types.

As built in step 2 (20 Dec 2026), on Classic levels it differs from today's rule in two places: mastering level 11 also masters level 12 (the same notes without upper do, at the same difficulty), and level 13's drone exercise no longer passes the cadence levels whose notes it includes, since its other parameters differ. Every attempt counts toward mastery, however short its session; a degree with fewer than 5 notes in the window is judged on its last 5 notes in all attempts of the exercise; Needs review judges only a full 20 attempts. Mastery is checked at the end of each session for the course's exercises among its attempts. See `decisions.md` for where passing differs from the unlock rule.

### Difficulty

Difficulty is an integer from 1 to 5, set per exercise by the course's author. Each type's `defaultDifficulty` gives a starting value:

| Type | Starting difficulty |
| --- | --- |
| Identify after a cadence | 1, plus 1 at 6 or more notes, plus 1 at 10 or more. Notes, not degrees, so upper do counts (20 Dec 2026) |
| Identify over a drone | Identify's + 1 |
| Resolve | Identify's + 1 |
| Complete the arpeggio | 2, plus 1 for IV and V |
| Dictation | 1 + (length − 1), plus 1 at 5 or more tones, capped at 5 |

Difficulty does three things:
- **Points toward passing,** as above.
- **Order within a lesson:** the planner introduces exercises from easy to hard.
- **The Progress screen:** "highest difficulty mastered" per lesson, a simple measure of how far a learner has gone beyond the minimum.

Revised 21 Dec 2026: with [one exercise type](#one-exercise-type), the Identify and Dictation rows become one formula, `min(5, length + (1 at 6 or more notes) + (1 at 10 or more) + (1 over a drone))`. The Resolve and Complete the arpeggio rows are on hold with their types.

An adaptive difficulty from results, such as an Elo-style rating per exercise from how often learners get it right, is later work. It would need data from more than one learner, which the app doesn't collect.

## The planner: what comes next

A session in a lesson is a mix of its exercises. The planner decides which exercise each item comes from, then the exercise type generates the item using the planner's degree weights.

### Choosing the exercise

Items come in **blocks**, 5 by default. A lesson can set its own `blockLength`, falling back to the course's (decided 20 Dec 2026). A block is always one key and one key context: the key changes when a block starts, so with the default a block lines up with today's key change every 5 questions, and a drone sounds through its block. Within a block, **each item draws its exercise** among those in the block's context (since 23 Dec 2026; until then a block was one exercise). The instruction line names each item's exercise. Mixing single notes and melodies item by item interleaves them, which the research behind the progressive exercises proposal favours, and keeps the next question from being predictable.

For each item, every exercise in the lesson gets a weight from its status:

| Status | Weight | Why |
| --- | --- | --- |
| **Frontier:** not mastered, at the lowest unmastered difficulty | 4 | Most of the session goes to what is being learned |
| **Stretch:** not mastered, up to two steps harder than the frontier (one step until 22 Dec 2026) | 1 | Harder exercises show up early, which is the point of the change |
| **Too hard:** three or more steps above the frontier | 0 | Unless the learner starts it themselves |
| **Needs review:** mastered, but slipping | 2 | |
| **Mastered**, last practised 3 or more days ago | 1 | Spaced review |
| **Mastered** recently | 0.5 | |
| **Mastered single note**, while the lesson has an unmastered exercise (since 24 Dec 2026) | at least 3 | Keeps single notes in the mix |

Two adjustments:
- **Struggling.** If the learner gets under 70% of the notes of a stretch exercise right over its last 10 attempts (under half of the items until 24 Dec 2026), its weight drops to 0.5 until the frontier exercise is mastered.
- **Labelled.** A stretch item is marked **Stretch** in the question header ("Stretch · harder than your current exercise"), so a miss reads as expected. Its result counts toward that exercise's mastery like any other attempt, and never toward the frontier exercise's (decided 20 Dec 2026).
- **Starting values.** The weights (4 for the frontier, 1 for stretch) and the struggling rule are starting values. Evaluate in testing whether stretch exercises feel introduced or intrusive.
- **Back to back.** Within a block, the exercise just asked weighs half for each item in a row it was asked, as repeated notes do, so runs of one exercise die out fast without strict alternation. A block's first item discounts the exercise just asked once only, so a long run doesn't all but force the other context next. (Until 23 Dec 2026, the previous block's exercise weighed half; until 22 Dec 2026, it never got two blocks in a row.)

As built in step 3 (20 Dec 2026): the mastered statuses are `masteredStale` and `masteredRecent`, and "last practised" is the end of the latest session with an attempt of the exercise, or its mastery time if later. A struggling stretch exercise weighs at most 0.5. Statuses are worked out at the start of each block, over the saved history plus the session so far; a new session forgets the previous block. A pick draws a random number only when two or more exercises have weight, so one-exercise lessons ask the same seeded items as before. A lesson session's record keeps its first core exercise's identity while each attempt has its own exercise's, so changing exercise between blocks doesn't split the session. The Stretch label waits for step 5.

Changed 22 Dec 2026, from feedback that stretch exercises such as short melodies should come before single notes are mastered: with one step, a lesson's melodies (difficulty 3 against the one note's 1) waited for mastery, which takes at least 2 days. Measured over 300 fresh path sessions of 20: lesson 2 asks the one note 62%, the drone 20% and 3-note melodies 18%; lessons 3 and 4 the one note 75% and 3-note melodies 25%. Lesson 5's 4-note melodies (5 against 2) still wait; its design could add a shorter melody.

Changed 23 Dec 2026, from feedback that a session played as mostly single notes or mostly melodies: with one exercise per block, every run was 5 or more items of one exercise, and no block mixed single notes with melodies. Measured over 300 fresh path sessions of 20, before and after: on lessons 3 and 4 the mean run of one exercise went from 8.3 items to 1.7, blocks mixing single notes and melodies from 0% to 99%, and the longest run from 20 to 6; the melody share rose from 25% to 32%. On lesson 2, runs went from 6.8 to 1.8, mixed blocks from 0% to 81% (the rest are drone blocks), and the shares are the one note 56%, the drone 18% and melodies 26%. Lesson 5, whose only other exercise is over a drone, is unchanged: 75% and 25% by block.

Changed 24 Dec 2026, from feedback that melodies crowded out single notes after a few sessions of a lesson: once the one note was mastered it weighed 0.5 against 4 for the easiest melody. Now a mastered one-note exercise weighs at least 3 (`masteredSingleNoteWeight`) while anything in the lesson is unmastered. Measured over 500 simulated sessions of 20 with the one note after a cadence just mastered, its share before and after: lesson 2, 8% → 26%; lesson 3, 8% → 29%; lesson 4, 13% → 39%; lesson 5, 8% → 27%. Lessons 2 and 5 ask about another 30% as single notes over a drone. With everything mastered, exercises weigh the same as each other, as before.

### Choosing the notes

Within an item, the type asks for degrees with the planner's weights. These are the progressive exercises proposal's weighting, never built, now applied to every type:
- **New tones** (`newTones`): ×2 until each has 20 answers in the lesson's exercises.
- **Weak degrees** (below 80% over their last 20 answers in this exercise): ×1.5. The open question there suggests ×1.5 rather than ×2, and a short, per-degree window rather than the unlock window.
- **Repeats:** the degree just asked keeps its `RepeatedNotes` weight. For melodies, this applies note to note within the melody.
- **Cap:** no degree is more than 3 times as likely as the least likely one.

As built in step 3 (20 Dec 2026): new and weak multiply, the cap then lowers any weight above 3 times the least, and the repeat weight multiplies in last, so Never still rules a repeat out; the cap is applied before repeats, so it bounds the learner's weighting, not the repeat setting. New tones are counted per degree (a new upper do counts every do answer). Weak degrees need at least 5 answers in the window of 20 and compare in whole percents. Weights are recomputed for each item over the saved history plus the session so far. Free practice applies only weak degrees, with **Weight weak notes** on (off by default).

### Melodies

Revised 22 Dec 2026, from feedback that melodies should do what melodies do: repeat notes, and turn as often as they like. A melody is any series of the lesson's tones, weighted by how melodies move, so it sounds like music, not random notes. Moves count the lesson's tones in pitch order, not scale steps, so "step" means the next tone of the lesson (with do, mi, sol, a step is a third). The weights (`melodyRule`, starting values):

| Move | Weight | Example with do, mi, sol, upper do |
| --- | --- | --- |
| **Step** to the next tone up or down | 1 | mi to sol |
| **Repeat** the same note | 0.5 | sol, sol |
| **Leap** over one tone | 0.5 | do to sol |
| Leap over two or more | halves again per tone | do to upper do |
| Any move further the same way **after a leap** | ×0.5 | do, sol, upper do is less likely than do, sol, mi |

- **Widest leap:** an exercise can set `maxInterval` in semitones, an octave if unset; the identity names it (`…|leap7`) only when narrower. This replaces shapes as a lesson's lever on how melodies move.
- **Balance by degree:** each degree weighs a factor fitted so its share of the notes is its share of the base degree weights (new and weak tones still count), as since 21 Dec 2026.
- **Repeats:** notes repeated inside a melody are part of it, whatever the Repeated notes setting; that setting weighs only a melody starting on the note just asked.
- There is no start-on-do option: starting on do turns dictation into recognising intervals, which scale-degree training avoids.

As built (22 Dec 2026): the weights are a product over moves, so the choice is exact over every melody without listing them: a pass forward and back over the tones (states: tone and the last leap's direction) gives each degree's share for the fitting and draws one melody, note by note from the end. Under 1 ms a melody for up to 8 tones, about 9 ms for 6 notes of the chromatic set; fitted factors are cached. Measured over 3000 melodies: steps 51–62% of moves, repeats 16–23%, leaps over one tone 17–19%; 29–46% of 3- and 4-note melodies repeat a note somewhere; every degree within a point of its even share.

Before 22 Dec 2026, melodies were built from five shapes (run, arch, neighbour, leap and return, chord outline), which ruled out repeated notes and most turns: with three notes, mi, do, sol (down, then a leap up) could not happen.

### Filling in missing notes

Added 22 Dec 2026, from the owner: an easier step between one note and a whole melody, mixed in with dictation. Part of the melody is filled in, and the learner plays the missing notes. It is a `dictation` option, `missing` (1 to `length` − 1; every note if unset), not a type of its own, so the prompt, playback, grading, history and mastery are shared. It follows the goals in `CLAUDE.md`: answering is playing the melody, not filling in a form.

Changed 24 Dec 2026, from the owner: until then the app played the given notes itself and stopped at each gap for the learner. That was harder than playing the whole melody back, because the stops broke the memory of it. Now the learner plays every note, so it is dictation with some of the answers shown.

**The interaction:**
1. **The block starts** like any other. The line under the key says "Fill in the missing note" or "Fill in the 2 missing notes", with Stretch when it applies. The first time, a one-line note explains it: "Listen, then play the whole melody. Some of its notes are named for you."
2. **The slots** show every note of the melody in order: given notes muted and named from the start, by syllable alone whatever the label styles (changed 24 Dec 2026, from the owner; until then they showed ♪ until the answer), missing ones as empty dashed slots.
3. **Hear the melody.** The cadence or drone, then the whole melody, gaps included, each slot lighting as its note sounds; the keyboard stays dark. Without this, a gap would be a guess.
4. **Play it back.** The learner plays every note in order, given ones included, at their own pace; the app plays nothing by itself. Once the melody has sounded, the slot to play next pulses. At a given note, only its own degree, in any octave, moves on; any other key just sounds, so a stray key can't push the answers out of line. At a gap, any key sounds and fills it. A drone keeps sounding.
5. **No marks mid-phrase.** Marking comes at the end. As in plain dictation, keys are taken during the prompt too, cutting it short, and the replays keep the learner's place. Tapping a given slot sounds its note without moving on.
6. **Feedback.** The key for the melody's last note, given or missing, grades it. Right: ✓ on the filled slots and the walk to do in tempo from the last note. Wrong: ✗ with the right note named, then the whole right melody with the slots lighting, then the walk.
7. **Counting.** The item earns the share of the missing notes answered right (partial credit, 24 Dec 2026); statistics and mastery count only the missing notes, toward the fill-in exercise's own mastery.

**Which notes go missing:** drawn one by one among the melody's notes, each weighted by its degree's base weight, so a gap falls on a new or weak note more often. **Identity:** `…|fill1`, after `leap…` and before `noResolve`. **Difficulty:** missing notes + 1 (hearing them within a melody) + the usual extras, at least 1 and always one below the whole melody: 3 notes with 1 missing is 2, 4 with 2 missing is 3.

**In lessons** (Scale degrees): lesson 2 adds 1 missing of 3; lesson 3, 1 of 3 and 2 of 4; lesson 4, 1 of 3; lesson 5, 1 of 4, which gives it a melody before mastery. Lesson cards name them "Fill in 1 of 3". **In free practice**, a **Missing notes** row from 2 notes per question: All (dictation), or 1 to one fewer than the notes.

As built (22 Dec 2026), measured on 23 Dec 2026 with exercises mixed question by question (see *Choosing the exercise*), over 150 fresh path sessions of 20, answered right: lesson 2 asks the one note 49%, fill-in 19%, 3 notes 17%, over a drone 15%, and its gaps fall on mi, the new tone, 61% of the time; lesson 3, the one note 50%, the three melody exercises 16–17% each; lesson 4, the one note 57%, fill-in 22%, gaps on re 49%; lesson 5, the one note 56%, fill-in 25%, over a drone 19%, gaps on la 43%. Lesson 5's cadence blocks now mix too (80% of blocks mix single notes and melodies), and a run of one exercise averages 1.3 to 1.9 questions. Gaps fall evenly across positions. On the web, the session's slots light during every melody prompt, plain dictation included.

**Later:** keeping time through gaps (the app plays the given notes, the beat goes on, and the learner must play on it), as a harder option; and Complete the I arpeggio (on hold) as a case of this, do, mi, then two gaps.

### Settings per course

```ts
interface PlannerSettings {
  blockLength: number;              // 5; a lesson can override it
  statusWeights: Record<ExerciseStatus, number>;
  weakDegreeWeight: number;         // 1.5
  newToneWeight: number;            // 2
  maxDegreeWeightRatio: number;     // 3
}
```

These are part of what makes a teaching method. For example, one method might use long blocks and no stretch exercises, and another short blocks and a heavy stretch weight.

## Teaching methods as courses

### The built-in course

**Scale degrees: major keys** keeps today's order of tones and adds exercise types early. (Renamed from "Functional hearing" on 20 Dec 2026, so the app isn't confused with the Functional Ear Trainer app.) Its first five lessons:

| Lesson | Objective | Exercises (difficulty, ★ = core) | Points |
| --- | --- | --- | --- |
| 1 · Do, Sol | Tell do from sol after a cadence | Identify ★ (1) (the 2- and 3-note melodies were dropped on 21 Dec 2026: with two notes there are only two melodies of each length) | 1 |
| 2 · Mi | Recognise the tonic triad: do, mi, sol | Identify ★ (1); Identify over a drone (2); Dictation, 3 notes (2); Complete the I arpeggio (2) | 1 |
| 3 · Upper do | Hear the octave | Identify ★ (1); Dictation, 3 notes (2); Dictation, 4 notes (3) | 1 |
| 4 · Re | Hear re and its pull down to do | Identify ★ (1); Resolve (2); Dictation, 3 notes (2) | 1 |
| 5 · La | The major pentatonic | Identify ★ (2); Dictation, 4 notes (3); Identify over a drone (3) | 2 |
| 6 · Fa | Hear fa and resolve it down to do | Identify ★ (2); Resolve ★ (3); Dictation, 3 notes (2) | 5 |
| 7 · Ti | Hear ti and resolve it up to do | Identify ★ (2); Resolve ★ (3); Dictation, 4 notes (3); Identify over a drone (3) | 5 |

Later lessons follow the same pattern through today's levels 8 to 13:
- **Fa and Ti** make Resolve core, since resolving is their objective.
- **The chromatic lessons** add Identify over a drone and short dictation.
- **Level 13 (Drone)** becomes an exercise in the chromatic lessons, not a lesson of its own.

Every lesson keeps Identify after a cadence as core. **Points vary by lesson** (decided 20 Dec 2026): lessons 1 to 5 pass on Identify alone, and the other exercises reach the learner as stretch and review blocks. From Fa on, a lesson needs more: Resolve is core, and the points (5) need Identify and Resolve. Later lessons need Identify plus at least one other exercise. Classic levels was to remain for learners who only want today's exercise; it was removed on 23 Dec 2026.

As built in step 5 (20 Dec 2026): lessons 1 to 5 without Complete the I arpeggio and Resolve, which come with steps 6 and 7. Difficulties are the types' starting values, so every Dictation is one higher than in the table, since Dictation's starting difficulty is its length: lesson 1's melodies are 2 and 3, lesson 2's 3, lesson 3's 3 and 4, lesson 4's 4 (5 notes in the set), lesson 5's 5. Identify and the drone match the table. Points are as in the table and Identify alone still reaches them; with these values lesson 1's 2-note melody is its stretch exercise and the 3-note one is too hard until Identify is mastered. Dictation exercises allow every shape and start anywhere (lesson 2's "starting on do" was dropped on 21 Dec 2026). Lessons 6 to 13 are, until step 8, Classic levels 6 to 13 as Identify-only lessons with the same exercises and points, so mastery is shared, and lesson 13 is still the drone lesson.

### A course that changes nothing

**Removed on 23 Dec 2026** (owner). The picker stays in the code and shows once there are two courses. What was mastered on it carries over to Scale degrees; see `decisions.md`. As it was designed: **Classic levels** is today's path, generated from `LevelPath.majorKeys`. Each lesson has one exercise, Identify, which is core, and the points are its difficulty. Shipping this first proves the model with no change for learners. It stays in the course picker for anyone who prefers single-tone practice (decided 20 Dec 2026).

### Examples of other methods (later, not in the plan)

- **Melody first.** A Kodály-style order: sol and mi, then la, do and re, with dictation and Complete the arpeggio as the core exercises and Identify as optional.
- **Tendency tones.** A Berklee-style order: the tonic triad, then ti, fa and their resolutions, with Resolve core from the start.
- **Pack courses.** The note set packs proposal's "customised learning paths": a Blues pack could ship a short course of its own.

### More built-in courses (later, not in the plan)

Added 23 Dec 2026, from the owner. A course is a whole subject, so new subjects become new courses beside Scale degrees: major keys. Ideas so far: minor scale degrees, the modes, and jazz melodies. The course switch appears once there are two. Minor keys and modes need the key and its cadence to support more than major first.

### Custom courses (later, not in the plan)

Added 23 Dec 2026, from the owner. Instructors and music educators could make their own courses, export them, and share them for others to import. Courses are already plain data, which helps. To settle in its own proposal: the file format and its version, checking a file on import, ids that can't clash with built-in courses, what happens to progress when a course is changed and imported again, and the editor.

## Free practice

Free practice becomes "choose an exercise":
- **Type:** Identify by default.
- **Notes:** the note set picker, as now.
- **The type's other parameters:** cadence or drone, dictation length and so on.

It records attempts with the same identity as a lesson exercise, so it counts toward mastery, as today.

Revised 21 Dec 2026: with one exercise type, free practice offers **Notes per question** (1–6) and cadence or drone, in place of the Exercise menu.

## Storage and migration

| Key | Holds | Migration |
| --- | --- | --- |
| `earTrainer.sessions` | Session records, version 2: each has `attempts`, each with the exercise identity, type, difficulty, key, the expected notes, the answered notes, replays and seconds. A session's settings gain `lesson` and `course` | Version 1 records are read as Identify attempts with the record's identity. They're converted on load and saved as version 2 on the next write |
| `earTrainer.courseProgress` | Course id → `{ passedLessonIDs, masteredExercises: { identity → date } }` | From `earTrainer.pathProgress`: `majorKeys.N` maps to lesson N of Classic levels, and to lesson N of Scale degrees for N up to 12; level 13 there is the drone exercise of lesson 12. The passed levels' Identify exercises are marked mastered |
| `earTrainer.course` | The selected course | Default: Scale degrees |
| `earTrainer.selectedLesson` | The lesson picked, as `selectedLevel` today | From `earTrainer.selectedLevel` |

- **Mastered exercises are stored,** not only derived from history, so they survive the 500-session history limit, as passed levels do now.
- **Old keys are left in place** for one release. Then they're removed.

As built in step 2 (20 Dec 2026): the migration runs once, while `earTrainer.courseProgress` is absent, and dates each mastered exercise by the newest session with an attempt of it, else the time of migration.

Revised 23 Dec 2026: the keys above were renamed with the terms, and data saved under the old ones moves over on load; see *Courses and lessons* in `decisions.md`.

Revised 21 Dec 2026: with no learners yet, the migration from `earTrainer.pathProgress` and the seeding below were removed. The default is the saved course, else Scale degrees, and each course keeps its own progress.

As built in step 5 (20 Dec 2026): the default is Scale degrees for new learners only; with no saved course, a learner who was on the path (Classic levels progress, a chosen lesson or a path session) keeps Classic levels, and the choice is then saved. Scale degrees progress is seeded once, the first time it is opened, from Classic levels progress: lesson N passed for N up to 12, and 13 while lesson 13 is the interim drone lesson; mastered exercises are copied by identity. After that each course keeps its own progress. A lesson session's settings have `lesson` and `course` in place of `level`, which is still read.

## UI (web)

- **Practice start card:** Lesson or Free practice, as Path or Free practice today. The lesson card shows the objective, each exercise with its difficulty as dots, its status (new, learning, mastered, needs review), and points toward passing ("4 of 6 points").
- **Course screen:** replaces the level list. Lessons under unit headings, each with a progress ring, the suggested one marked. A course picker at the top, with each course's description (since 23 Dec 2026 the picker shows only with two or more courses).
- **Question header:** the exercise's instruction ("Write down the 3-note melody"), and a **Stretch** tag on stretch items. The first time a type is met, a one-line explanation with a Got it button.
- **Answer area:** for multi-note types, a row of slots above the keyboard and a Delete key.
- **Session summary:** per exercise, items right, plus degrees that improved or slipped, as now. Newly mastered exercises are listed, and a passed lesson is shown as "Lesson 2 · Mi passed", as levels are now.
- **Progress screen:** per lesson, the highest difficulty mastered, and a per-type view of accuracy per degree.

As built in step 5 (20 Dec 2026): the lesson list keeps the start card's All lessons › link (moved into the card's first line) and gains the picker and unit headings; progress rings aren't built. The lesson card shows the mastery checks of the exercise being worked on, on a line or two, so it stays as tall as the level card was. The instruction line shows on lesson sessions only, and the Stretch tag reads "Stretch" with "harder than your current exercise" as its accessible text and tooltip. The summary lists only the exercises the session's attempts mastered.

Revised 23 Dec 2026: the lesson card shows a mastery ring per exercise and a To pass bar in place of the dots, statuses and points, and the lesson list has a compact course switch; see the [UI simplification](ui-simplification.md).

## Native app

Unchanged until the web version has been tested and the design and implementation are reasonably stable (decided 20 Dec 2026). Then port in one go:
- the types and `fixtures/` for item generation from a seed, grading, mastery and the planner's weights;
- the same storage migration.

Until then the native app keeps levels and paths. Its session records stay version 1, and the web reads version 1 either way.

## Implementation plan

Each step is a pull request, web only.

| Step | What | Learner sees |
| --- | --- | --- |
| 1 | `ExerciseType` interface; Identify as its first type, with `Question` and the prompt helpers moved under it; attempts in session records (version 2) with version 1 read on load. Tests that Identify generates, plays and grades exactly as today | Nothing |
| 2 | `Lesson`, `Course`, `PassRule`, mastery over attempts, passing by core and points, the subset rule. The Classic levels course generated from `LevelPath.majorKeys`. Progress migration. The Path tab runs on courses | Nothing, except passing now uses the attempt window. Check that the 13 levels pass on the same sessions in tests, and note any difference |
| 3 | The planner: blocks, exercise weights, degree weights. Still one exercise per lesson, so only the note weighting shows | Weak and new tones come up more |
| 4 | Dictation type with melody shapes, slots and the Delete key, feedback | Free practice offers Dictation |
| 5 | The Scale degrees course, lessons 1–5 with Dictation and the drone. Lesson card with exercises, difficulty and points. Course picker | Dictation from lesson 1 |
| 6 | **One exercise type** (revised 21 Dec 2026): Identify becomes the one-note melody; melodies over a drone; one introduction and one Replay button; Notes per question in free practice; lesson cards name exercises by length | One kind of exercise, of 1 to 6 notes |
| 7 | **On hold** (21 Dec 2026): Resolve and Complete the arpeggio, to be revisited with the one-type model | |
| 8 | Scale degrees lessons 6–12 | |
| 9 | Progress screen by lesson and type | |
| 10 | Docs: `decisions.md` and `status.md`, with the results of the testing notes below | |

Steps 1–3 replace the plan's remaining "weighted generator" step from the progressive exercises proposal. Step 2 replaces the native-app step of the custom note sets and levels proposal, for the web.

## How this fits the other proposals

- **Progressive exercises.** Its order of tones and research stay. Its levels become lessons, and its stage 5 ("less help") becomes exercises with harder parameters inside lessons, not extra levels.
- **Custom note sets and levels.** Note sets are unchanged and are what lessons and exercises use for tones. The path and level editors become a lesson editor later.
- **Note set packs.** Cadence types become an exercise parameter (`cadence`), already part of the identity. A pack can later ship lessons or a course. The "melodic dictation" later use is step 4 here.
- **Session history.** Comparisons ("85%, up from 72% over your last 5 … sessions") move from sessions of one identity to attempts of one exercise.

## Decisions

Settled with the owner on 20 Dec 2026:

1. **Naming.** The UI says "Lesson" ("Lesson 2 · Mi") and "Course" (revised 23 Dec 2026; first "Course" and "Curriculum").
2. **Points vary by lesson.** Lessons 1–5 of Scale degrees pass on Identify alone; from Fa on, a lesson needs Identify and at least one other exercise (Resolve for Fa and Ti).
3. **Dictation earns partial credit:** an item counts for the share of its asked notes answered right (revised 24 Dec 2026; first all or nothing).
4. **Melodies move like melodies:** any series of the lesson's tones, weighted towards steps, with repeated notes and leaps (revised 22 Dec 2026; first built from five shapes).
5. **Blocks** are 5 items, one key and one key context, by default; a lesson can set its own length. Within a block the exercise is drawn for each item (revised 23 Dec 2026; first one exercise per block).
6. **Mastery** uses the draft values for every type: 30 attempts, 85% of notes, 80% per degree over at least 5 notes, 2 days; Needs review below 70% over 20.
7. **Stretch** blocks have weight 1 against the frontier's 4, are labelled Stretch, and count toward their own exercise's mastery.
8. **Classic levels stays** as an option in the course picker. Reversed on 23 Dec 2026: it is removed.
9. **Native** waits until the web version is tested and the design and implementation are reasonably stable.

Settled on 21 Dec 2026:

10. **One exercise type.** Identify is the one-note melody, and every exercise is a melody after a cadence or over a drone. The code keeps supporting several types for the future.
11. **Resolve and Complete the arpeggio are on hold.** Whether they become types of their own or melody shapes (for example, a resolution shape such as fa, mi, re, do) is decided later.
12. **Every length resolves to do,** as an exercise option that is on by default; turning it off makes the exercise one harder.

Settled on 22 Dec 2026:

13. **Filling in missing notes** is a melody option, mixed into lessons 2 to 5 as an easier step than the whole melody. The learner hears the melody, then plays all of it, with the given notes named (changed 24 Dec 2026).

## To evaluate in testing

- The mastery numbers (decision 6), and whether 85% of notes is enough for a melody to count as mastered.
- Marking by position: an extra or skipped note early in a melody can make the notes after it wrong.
- The stretch weight and the struggling rule (decision 7): whether harder exercises feel introduced or intrusive.
- Block length (decision 5) once a lesson has three or four exercises.
- Melodies over a drone: whether they need a difficulty point of their own beyond the formula's.
- Whether passing lessons 1–5 on Identify alone leaves dictation too optional, now that stretch blocks are the only way it reaches learners there.
