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

Every level asks for scale degrees after a cadence, in a new random key every five questions, as today. A level lists the degrees it asks for; all earlier degrees stay in play. The first built-in path (19 Dec 2026) leaves out level 8, the same exercise as level 7 until weighting exists, and leaves 15 and 16 for later, so its levels are this table's 1 to 7 and 9 to 14, numbered 1 to 13; see the [custom note sets and levels proposal](note-sets-and-levels.md#implementation-plan).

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

A level unlocks the next when the learner is accurate on it **now**, judged on their last few sessions rather than lifetime accuracy. The rule is set out in the [custom note sets and levels proposal](note-sets-and-levels.md#deciding-when-to-move-on); by default, over the last 3 sessions of the level with at least 10 answers each:

- at least 90% overall;
- every session at least 80%, so one good session can't carry weak ones;
- every degree at least 80%, over at least 5 answers, so a strong degree can't hide a weak one;
- sessions on at least 2 different days, so a level is passed by what was remembered, not by one long sitting.

These are starting values to tune with use; Relaxed and Strict presets adjust them together.

Learners can also **test out** of a stage: a 20-question check on the stage's degrees, passed at 90% overall and 80% on every degree, unlocks every level in it. This serves people who already hear the triad or the diatonic scale, as Berklee places entering students past early courses by test ([Ear Training Core](https://college.berklee.edu/node/2464596)).

A level never locks again. If a degree slips below 70% over the same window of recent sessions, weighting brings it up more often (below) and the Progress screen points it out.

## Weighting inside a level

Today the generator picks each degree equally often, with the degree just asked at half the weight of each other one (20 Dec 2026; it used to never repeat, which made two-note levels strictly alternate). On the path it picks degrees with weights instead:

- A **new** degree counts double until it has 20 answers in the level, so it gets practice without being drilled alone.
- A **weak** degree, below 80% over the learner's recent sessions of the level, counts double; this is the "adaptive weighting" of phase 2.
- **Confused pairs:** when degree A is often answered as B, B counts one and a half times too, so the two are heard side by side.
- No degree is more than three times as likely as the least likely one, so every session still mixes everything. The degree just asked keeps its halved weight on top of these.

Free practice keeps the current equal weighting unless the learner turns on **Weight weak notes** in Settings, off by default. It applies the same weights to the chosen note set, with "new" meaning nothing, so weighting can be tried before the path exists.

Built on the web on 20 Dec 2026 as step 3 of the [curriculum proposal](curriculum.md#choosing-the-notes), with weak degrees at ×1.5 over each degree's last 20 answers, and without confused pairs.

## How it looks, how it's built, and in what order

The [custom note sets and levels proposal](note-sets-and-levels.md) covers these, and replaces the outline that was here:

- **Data:** levels are built on note sets, which learners can also make themselves, and paths are ordered lists of levels. The path above is the built-in "Major keys" path, which learners can duplicate and edit.
- **UI:** a Path or Free practice switch on the Practice start card, a level card showing the unlock rule, an end-of-session unlock summary with a demonstration of the new degree, and a Path screen pushed from Practice. Settings a level fixes show as set by the level.
- **Order:** note sets come first, then the session history, the weighted generator, levels and paths in the core, the path on the web, path editing, then test-out checks with stage 5's options and levels 15 and 16, and finally the native app.

## Open questions

- **Order inside stages.** Re before la follows "step above do" reasoning; Kodály often introduces la before re. Either is defensible; real results per degree could settle it.
- **Thresholds.** The unlock rule's numbers (last 3 sessions, 90% overall, 80% per session and per degree, two days) and the 70% slip warning are starting values.
- **Weighting strength.** Doubling a weak degree's weight may be too much: a learner struggling with one note could hear it so often that sessions feel like drilling it alone, and a run of correct answers would drop it back abruptly. The weights (double for new and weak degrees, one and a half for confused pairs, at most three times the least likely) are starting values; check them in human testing, for example by trying one and a half for weak degrees or scaling the weight with how far below 80% the degree is.
- **The weak-degree window.** "Weak" uses the unlock window (the last 3 qualifying sessions of the exercise, extended to 30 answers), so one measure drives unlocking and weighting. That may be too restrictive: a degree that was weak two sessions ago stays weighted up until those sessions leave the window, even after the learner has improved. Check it in human testing, for example against a shorter window of the degree's most recent answers.
- **Upper do along the path.** Upper do stays in play from level 3 to level 11 (20 Dec 2026), so octave recognition is practised throughout. In human testing, check whether that earns its place: level 12 (All twelve) then differs from level 11 only by dropping upper do, and free-practice Diatonic sessions don't count toward level 7. Dropping upper do after level 3 would make level 7 the Diatonic set and level 11 the Chromatic set, leaving 12 levels.
- **Repeat weight.** A repeat of the degree just asked has half the weight of each other degree (20 Dec 2026), so with two notes a repeat comes up one time in three and with seven, one in thirteen. Check in human testing whether repeats feel natural or still too rare or too frequent. It is now a setting, `RepeatedNotes` (Never, Rarely 1:4, Sometimes 1:2 as the default, Any time 1:1), under Settings › Advanced on the web (20 Dec 2026).
- **Singing.** Every method above pairs hearing with singing. The planned "sing or play it back" exercise (phase 4) could later become part of passing a level.
- **Melodies.** Phase 2 melodies could reuse the same path, asking for short melodies drawn from the unlocked degrees.

## Sources

- Berklee Online, [Basic Ear Training](https://online.berklee.edu/courses/basic-ear-training), [Ear Training 1](https://online.berklee.edu/courses/ear-training-1) and [Ear Training Fundamentals](https://online.berklee.edu/courses/ear-training-fundamentals) course outlines; Berklee, [Ear Training Core](https://college.berklee.edu/node/2464596).
- [Kodály method](https://en.wikipedia.org/wiki/Kod%C3%A1ly_method), Wikipedia; [a Kodály sequence](https://wichita.edu/academics/fine_arts/music/kodaly/documents/G_2009_Wichita_A_KODALY_SEQUENCE_FINAL.pdf), Wichita State University.
- Krumhansl, C. L. & Kessler, E. J. (1982), [Tracing the dynamic changes in perceived tonal organization in a spatial representation of musical keys](https://static1.squarespace.com/static/61509123dbba3159acb3709f/t/615093380580ec0880020ca5/1380667475029/KrumhanslKessler1982TracingPerceviedTonalOrg-SpatialRep-Keys.pdf), *Psychological Review*; [Probe-tone method](https://sk.sagepub.com/ency/edvol/embed/music-in-the-social-and-behavioral-sciences/chpt/probetone-method), Sage encyclopedia.
- [Functional Ear Trainer](https://apps.apple.com/app/id1088761926) (Alain Benbassat's method); [FET](https://www.github.com/DimitriosLisenko/fet), an open-source clone.
- [Learning melodic musical intervals: to block or to interleave?](https://ink.library.smu.edu.sg/soss_research/4316); Carter, C. E. & Grahn, J. A. (2016), [Optimizing music learning: exploring how blocked and interleaved practice schedules affect advanced performance](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2016.01251/full), *Frontiers in Psychology*; Pavlik et al., [Modeling and optimizing forgetting and spacing effects during musical interval training](https://digitalcommons.memphis.edu/facpubs/8219).
- Gordon's [Music Learning Theory](https://en.wikipedia.org/wiki/Gordon_music_learning_theory) was also consulted; its published tonal sequence wasn't available to check, so it isn't relied on here.
