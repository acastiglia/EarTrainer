# Ear Trainer user manual

How to use the web app at <https://acastiglia.github.io/EarTrainer/>. It describes the app as of 24 December 2026; the app is still changing, and the iPhone, iPad and Mac app has fewer features (see [Native app](#native-app)).

## Getting started

Open the app in any current browser. There is nothing to install and no account. It has three tabs: **Practice**, **Progress** and **Settings**.

On the **Practice** tab, choose **Path** or **Free practice**, then tap **Start**. Sound starts when you tap Start; if you hear nothing on a phone, see [Troubleshooting](#troubleshooting).

## Path and Free practice

**Path** takes you through a course of 13 lessons, starting with do and sol and adding a note or two at a time. The lesson card shows the lesson's objective, its notes (new ones are tagged **New**) and its exercises, each with a ring that fills as you master it. An exercise is mastered when your recent answers to it are accurate enough, on more than one day; tap the exercise to see what is left. A ✓ in the ring means mastered, and an ! means it needs review. **Harder** marks exercises above the one you are working on. The **To pass** bar shows how close you are to passing the lesson; tap the ⓘ beside it to see what passing takes. An ⓘ elsewhere explains the words next to it. When you pass a lesson, the next one is suggested, and earlier lessons that use only its notes are marked passed too. Nothing is locked: tap **All lessons ›** to pick any lesson.

In a lesson, the app mixes its exercises question by question, mostly the one you are learning. Harder ones come up now and then, marked **Stretch**: missing one is expected, and it counts toward that exercise only. Once you master the single notes, they keep coming up among the melodies until you master the rest. The key changes every five questions; a drone, once it starts, keeps going until the key changes.

Lesson 1 asks single notes. Lessons 2 to 5 add short melodies, some with notes filled in, and lessons 2 and 5 also ask single notes over a drone. Lessons 6 to 13 ask single notes only for now. For single notes only, use Free practice with one note per question.

**Free practice** lets you choose the notes yourself from **Notes**: seven built-in sets, from Do, Mi, Sol to Chromatic, and your own sets under My Note Sets. Free practice of exactly a lesson's notes, with the same key context and exercise, counts toward that exercise.

In Free practice, **Notes per question** sets how many notes each question plays: 1 to name a single note, or 2 to 6 for a short melody. Melodies start on any note of the set. From 2 notes, **Missing notes** chooses how many you play: **All**, or fewer, with the rest named for you. **Key context** sets the key with a cadence, a drone, or **Random**: a cadence or a drone drawn for each block of five questions, changing with the key.

On both, choose a **Key** (Random, or one fixed key) and the number of **Questions** (10 to 50, or Unlimited).

### Making your own note set

![The New Note Set sheet](images/note-set-editor.jpg)

In **Notes**, choose **New Note Set…**. Tap keys to turn notes on or off, or start from **Triad**, **Pentatonic**, **Major scale** or **All 12**. **Hear It** plays the set. Name it, or leave the name blank, and tap **Save**. A set needs at least two different notes. To change or delete a set, select it and tap **Edit**.

## During a session

![A question just answered: the answer marked red, the right note lit](images/answered.jpg)

Each question sets the key (a cadence, or a drone), then plays a note or a short melody: play back what you heard. On the Path, the line under the key says how many notes ("Play the 3 notes"), and the lesson card names each exercise the same way: **1 note**, **1 note · drone**, **3 notes**, **Fill in 1 of 3**. The first time, a one-line explanation appears; tap **Got it** to dismiss it. The key changes every five questions; the first question in a new key also plays the key's I arpeggio. A drone keeps sounding under the question, your answer and the feedback, and on into the next question in the same key; it stops while you're on another tab, and **Key** starts it again.

- **Answer** by pressing a key on the on-screen piano. The keyboard starts on do. Any octave counts. Keys not in the exercise are dimmed and unlabelled.
- **After answering**, the key you pressed sounds, the result is shown, and the notes walk on to do. After a right answer the walk starts from the next step, so sol is followed by la, ti, do, and an answer ending on do needs nothing more. After a wrong one, the right note or melody plays first. Some lesson exercises leave the walk out; they're named "· no resolution" and count as harder. You can then play any key to compare. Tap **Next**, or turn on auto-advance in Settings.
- **Melodies** have a row of slots above the keyboard. Each key you press fills the next slot, and there's no undo, so play each note as you hear it. Every key sounds its own note, right or wrong. The slots name notes by syllable, whatever your Labels setting. When the last slot fills, the melody is marked, and each right note earns its share: 2 of 3 right counts as two thirds of a question. A right melody isn't played again; a wrong one is, before the walk to do.
- **Filling in missing notes** shows the whole melody's slots, the given notes named. You hear the melody once, then play all of it, the given notes too, at your own pace; the slot to play next pulses. At a given note, only that note moves on. Tap a given note to hear it. The marks come when the melody ends; only the missing notes count.

  ![A four-note melody with two gaps: the first two notes played, sol next, then a gap](images/fill-in.jpg)

- **Replay**, **Key** and **Chord**, the replay buttons, play the note or melody, the key and the chord again; Chord is the key's I arpeggio. Replays don't count against you.
- **The bar** under them fills as you answer: green for what you got right, red for what you missed. After three fully right in a row, a streak appears beside it.
- **End** stops the session early. It is still saved.

On a computer keyboard, the A–K row plays the white keys from C, and W, E, T, Y and U the black keys. These are fixed pitches, so they line up with the screen only in C major. **Space** replays the note or melody, **Return** goes to the next question and **Escape** ends the session.

## Progress

At the end of a session a summary shows your score and best streak, how it compares with your recent sessions of the same notes, notes that got better or worse, and, on the Path, any exercise you mastered and lesson you passed ("Lesson 2 · Mi passed").

The **Progress** tab shows your accuracy for each note and the pairs of notes you confuse most. **Reset Progress** at the bottom clears your results, history and passed lessons, but not your settings or note sets.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| Labels | Solfège | Solfège, numbers, note names, or several at once |
| Keyboard range | One octave | One or two octaves from do. Sets that need two octaves get them anyway |
| Dim notes outside the exercise | On | Greys out keys you aren't asked about and hides their labels |
| Sound | Piano | A recorded piano, or a simple synthesizer |
| Note length | 0.60 s | Shorter is faster and harder |
| Restart audio | | Brings the sound back if it stops, without ending your session |
| Play the I arpeggio on each new key | On | |
| Go to the next question automatically | Off | Moves on a second after the sound ends |
| Repeated notes | Sometimes | How often the note just asked can come up again |
| Weight weak notes | Off | Asks the notes you miss more often in Free practice; the Path always does |

**About › Source code** opens the project on GitHub, where you can report bugs or suggest ideas.

## Troubleshooting

- **No sound:** turn the volume up and check that the phone isn't on silent, then tap **Replay** to hear it again. If sound stops after switching apps, tap anywhere; if it is still silent, go to Settings › Playback and tap **Restart audio**, which keeps your session. Try Settings › Sound › Synthesizer to rule out the piano recording.
- **Your data** is kept in this browser only: settings, progress, history and your note sets. Clearing the site's data, or using a private window, removes it, and it doesn't move between devices or browsers.

## Native app

The iPhone, iPad and Mac app has the practice screen with Replay Note and Replay Key, your own note sets, the Progress screen, and the Labels, Key context, Sound and Note length settings. It doesn't have the Path, session summaries, the start card options or the other settings yet.
