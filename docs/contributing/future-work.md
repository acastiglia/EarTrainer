# Possible future work

Ideas for where the app could go, grouped by theme. Nothing here is a commitment, and there are no dates. For what is actually next, see [status](../memory/status.md) and the [Roadmap](../../README.md#roadmap).

"Designed" means a proposal covers it in enough detail to start. "Idea" means it needs a design first.

## The learning path

| Work | State |
| --- | --- |
| **Scale degrees lessons from Fa onward**, now single notes only. The biggest gap in the path | Sketched in the [course proposal](../proposals/courses.md#the-built-in-course); its Resolve exercises are on hold, so it needs revisiting |
| **Tuning with real learners:** mastery thresholds, stretch and note weights, whether upper do should stay in play so long | Questions listed in the [course proposal](../proposals/courses.md#to-evaluate-in-testing) |
| **Resolve** (play the note, then its steps to do) and **Complete the arpeggio** | On hold until it's clear whether they are types or kinds of melody |
| **Keeping time through gaps:** the beat goes on, and the learner must play on it | Idea |
| **Less help:** a cadence only when the key changes, and notes over two octaves | Outlined in [progressive exercises](../proposals/progressive-exercises.md) |
| **Other teaching methods as courses**, such as a Kodály-style melody-first order | [Examples](../proposals/courses.md#examples-of-other-methods-later-not-in-the-plan), not planned |
| **Custom courses** that teachers make, export and share | Idea, with its open questions in the [course proposal](../proposals/courses.md#custom-courses-later-not-in-the-plan) |

## More kinds of music

New subjects become [new courses](../proposals/courses.md#more-built-in-courses-later-not-in-the-plan) beside Scale degrees.

- **Minor keys**, then modes. This touches keys, cadences, labels and note sets, and several other ideas wait on it.
- **Jazz melodies**, as a course of their own.
- **Harmony:** naming chord functions, then progressions, by Roman numeral. Likely the first real test of a second exercise type.
- **Rhythm** dictation, and **intervals** without a key, for post-tonal music.
- **[Note set packs](../proposals/note-set-packs.md)** for blues, bluegrass, jazz and others. Designed.

The [main proposal](../proposals/ear-trainer.md#phasing) sets out these phases.

## More ways to answer

These move the app closest to its goal of feeling like playing music.

- **Sing or play it back**, using pitch detection in the browser. Test microphone input on real iPhones first, because it can change how Safari plays sound.
- **MIDI keyboards.** Web MIDI works in Chrome and Edge but not Safari.

Answers are already graded as pitches, so a detected or MIDI note can be treated as another key press. The [platforms proposal](../proposals/platforms.md#answering-by-audio-and-midi) covers what each needs.

## Interface and progress

- **A simpler, less wordy UI.** Under way, screen by screen; see the [proposal](../proposals/ui-simplification.md) for the steps left.
- **A Progress screen** showing trends and progress by lesson. Session history is already recorded. See [session history](../proposals/session-history.md).
- **Export and import** of a learner's data, which today lives in one browser with no backup.
- **Staff notation** that shows each question as it plays. Designed for the native app in the [main proposal](../proposals/ear-trainer.md); the web would need its own way to draw it.

## Sound

- **[More instruments](../proposals/instrument-sounds.md)**, such as guitar, organ and voice, from openly licensed samples. Designed.
- **A softer piano layer** for quiet notes such as the cadence. See [velocity layers](../proposals/ear-trainer.md#future-update-velocity-layers).
- **Rendering at 22.05 kHz**, to halve render time, if comparison shows no audible loss.
- **Drone loudness.** `status.md` notes that a rendered prompt with a drone can come out quieter than one without. The web app now plays its drone separately, so check first whether this still applies there.

## Platforms and code

- **An installable, offline web app** (PWA). Designed, and depends on nothing else.
- **Carrying out the native freeze:** make the web core the only core, hand `fixtures/` to the web tests, and drop the Swift jobs from CI. This removes the cost of keeping two cores in step.
- **App store and desktop builds** from the web code, only if a listing is wanted.
- **End-to-end tests** with Playwright. Today it only takes screenshots.

The first three are steps in the [platforms proposal](../proposals/platforms.md#implementation-plan).

## Picking something up

Small, self-contained places to start are the open items in [status](../memory/status.md). For anything larger, open an issue or a proposal first and check it against the [philosophy](architecture.md#philosophy): does it make better musicians, and does it feel like playing?

When work here ships or is dropped, remove it from this page.
