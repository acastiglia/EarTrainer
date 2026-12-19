# Ear Trainer: session history proposal

19 Dec 2026

## Summary

Keep a history of practice sessions, so each session can be compared with earlier ones on the same exercise and progress shows over time. Today the app keeps only lifetime totals per degree and discards each session's score when it ends, so it can't say whether you're improving.

The history records every answer with its session's settings. From it the app can:

- show, at the end of a session, how it compares with your recent sessions of the same exercise;
- show which degrees have improved or slipped recently;
- chart accuracy over time on the Progress screen;
- feed phase 2's levels and adaptive weighting, which need recent results per degree.

The lifetime totals stay as they are.

## How progress is tracked today

| | What it keeps | How long |
| --- | --- | --- |
| Lifetime statistics (`Statistics`) | Per degree: attempts, correct answers, and the degrees it was mistaken for | Until progress is reset; saved on the device (`earTrainer.statistics` on the web, UserDefaults natively) |
| Session score (`SessionScore`) | Correct of answered, current and best streak | While the session runs; the web app shows it in the end-of-session summary, then discards it |

Gaps:

- **No timeline.** Lifetime totals have no dates, so early mistakes weigh as much as today's, and improvement barely moves them.
- **Exercises are mixed.** Totals combine every practice set and context, though a degree is much harder to hear among all twelve chromatic degrees than among do, re, mi and fa.
- **Sessions vanish.** Nothing answers "was this session better than usual?".
- **The native app has no sessions.** It practises continuously, so comparison by session needs sessions there first.

## What a session records

A session record is written when a session finishes, either after its last question or when it is ended early with at least one answer. Choosing other notes mid-session ends the record so far, as ended early, and starts a new one (added 19 Dec 2026).

| Field | Contents |
| --- | --- |
| `id` | A random identifier |
| `startedAt`, `endedAt` | ISO 8601 times |
| `exercise` | The exercise identity (see below) |
| `settings` | Note set (its id, title and notes, so a later edit or deletion doesn't lose them), context (cadence or drone), cadence frequency, keyboard range, practice key (a key or random), question count (or unlimited), key arpeggio on or off, and the path level if practised on one |
| `answers` | One entry per answered question, in order |
| `endedEarly` | Whether the session was ended before its last question |

Each answer records:

| Field | Contents |
| --- | --- |
| `key` | The key of the question |
| `degree`, `octave` | The degree asked and its octave |
| `answered` | The degree answered |
| `replays` | How many times the note, the context or the arpeggio was replayed before answering |
| `seconds` | Time from the end of the prompt to the answer, rounded to 0.1 s |

Whether an answer was correct follows from `degree` and `answered`, so it isn't stored. Replays and response time cost little to record now and are hard to recover later; the app doesn't show them at first.

A 20-question session takes about 1 KB as JSON. The history keeps the most recent 500 sessions, about 0.5 MB, well inside the browser's storage limit; older sessions are dropped, and their answers remain in the lifetime totals.

## Comparing sessions

Sessions are compared only with sessions of the same **exercise**, as defined in the [custom note sets and levels proposal](note-sets-and-levels.md#exercises): the note set's notes, the context, the cadence frequency and the target range, combined into one identity string. Because the identity comes from the notes rather than a name, a custom note set renamed or recreated keeps its history, and the same notes practised on a path level and in free practice count together. Note length, the key arpeggio and the practice key don't split exercises, so there is enough history to compare against.

A session counts toward comparisons once it has at least 5 answers. Shorter sessions are kept but not compared. Unlocking a level asks for more evidence, sessions of at least 10 answers, as that proposal's "Deciding when to move on" sets out; the two thresholds differ on purpose.

### End of a session

The summary adds, under the score:

- **Against recent sessions:** this session's accuracy against the mean of up to 5 previous sessions of the same exercise, for example "85%, up from 72% over your last 5 Do, Re, Mi, Fa sessions with a cadence". With no earlier session of that exercise, it says this is the first.
- **Personal best:** when this session's accuracy beats every earlier session of the exercise with at least as many answers.
- **Degrees that moved:** see below, when any did.

### Degrees that moved

A 20-question session asks each degree only 2 or 3 times, too few to compare one session with another. Degree changes therefore compare windows of answers: the most recent 20 answers for a degree in that exercise against the 20 before them. A degree is reported only when both windows are full and accuracy changed by at least 20 percentage points, for example "ti: 55% → 80%". The summary lists at most three, improvements first.

### Progress screen

The Progress screen gains an exercise picker, defaulting to the last exercise practised, and shows for it:

- **Trend:** a chart of each session's accuracy in order, with a rolling mean over 5 sessions;
- **Recent sessions:** date, score, and whether it was ended early;
- **Accuracy by degree and common confusions** for that exercise, from its history.

An "All exercises" choice shows the current lifetime totals, so nothing on the screen is lost.

## Architecture

- **Core, in both Swift and TypeScript:** exercise identity comes from the note set work (step 1 of the [implementation plan](note-sets-and-levels.md#implementation-plan)). `SessionRecord` and `AnswerRecord` types with JSON coding; `SessionHistory`, holding records newest last, with `add` (which trims to the limit), `sessions(for: exercise)`, and the comparisons above (`comparison(for: session)`, `movedDegrees(for: exercise)`, `trend(for: exercise)`). These are pure functions of the history and are checked across cores with a new fixture, like the existing ones.
- **Web:** `PracticeSession` collects answers, replays and times while a session runs and hands a `SessionRecord` to the model when it finishes; the model saves the history under `earTrainer.sessions`. The end-of-session summary and the Progress screen read from it.
- **Native:** the native app first needs sessions, as part of bringing it level with the web app's practice options (practice key, question count, ending early). It then records and shows history the same way, saved in UserDefaults or a JSON file in Application Support.
- **Reset Progress** clears the history as well as the lifetime totals.

## Export and import

Safari can clear a site's storage after a few weeks without a visit unless the app is installed to the home screen. Settings gains **Export Progress**, which saves the history, lifetime totals and settings as one JSON file, and **Import Progress**, which replaces them from such a file after confirmation. This also moves progress between browsers or devices without accounts or a server.

## Plan

This work is step 4 of the [note sets and levels implementation plan](note-sets-and-levels.md#implementation-plan), after note sets (steps 1 to 3). Within it:

1. **Core:** session and answer records, `SessionHistory` and the comparisons, in both cores with shared fixtures.
2. **Web recording and summary:** record sessions, show the comparison, personal best and moved degrees at the end of a session.
3. **Web Progress screen:** exercise picker, trend chart, recent sessions, per-exercise accuracy and confusions.
4. **Export and import** on the web.
5. **Native:** sessions and practice options first, then history, summary and Progress.

Steps 2 to 4 can ship one at a time; each is useful on its own.

## Open questions

- **Response time.** Recorded from the start but not shown. Showing it, for example as a median per session, may suit later speed rounds better than the main summary.
- **Limits and thresholds.** 500 sessions, 5 answers to count, windows of 20 answers and a 20-point change are starting values, to tune with real use.
- **Lifetime totals.** They could later be derived from the history, but sessions trimmed past the limit would then be lost from them, so they stay stored separately.
