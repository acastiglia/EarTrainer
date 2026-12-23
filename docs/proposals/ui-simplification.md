# Ear Trainer: a simpler, less wordy UI

21 Dec 2026

## Summary

The web app explains itself with permanent text: captions, counts and status words on every row. Most of it is read once and then becomes noise, and on a phone it pushes the keyboard and the Start button down. Replace it with visuals that can be read at a glance, details behind a tap, and explanations shown in place the first time something matters. All explanation copy lives in one module, so the wording stays consistent.

The work is three pull requests: the practice screen, then the Path's start card and course list, then Progress and Settings. Steps 1 and 2 are built. This is web only; the SwiftUI app, which is to be frozen ([platforms proposal](platforms.md)), isn't changed.

## Where things stand

As checked on a 390 px phone on 21 Dec 2026, before step 1.

- **Practice screen.** Three replay buttons ("Replay Note", "Replay Key", "Replay Arpeggio") take two rows. A text line, "Question 1 of 20 · 0/0 correct · Streak 0", sits under them. Every key is labelled, including dimmed keys outside the exercise (ra, me, fi…). Feedback ("Not quite · The note was do") is short and clear.
- **Path start card.** The mastery line ("0 of 30 answers · — overall (85%) · weakest do — (80%) · 0 of 2 days") is the densest text in the app. "★ required", "0 of 1 point" and five difficulty dots all describe passing. "Cadence" is jargon. The "•" after new notes isn't explained. The card sits low, with empty space above, and the curriculum name crowds the top line.
- **Course list.** Each curriculum in the picker is a five-line card. A caption recommends doing the courses in order, every unpassed row says "Not yet passed", and "Suggested" is stacked with "Selected".
- **Progress.** Twelve degree rows, most of them "–" for a new learner. The mix-ups list is clear.
- **Settings.** "Key context", "Play the I arpeggio on each new key" and "Note length 0.60" (no unit) assume knowledge. The Advanced footer is a paragraph.
- **What already works.** The first-time introduction with **Got it** (one line per exercise type, dismissed for good) is the pattern to reuse.

## Principles

1. **Visuals over numbers.** A ring, a bar or a row of dots instead of "3 of 30 answers".
2. **Details on tap.** One glanceable signal per item; the numbers and rules behind it on tap.
3. **Explain in place, once.** The first time something matters, a short explanation where it is, with **Got it**, or an ⓘ that opens one, instead of a permanent caption.
4. **One voice.** Explanation copy lives in `web/src/ui/explanations.ts`. New help text goes there, not inline in markup.
5. **Accessible names keep the detail.** A short visible label gets a full accessible name ("Key", "Replay the key"); a bar gets a progressbar role and a spoken value.

## Proposed changes

### Practice screen (step 1, built)

- **Replay buttons:** one row of compact buttons, **Note** (or **Melody**), **Key** and **Chord**, each with a replay icon. Their accessible names are "Replay the note", "Replay the melody", "Replay the key" and "Replay the chord". Since one exercise type (21 Dec 2026), the first reads **Replay** at every length, keeping those accessible names.
- **Progress:** a thin bar instead of the text line. It fills green for right answers and red for missed ones. It is a progressbar whose spoken value is "Question 3 of 20, 2 correct". With no question limit there is no end to show, so a short "Question 3" stays instead.
- **Streak:** shown only from three right in a row, as a small "3 in a row" badge beside the bar.
- **Keyboard labels:** while Dim notes outside the exercise is on, only keys in the exercise are labelled; a dimmed key shows its label once it is lit or answered, and its accessible name keeps it. With dimming off, every key is labelled.
- **Notes picker:** shown in the question header only in Free practice. It already was: on the Path the header shows the course's title.
- **Short screens:** on screens as short as an iPhone SE with Safari's bars (375×548), the keyboard is shorter and the spacing tighter, so a question, its answer slots and the keyboard fit without scrolling.
- **Kept:** the feedback line, the answer slots for melodies, End.

### Path start card and course list (step 2, built 23 Dec 2026)

- **Mastery:** a ring per exercise, filling as the checks are met: green with a ✓ once mastered, orange with an ! when it needs review. Tap the exercise's row for the checks as plain sentences ("Answer 30 questions: 12 so far").
- **Passing:** one "To pass" bar instead of "★ required", "0 of 1 point" and the difficulty dots. An ⓘ beside it names what passing takes. Difficulty shows only as a **Harder** badge, with the Stretch tag's meaning: harder than the easiest exercise of the course not yet mastered, so badges go as the learner progresses.
- **Jargon:** an ⓘ after the course's objective explains cadence, drone, tonic triad and pentatonic when it uses them; a drone exercise explains the drone in its row's popover.
- **New notes:** a **New** tag instead of the unexplained "•".
- **Layout:** the card sits a little above the middle (first built at the very top, which left all the empty space below; revised 23 Dec 2026); the curriculum name moves off the top line, to beside All courses › below the exercises.
- **Course list:** a compact curriculum switch, with the full description only for the selected curriculum. Drop the "in order is recommended" caption, "Not yet passed" on every row, and "Suggested" stacked with "Selected" (one mark is enough). New notes aren't marked here, since each course's title names them.
- **A small "explain this" popover**, reusable from Settings and Progress: an ⓘ button that opens a short explanation from `explanations.ts`, closed by tapping elsewhere or Escape.

### Progress and Settings (step 3)

- **Progress:** hide degrees that haven't been practised; say so once if none have. Keep the mix-ups list.
- **Settings:** plain names or an ⓘ for "Key context", "Play the I arpeggio on each new key" and "Note length" (with a unit, seconds). The Advanced footer moves behind an ⓘ.

## Implementation plan

Each step is a pull request.

| Step | What | Status |
| --- | --- | --- |
| 1 | Practice screen: replay row, progress bar and streak, labels only on the exercise's keys, short-screen fit; `explanations.ts` with the introductions moved into it | Built |
| 2 | Start card and course list: mastery rings, To pass bar, Harder badge, New tag, compact curriculum switch, the explain-this popover | Built |
| 3 | Progress and Settings: unpractised degrees hidden, plain setting names and ⓘ explanations | Next |

## Decisions

- **Step 1's choices** (21 Dec 2026): the replay buttons read Note (Melody), Key and Chord; the progress bar colours missed answers red (kept after review, 21 Dec 2026, over a neutral grey); a streak shows from 3; dimmed keys are unlabelled; on short screens the keyboard gives up some height. See `memory/decisions.md`.
- **One ring per exercise** (23 Dec 2026), rather than one for the course: the exercises are what the learner works on, their checks open from the same row, and the To pass bar already shows the course as a whole.

## Open questions

1. **First-time introductions on short screens.** On a 375×548 screen, the melody introduction plus the answer slots still don't fit, so the panel scrolls until **Got it** is tapped. Shorten the introduction, or show it as an overlay? Since one exercise type (21 Dec 2026) there is one, shorter introduction; it fits on a 390×844 phone, and on 375×548 the panel scrolls 52 px instead of 71.
