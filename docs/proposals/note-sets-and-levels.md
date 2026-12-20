# Ear Trainer: custom note sets and levels

19 Dec 2026

## Summary

Make the notes an exercise asks for a piece of data, a **note set**, instead of one of six fixed presets, and let learners make their own. Then build **levels** and **paths** on note sets: a level is a note set plus how it is played and when it counts as passed, and a path is an ordered list of levels. The built-in path is the one designed in the [progressive exercises proposal](progressive-exercises.md); learners can copy it and change it, or build their own.

This comes before the rest of the progression work because everything else depends on it: levels are note sets with rules, the [session history](session-history.md) needs to know which notes an exercise used, and custom sets are useful on their own for drilling a few confusable degrees.

The proposal has three parts: the data model, the UI, and the implementation plan.

## Where the code is today

- `PresetNote` (a scale degree and an octave above the tonic's octave) already describes a note an exercise can ask for, and the question generator, the dimming of keys outside the exercise and the statistics work from a list of them.
- But the list is chosen through `DegreePreset`, a closed set of six names (`doMiSol`, `doMiSolDo`, `doReMiFa`, `solLaTiDo`, `diatonic`, `chromatic`) with their notes written into the code, in both cores. Settings store the name and reject any other value, so there is nowhere to keep a set a learner makes.

## Data model

All of this lives in both cores (Swift and TypeScript), with shared fixtures, as the existing types do.

### Note sets

| Field | Contents |
| --- | --- |
| `id` | Built-in sets keep their current names (`doMiSol` …); custom sets get a random id |
| `title` | Shown in pickers; custom sets default to their notes, for example "Mi, Fa, Ti" |
| `notes` | The `PresetNote`s it asks for, kept sorted and without duplicates |

- A set needs at least **two distinct degrees**, so there is something to tell apart. (The generator first never asked the same degree twice in a row; since 20 Dec 2026 a repeat is allowed at half the weight of each other degree.)
- Notes may span **two octaves** (octave 0 or 1), as Do, Mi, Sol, Do already does. The one-octave keyboard runs from do to upper do in the current key, so it already fits any set whose only octave-1 note is upper do. For sets with other octave-1 notes, the keyboard shows the two octaves from do to the do two octaves up, **in the current key**. Today's two-octave range is fixed at C4–C6, which can't hold, say, upper re in the key of B, so step 1 makes it key-relative.
- The six presets become built-in note sets with the same ids and titles, so saved settings and statistics keep working. `DegreePreset` is removed once nothing uses it.
- Custom sets are saved on the device, on the web under `earTrainer.noteSets`. If the selected set is deleted, practice falls back to Do, Mi, Sol.

### Exercises

An **exercise** is what a session practises and what the session history compares by: a note set's notes plus everything that changes how hard it is to hear them: the context (cadence or drone), the cadence frequency (every question, or only on a key change) and the target range. Its identity is derived from those, not from a name. For do, mi and sol (degrees 0, 4 and 7 in semitones, octave 0) after a cadence it is `0.0,4.0,7.0|cadence|every|oneOctave`. Note length, the key arpeggio and the practice key are left out: they change the experience less, and splitting on them would leave too little history to compare. Two sets with the same notes are the same exercise, so renaming or recreating a set keeps its history, and editing a set's notes starts a new one.

### Levels and paths

| Level field | Contents |
| --- | --- |
| `id`, `title` | For example "Level 6 · Fa" |
| `notes` | Its note set, inline, so a path is self-contained |
| `newNotes` | Which of its notes are new at this level, for the demonstration and the weighting |
| `context`, `cadenceEvery` | Cadence or drone; cadence before every question or only on a key change |
| `noteDuration`, `targetRange` | Optional; absent means the learner's own settings |
| `unlock` | The unlock rule, judged on the learner's most recent sessions of the level (see [Deciding when to move on](#deciding-when-to-move-on)). Default: the last 3 sessions, 90% overall, every session at least 80%, every degree at least 80%, on 2 different days |

| Path field | Contents |
| --- | --- |
| `id`, `title` | The built-in path is "Major keys"; copies are "Major keys (copy)" until renamed |
| `levels` | In order |
| `locksLevels` | Whether a level stays locked until the one before is passed. On for the built-in path; a learner's own path can turn it off and treat levels as a playlist. In the MVP (19 Dec 2026) it is off for the built-in path too: nothing is locked, and the path suggests the first level not yet passed |

The built-in path is read-only; to change it, the learner duplicates it.

Whether a level's rule is met is worked out from the session history, from sessions of the level's exercise, wherever they were practised. So practising "Do, Re, Mi, Sol" in free practice counts toward a level with those notes, and moving or editing a level never loses the answers already given.

Passing, though, is recorded: progress is kept per path as the current level and the set of levels passed. In the MVP (19 Dec 2026) progress is only the passed levels, and the suggested level, the first in path order not yet passed, stands in for the current level. The rule is checked at the end of each session, and a level that meets it is added to the passed set and stays there, even if the history that passed it is later trimmed (the history keeps 500 sessions) or the rule is made stricter.

A level can only be passed once it is unlocked. Sessions practised before then still count, so a learner who already practised a locked level's notes in free practice may pass it in their first session after unlocking it. In the MVP (19 Dec 2026) nothing is locked, so any level passes whenever its rule is met.

## Deciding when to move on

Lifetime accuracy is the wrong signal for moving up. It mixes the first, fumbling sessions on a level with today's, so a learner who now hears every degree can still read 70% for weeks; and when a degree slips, a long good record hides it. The question a level asks is "can you do this reliably now?", so the rule looks only at a trailing window of recent sessions, and lifetime figures stay on the Progress screen as context. This replaces the answer-count windows (last 30 answers, last 10 per degree) in the progressive exercises proposal.

### The window

The window is the learner's **last 3 sessions** of the level's exercise, wherever they were practised (on the path or in free practice):

- Only sessions with at least **10 answers** count, so a session ended after a few questions neither passes nor blocks a level.
- If those sessions hold fewer than **30 answers** in all (short sessions), the window reaches back to earlier sessions until it has 30, up to 6 sessions. Every check below applies to every session in the window.
- Days are calendar days in the learner's time zone.
- Older sessions fall out as new ones arrive, so a bad day stops counting after three more sessions, and so does a lucky one.

Sessions, rather than a count of answers, are the unit because they match how people practise: one tired evening is one data point, not a third of the evidence, and "pass your last three sessions" is easy to understand and to see on the level card.

### The rule

A level is passed when, over the window:

| Check | Standard | Why |
| --- | --- | --- |
| **Overall accuracy** | At least 90% | The main measure |
| **Every session** | Each at least 80% | Consistency: one excellent session can't carry two weak ones |
| **Every degree** | Each of the level's degrees at least 80%, over at least 5 answers | A strong degree can't hide a weak one. A degree with fewer than 5 answers in the window is judged on its last 5 answers, reaching into earlier sessions; with fewer than 5 answers in all, it isn't met yet. Five is the smallest count where one miss still passes 80% (4 of 5) |
| **Days** | Sessions on at least 2 different days | Passing should reflect what was remembered, not one long sitting |

The rule presets in the level editor set these together:

| Preset | Sessions | Overall | Each session | Each degree | Days |
| --- | --- | --- | --- | --- | --- |
| Relaxed | Last 2 | 85% | 75% | 70% | 1 |
| Standard | Last 3 | 90% | 80% | 80% | 2 |
| Strict | Last 4 | 95% | 90% | 90% | 3 |

The same window drives the other feedback, so it all tells one story:

- **Slipping:** on a passed level, a degree below 70% over the window is flagged on the Progress screen and weighted up, though the level stays passed.
- **Weighting:** "weak" in the weighted generator means below 80% over the window.
- **Test-out checks** are a single session, so they use only the overall and per-degree thresholds.

All of this is a pure function of the session history and the rule, in both cores, with fixtures covering the edge cases: short sessions, too few answers for a degree, sessions on one day, and a weak session leaving the window.

## UI

The UI has to serve three kinds of use without making the everyday one slower:

1. **Daily practice on the path:** open the app, see where you are, press Start. This should take one tap, as it does now.
2. **Choosing what to practise:** a built-in set, a custom set, or an earlier level for review.
3. **Designing:** making note sets, and copying and editing paths. This is occasional, so it can live a step further in.

The layouts below are for a phone; iPad, Mac and wide browser windows use the same screens with the existing readable-width cap.

### The Practice start card

The start card gains a two-way switch at the top: **Path** or **Free practice**. The app remembers the last choice; new learners start on Path.

On **Path**, the card shows the current level instead of the Notes picker:

```
┌────────────────────────────────────┐
│  [ Path | Free practice ]          │
│                                    │
│  Major keys · Level 6 of 16        │
│  Fa                                │
│  Do  Re  Mi  Fa•  Sol  La          │  ← chips; • marks the new note
│                                    │
│  To unlock Level 7                 │
│  Last 3 sessions   92%  85%  —     │  ← one per session; — not yet
│  Overall      88% (90% needed)     │
│  Weakest      fa 75% (80% needed)  │
│  Days         1 of 2               │
│                                    │
│  Key        [ Random        ▾ ]    │
│  Questions  [ 20            ▾ ]    │
│                                    │
│  [            Start            ]   │
│  All levels ›                      │
└────────────────────────────────────┘
```

- The rows are the unlock rule, so the learner always knows what passing takes. Each session's score is shown, so a learner can see a weak session about to drop out of the window.
- **All levels ›** opens the Path screen.
- Key and question count stay, as now.

On **Free practice**, the card is as it is today, but **Notes** lists every note set, grouped: built-in sets, then the learner's own, then **New Note Set…**. When a custom set is chosen, an **Edit** button appears beside the picker.

### The question header

During a question, the header shows the key and, on the right, either the note set picker (free practice, as now) or the level's title (path, not changeable mid-session). **End** stays.

### The end-of-session summary

On the path, the summary adds the unlock rows with how this session moved them ("Overall 84% → 88%; fa 70% → 75%"). When a level unlocks:

```
┌────────────────────────────────────┐
│  Session complete                  │
│  18 of 20 correct (90%)            │
│                                    │
│  Level 7 unlocked: Ti              │
│  Ti is the leading tone. It sits a │
│  half step below do and pulls up   │
│  to it.                            │
│  [ Hear Ti ]                       │
│                                    │
│  [ Start Level 7 ]  [ Stay on 6 ]  │
└────────────────────────────────────┘
```

- **Hear Ti** plays the cadence, the new note and its resolution, lighting the keys, as the key arpeggio does.
- The first session of a new level opens with the same demonstration.
- **Stay on 6** lets a learner consolidate before moving on; the current level only moves when they choose.

### The Path screen

Reached from **All levels ›**. It lists the path's levels in their stages, with the current one expanded:

```
┌────────────────────────────────────┐
│ ‹ Practice        Major keys   ⋯   │
│                                    │
│ THE TONIC TRIAD          Passed    │
│  ✓ 1  Do, Sol                      │
│  ✓ 2  Do, Mi, Sol                  │
│  ✓ 3  Upper do                     │
│ THE PENTATONIC DEGREES             │
│  ✓ 4  Re                           │
│  ✓ 5  La                           │
│ THE TENDENCY TONES                 │
│  ● 6  Fa              87% · 1 day  │
│  🔒 7  Ti                          │
│  🔒 8  All seven                   │
│ CHROMATIC DEGREES     Test out ›   │
│  🔒 9  Te                          │
│  …                                 │
└────────────────────────────────────┘
```

- Tapping a passed or current level makes it the current level, for review. Locked levels show their notes but can't be chosen.
- **Test out ›** on a locked stage runs the 20-question check from the progressive exercises proposal. It arrives in step 9; until then the link isn't shown.
- The **⋯** menu holds: switch path, **Duplicate Path**, and, on a learner's own path, **Edit Path**, **Rename** and **Delete**.

On a phone this is a pushed screen inside the Practice tab, not a new tab. Progression is something you look at on the way to practising, and a fourth tab would split practice across two places. On iPad and Mac, where there is room, it can sit beside the start card.

### The note set editor

Opened by **New Note Set…** or **Edit**, as a sheet. Its main control is the keyboard itself, so choosing notes works the way answering does:

```
┌────────────────────────────────────┐
│ Cancel      New Note Set      Save │
│                                    │
│ Name  [ Mi, Fa, Ti             ]   │
│                                    │
│    ra  me      fi  le  te          │  ← black keys
│  do  re  MI  FA  sol la  TI  do'   │  ← white keys; capitals are
│  (and the second octave, scrolled) │    chosen, labelled by degree
│                                    │
│ Start from  [Triad] [Pentatonic]   │
│             [Major scale] [All 12] │
│             [Clear]                │
│                                    │
│ 3 notes · 3 degrees                │
│ [ Hear It ]                        │
│                                    │
│ Delete Note Set                    │  ← existing custom sets only
└────────────────────────────────────┘
```

- Tapping a key adds or removes that note. Keys are labelled by degree, not by note name, because a set belongs to no key.
- **Start from** fills the keyboard with a common set to adjust.
- **Hear It** plays a cadence in a random key, then the chosen notes in ascending order.
- **Save** stays disabled, with "Choose at least two different degrees", until the set is valid.
- The name defaults to the notes chosen and follows them until the learner types one.

### The path and level editors

**Edit Path** turns the Path screen into an editable list: each level gets a drag handle (and Move Up and Move Down actions for keyboard and VoiceOver users), and swiping or **Delete** removes it. **Add Level** appends one; stages become editable headings. A switch at the top sets **Lock levels until passed**.

Tapping a level while editing opens the level editor:

```
┌────────────────────────────────────┐
│ Cancel      Level 6          Done  │
│                                    │
│ Title    [ Fa                   ]  │
│ Notes    Do, Re, Mi, Fa, Sol, La › │  ← the note set editor
│ New      Fa                      › │
│                                    │
│ PLAYBACK                           │
│ Key context    [ Cadence        ▾ ]│
│ Cadence        [ Every question ▾ ]│
│ Note length    [ My setting     ▾ ]│
│                                    │
│ TO UNLOCK THE NEXT LEVEL           │
│ Rule        [ Standard ▾ ]         │  ← Relaxed, Standard, Strict, Custom
│   Last 3 sessions · 90% overall ·  │
│   each session and degree 80% ·    │
│   2 days                           │
└────────────────────────────────────┘
```

- The rule presets cover most needs (see [Deciding when to move on](#deciding-when-to-move-on)). **Custom** reveals the numbers.
- **New** defaults to the notes this level adds over the previous one.

### Settings while on the path

A level can set the context, the cadence frequency, the note length and the range. While practising on the path, those rows in Settings show the level's value, disabled, with "Set by Level 14". Free practice keeps using the learner's own values. Nothing is overwritten, so switching back restores them.

### Native apps

The same screens map onto SwiftUI directly: the switch is a segmented `Picker`, the Path screen is a `NavigationStack` destination, the editors are sheets, and the editable path is a `List` with `onMove` and `onDelete`. The native app first needs the web app's practice sessions and options (practice key, question count, ending early), which are already on the status list.

### Accessibility

- Unlock rows carry their numbers as text, and locked, current and passed levels are told apart by words and symbols, not colour alone.
- Every drag has a Move Up and Move Down alternative.
- The note set editor's keys are toggle buttons that VoiceOver reads as "Fa, selected".

## Implementation plan

Each step is its own pull request and leaves the app working. Steps 1 to 3 deliver custom note sets; 4 and 5 lay the ground for levels; 6 to 10 deliver the path.

| Step | What | Where |
| --- | --- | --- |
| 1 | **Note sets in the core.** `NoteSet` with the built-ins; the generator and dimming take a note set; the two-octave keyboard follows the key; settings store a note set id, and old saved preset names load unchanged. Exercise identity. No visible change apart from one new built-in set, Do, Mi, Fa, Sol, Ti (added 19 Dec 2026; first titled "Do, Mi, Sol + Fa, Ti", renamed to pitch order like the other sets). | Both cores, both apps, fixtures |
| 2 | **Custom note sets on the web.** Storage, the grouped Notes picker, the note set editor, Edit and Delete. The keyboard switches to two octaves while the chosen set has octave-1 notes other than upper do; no built-in set does, so this moved here from step 1 on 19 Dec 2026. | Web |
| 3 | **Custom note sets natively.** The same picker and editor sheet. The native app has no start card yet, so New Note Set… and Edit sit by the Notes picker in the practice header (19 Dec 2026). The rules both apps share moved into the cores with a fixture. | Both cores, native |
| 4 | **Session history.** From the [session history proposal](session-history.md), keyed by exercise identity (which replaces that proposal's "same practice set and context"). Recording and the end-of-session comparison on the web. | Both cores, web |
| 5 | **Weighted generator.** New, weak and confused degrees come up more often, as in the progressive exercises proposal. In free practice only behind a setting, off by default. | Both cores |
| 6 | **Levels and paths in the core.** `Level`, `Path`, unlock rules and their evaluation from history, path progress, and the built-in Major keys path up to level 14. Fixtures for unlock decisions. Done for the MVP (19 Dec 2026): the path is `LevelPath`, has 13 levels (level 8, the same exercise as level 7, is left out) and doesn't lock; only the Standard rule. | Both cores |
| 7 | **The path on the web.** The Path and Free practice switch, the level card with its unlock rows, the question header, the unlock summary and demonstration, the Path screen, settings set by a level. Done for the MVP (20 Dec 2026): the switch, the level card, the header, the summary's result (the levels passed and the next suggestion, or the unlock rows) and an All levels list in place of the Path screen, without stages, locks, the demonstration or settings set by a level. | Web |
| 8 | **Editing paths on the web.** Duplicate, the editable path, the level editor, rule presets, Lock levels until passed. | Web |
| 9 | **Completing the path.** Test-out checks; the prompt options for stage 5 (cadence only on a key change, a two-octave target range) in both cores; and levels 15 and 16 of the built-in path, which need them. | Both cores, web |
| 10 | **The path natively.** After the native app has sessions and the history. | Native |

Each step includes its tests, and the steps that change a UI get screenshots from the existing workflows. The decision log and status file are updated as each lands.

This order replaces the plan in the progressive exercises proposal, which assumed levels would be built directly.

**The progression MVP** (19 Dec 2026) is steps 6 and 7 cut down: levels, the built-in path, the Standard unlock rule and path progress in both cores, then the path on the web. Left for later: the weighted generator (step 5), path and level editing, rule presets other than Standard, test-out checks, levels 15 and 16, the unlock demonstration, "Set by Level N" in Settings, and the native app. Nothing is locked: learners can pick any level, and the path suggests the first level, in path order, not yet passed. The built-in path has 13 levels, the progressive exercises proposal's levels 1 to 14 without level 8; upper do stays in play from level 3 to level 11, and level 12 is the Chromatic set. On the web (20 Dec 2026), as nothing is locked, the card's rows are headed "To pass Level N" rather than "To unlock Level N+1"; passing the level on the card moves the selection to the next suggested level, so the summary offers **Start Level N** and **Done** instead of **Stay on N**; and the Path screen is a plain list of the levels with Passed, Suggested or Not yet passed, without stages. Passing a level also passes every earlier level not yet passed whose notes it includes (20 Dec 2026), so practising a later level works as testing out of the earlier ones until the stage test-out checks of step 9 exist.

## Open questions

- **Sharing.** A path or note set could be exported as a small JSON file or link, so a teacher can hand a sequence to students. It fits the export and import in the session history proposal and needs no server; it is left out of the plan until the path exists.
- **More than two octaves.** Note sets allow octaves 0 and 1, matching the keyboard. Three-octave sets would need a wider keyboard.
- **Minor keys.** When minor keys arrive, a note set will need a mode (major or minor) or a separate minor path; the exercise identity already has room for it.
