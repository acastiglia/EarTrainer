# Ear Trainer: progressive exercises proposal

19 Dec 2026

## Summary

Add a guided path of levels to the scale-degree exercise. Each level adds one or two degrees to what the learner already knows, starting from the tonic triad and moving through the diatonic degrees to the chromatic ones, then makes the context harder. A level unlocks the next once the learner is accurate on every degree in it, over more than one day. Inside a level, degrees the learner confuses come up more often.

This is the phase 2 "guided level path" and "adaptive weighting" in the [main proposal](ear-trainer.md). Free practice with the presets stays as it is. The path depends on the [session history](session-history.md) for the recent results per degree that its unlock rules and weighting need.

## What the methods and research suggest

| Source | What it does or found | What the path takes from it |
| --- | --- | --- |
| Berklee *Ear Training 1* ([Berklee Online](https://online.berklee.edu/courses/ear-training-1)) | Solfège and the major scale first, then leaps in the I chord, then major-key tendency tones and their resolutions, then broken thirds, indirect resolutions, the tritone and sixths | The tonic triad comes first; tendency tones (ti, fa) are taught with their resolutions |
| Berklee *Ear Training Fundamentals* ([Berklee Online](https://online.berklee.edu/courses/ear-training-fundamentals)) | Movable do, then the tonic I chord with tendency tone pairs, then I, IV and V, and tonic against non-tonic function | Degrees are heard against the key's harmony, as the app's cadence already does |
| Kodály sequence ([Wikipedia](https://en.wikipedia.org/wiki/Kod%C3%A1ly_method)) | The pentatonic degrees (sol, mi, la, do, re) come first, one at a time and cumulatively; fa and ti, the half steps, come last. Exact order varies by teacher | Add one degree at a time, keep all earlier ones in play, and leave the half-step degrees fa and ti until after the pentatonic set |
| Tonal hierarchy, probe-tone studies ([Krumhansl & Kessler 1982](https://static1.squarespace.com/static/61509123dbba3159acb3709f/t/615093380580ec0880020ca5/1380667475029/KrumhanslKessler1982TracingPerceviedTonalOrg-SpatialRep-Keys.pdf); [Sage encyclopedia](https://sk.sagepub.com/ency/edvol/embed/music-in-the-social-and-behavioral-sciences/chpt/probetone-method)) | After a key is set, listeners hear do, mi and sol as fitting best, then the other diatonic degrees, then the five chromatic ones | Order levels from most to least stable: triad, other diatonic degrees, then chromatic |
| Functional Ear Trainer (Alain Benbassat) and its open-source clone ([FET](https://www.github.com/DimitriosLisenko/fet)) | A cadence, then one note to name by degree; learners choose which degrees to practise and add them gradually, starting from the tonic | The same loop the app already uses, with a fixed order and unlock rules in place of manual choice |
| Interleaving and spacing ([interval study, SMU](https://ink.library.smu.edu.sg/soss_research/4316); [Carter & Grahn 2016](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2016.01251/full); [Pavlik et al.](https://digitalcommons.memphis.edu/facpubs/8219)) | Mixing interval types within practice beat practising them in blocks for identifying melodic intervals by ear. In performance practice, mixing lowered scores during training but helped long-term learning. Spacing and forgetting shape how well interval identification is retained. All are small studies | Mix all of a level's degrees in every session rather than drilling the new one alone, and require practice on separate days before a level unlocks |

The Berklee and Kodály orders agree on the main points: the tonic triad first, the half-step tendency tones later, and new degrees added to, not swapped for, the old ones. Neither publishes a degree-by-degree order for this exact exercise, so the order below is this proposal's synthesis, not a copy of either.

## The path

Every level asks for scale degrees after a cadence, in a new random key every five questions, as today. A level lists the degrees it asks for; all earlier degrees stay in play.

### Stage 1: the tonic triad

| Level | Degrees | Why |
| --- | --- | --- |
| 1 | do, sol | Tonic and dominant: the two most stable degrees, and an early lesson of Berklee's *Basic Ear Training* (tonic/dominant relationships) |
| 2 | do, mi, sol | The whole tonic triad, Berklee's "leaps in the I chord" |
| 3 | do, mi, sol, upper do | The octave: the same degree in two places (the existing Do, Mi, Sol, Do preset) |

### Stage 2: the pentatonic degrees

| Level | Degrees | Why |
| --- | --- | --- |
| 4 | + re | The step above do, resolving down to it |
| 5 | + la | Completes the major pentatonic set (do, re, mi, sol, la) that Kodály teaches before the half steps |

### Stage 3: the tendency tones

| Level | Degrees | Why |
| --- | --- | --- |
| 6 | + fa | Half step above mi, resolving down to it; the first tendency tone |
| 7 | + ti | Half step below do, the leading tone. Completes the major scale |
| 8 | All seven, with confusable pairs weighted up | Mi–fa, ti–do and re–mi are where learners most often confuse neighbours |

### Stage 4: chromatic degrees

Chromatic degrees are the least stable and all fit a major key about equally badly in the probe-tone studies, so they are ordered by how often they turn up in major-key music, which is this proposal's judgment:

| Level | Degrees | Why |
| --- | --- | --- |
| 9 | + te (♭7) | Common in rock, blues and Mixolydian tunes |
| 10 | + me, le (♭3, ♭6) | Borrowed from the parallel minor; also prepares minor keys |
| 11 | + fi (♯4) | The leading tone of the dominant, heard in secondary dominants |
| 12 | + ra (♭2) | The Neapolitan; the rarest of the five |
| 13 | All twelve | The existing Chromatic preset |

### Stage 5: less help

The degrees stay at all twelve; the help around them shrinks. Each level repeats the full chromatic set:

| Level | Change |
| --- | --- |
| 14 | Drone instead of a cadence |
| 15 | The cadence only on a key change, not before every question, so the learner holds the key in mind |
| 16 | Shorter notes and a wider range: targets spread over two octaves |

Minor keys (phase 2) get a parallel path, starting from their own tonic triad, once major is complete.

## Unlocking a level

A level unlocks the next when all of these hold, from the session history:

- **Accuracy:** at least 90% over the learner's last 30 answers in the level.
- **Every degree:** at least 80% on each of the level's degrees over its last 10 answers, so a strong degree can't hide a weak one.
- **Spacing:** those answers span at least two days, so a level is passed by what was remembered, not by one long sitting.

These are starting values to tune with use. The learner can see how close they are on the level card, for example "87% of 30 · ti 7/10 · 1 of 2 days".

Learners can also **test out** of a stage: a 20-question check on the stage's degrees, passed at 90%, unlocks every level in it. This serves people who already hear the triad or the diatonic scale, as Berklee places entering students past early courses by test ([Ear Training Core](https://college.berklee.edu/node/2464596)).

A level never locks again. If a degree slips below 70% over its last 10 answers, weighting brings it up more often (below) and the Progress screen points it out.

## Weighting inside a level

Today the generator picks each degree equally often (never the same one twice in a row). On the path it picks degrees with weights instead:

- A **new** degree counts double until it has 20 answers in the level, so it gets practice without being drilled alone.
- A **weak** degree, below 80% over its last 10 answers, counts double; this is the "adaptive weighting" of phase 2.
- **Confused pairs:** when degree A is often answered as B, B counts one and a half times too, so the two are heard side by side.
- No degree is more than three times as likely as the least likely one, and none repeats in a row, so every session still mixes everything.

Free practice with the presets keeps the current equal weighting.

## How it looks

- **Practice** gains a choice between **Path** and **Free practice**. On the path, the top of the screen shows the level and its degrees instead of the preset.
- A **Path** view (on the Progress tab) lists the levels in stages, with the current one open: its degrees, its progress toward unlocking, and the test-out check for later stages.
- When a level unlocks, the end-of-session summary says so and names the new degree, and the next session starts with a short demonstration: the cadence, the new degree, and its resolution, played and lit once before the questions.
- Settings that a level fixes (degrees, context, range) are shown as set by the level rather than hidden; free practice keeps them editable.

## Architecture

- **Core, in both Swift and TypeScript:** `Level` (degrees, octaves, context, cadence frequency, note length), the path as data (`levels`), `UnlockRule` and `progress(for: level, in: history)`, and a weighted `QuestionGenerator` mode. All are pure functions of the level and the session history, checked across cores with shared fixtures, as the existing behaviour is.
- **Apps:** the current level is saved with the settings. The web app gets the path first; the native app follows once it has sessions and the session history.
- **Dependencies:** session history (for unlock rules, weighting and the Path view); cadence-only-on-key-change (level 15) and wider target ranges (level 16) are new prompt options in the core.

## Plan

1. **Weighted generator** in both cores, usable by free practice behind a setting, to test weighting before the path exists.
2. **Levels and unlock rules** in both cores, with fixtures.
3. **Web path:** Path or Free practice, level card, Path view, unlock summary and demonstration.
4. **Test-out checks.**
5. **Stage 5 options:** cadence only on key change, wider target range.
6. **Native app**, after its sessions and session history.

## Open questions

- **Order inside stages.** Re before la follows "step above do" reasoning; Kodály often introduces la before re. Either is defensible; real results per degree could settle it.
- **Thresholds.** 90% over 30, 80% per degree over 10, two days, and the 70% slip warning are starting values.
- **Singing.** Every method above pairs hearing with singing. The planned "sing or play it back" exercise (phase 4) could later become part of passing a level.
- **Melodies.** Phase 2 melodies could reuse the same path, asking for short melodies drawn from the unlocked degrees.

## Sources

- Berklee Online, [Basic Ear Training](https://online.berklee.edu/courses/basic-ear-training), [Ear Training 1](https://online.berklee.edu/courses/ear-training-1) and [Ear Training Fundamentals](https://online.berklee.edu/courses/ear-training-fundamentals) course outlines; Berklee, [Ear Training Core](https://college.berklee.edu/node/2464596).
- [Kodály method](https://en.wikipedia.org/wiki/Kod%C3%A1ly_method), Wikipedia; [a Kodály sequence](https://wichita.edu/academics/fine_arts/music/kodaly/documents/G_2009_Wichita_A_KODALY_SEQUENCE_FINAL.pdf), Wichita State University.
- Krumhansl, C. L. & Kessler, E. J. (1982), [Tracing the dynamic changes in perceived tonal organization in a spatial representation of musical keys](https://static1.squarespace.com/static/61509123dbba3159acb3709f/t/615093380580ec0880020ca5/1380667475029/KrumhanslKessler1982TracingPerceviedTonalOrg-SpatialRep-Keys.pdf), *Psychological Review*; [Probe-tone method](https://sk.sagepub.com/ency/edvol/embed/music-in-the-social-and-behavioral-sciences/chpt/probetone-method), Sage encyclopedia.
- [Functional Ear Trainer](https://apps.apple.com/app/id1088761926) (Alain Benbassat's method); [FET](https://www.github.com/DimitriosLisenko/fet), an open-source clone.
- [Learning melodic musical intervals: to block or to interleave?](https://ink.library.smu.edu.sg/soss_research/4316); Carter, C. E. & Grahn, J. A. (2016), [Optimizing music learning: exploring how blocked and interleaved practice schedules affect advanced performance](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2016.01251/full), *Frontiers in Psychology*; Pavlik et al., [Modeling and optimizing forgetting and spacing effects during musical interval training](https://digitalcommons.memphis.edu/facpubs/8219).
- Gordon's [Music Learning Theory](https://en.wikipedia.org/wiki/Gordon_music_learning_theory) was also consulted; its published tonal sequence wasn't available to check, so it isn't relied on here.
