# Ear Trainer user manual

How to use the web app at <https://acastiglia.github.io/EarTrainer/>. It describes the app as of 20 December 2026; the app is still changing, and the iPhone, iPad and Mac app has fewer features (see [Native app](#native-app)).

## Getting started

Open the app in any current browser. There is nothing to install and no account. It has three tabs: **Practice**, **Progress** and **Settings**.

On the **Practice** tab, choose **Path** or **Free practice**, then tap **Start**. Sound starts when you tap Start; if you hear nothing on a phone, see [Troubleshooting](#troubleshooting).

## Path and Free practice

**Path** takes you through 13 levels, starting with do and sol and adding a note or two at a time. The card shows the level's notes (new ones are marked) and a checklist of what it takes to pass. A level passes when your recent answers to it are accurate enough, on more than one day; the checklist shows how close you are. When you pass a level, the next one is suggested, and earlier levels that use only its notes are marked passed too. Nothing is locked: tap **All levels ›** to pick any level.

**Free practice** lets you choose the notes yourself from **Notes**: seven built-in sets, from Do, Mi, Sol to Chromatic, and your own sets under My Note Sets. Free practice of exactly a level's notes, with the same key context, counts toward that level.

In Free practice, **Exercise** chooses what you are asked: **Name the note** (one note at a time) or **Melody**, a short melody to write down note by note. For a melody, **Length** sets the number of notes (2 to 6) and **Start on do** makes every melody begin on do.

On both, choose a **Key** (Random, or one fixed key) and the number of **Questions** (10 to 50, or Unlimited).

### Making your own note set

![The New Note Set sheet](images/note-set-editor.jpg)

In **Notes**, choose **New Note Set…**. Tap keys to turn notes on or off, or start from **Triad**, **Pentatonic**, **Major scale** or **All 12**. **Hear It** plays the set. Name it, or leave the name blank, and tap **Save**. A set needs at least two different notes. To change or delete a set, select it and tap **Edit**.

## During a session

![A question just answered: the answer marked red, the right note lit](images/answered.jpg)

Each question sets the key (a cadence, or a drone), then asks you to identify what you hear. The instructions above the keyboard say what to do. The key changes every five questions; the first question in a new key also plays the key's I arpeggio.

- **Answer** by pressing a key on the on-screen piano. The keyboard starts on do. Any octave counts. Keys not in the exercise are dimmed.
- **After answering**, the result is shown and the right note plays its way to do. You can then play any key to compare. Tap **Next**, or turn on auto-advance in Settings.
- **Melodies** have a row of slots above the keyboard. Each key you press fills the next slot; the delete button (or Backspace) clears the last one. When the last slot fills, the melody is marked: it counts as right only if every note is.
- **Replay Note** (or **Replay Melody**), **Replay Key** and **Replay Arpeggio** play those parts again. Replays don't count against you.
- **End** stops the session early. It is still saved.

On a computer keyboard, the A–K row plays the white keys from C, and W, E, T, Y and U the black keys. These are fixed pitches, so they line up with the screen only in C major. **Space** replays the note or melody, **Backspace** deletes the last note of a melody, **Return** goes to the next question and **Escape** ends the session.

## Progress

At the end of a session a summary shows your score and best streak, how it compares with your recent sessions of the same notes, notes that got better or worse, and, on the Path, any level you passed.

The **Progress** tab shows your accuracy for each note and the pairs of notes you confuse most. **Reset Progress** at the bottom clears your results, history and passed levels, but not your settings or note sets.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| Labels | Solfège | Solfège, numbers, note names, or several at once |
| Keyboard range | One octave | One or two octaves from do. Sets that need two octaves get them anyway |
| Dim notes outside the exercise | On | Greys out keys you aren't asked about |
| Key context | Cadence | Cadence or drone, in Free practice. Path levels choose their own |
| Sound | Piano | A recorded piano, or a simple synthesizer |
| Note length | 0.60 s | Shorter is faster and harder |
| Play the I arpeggio on each new key | On | |
| Go to the next question automatically | Off | Moves on a second after the sound ends |
| Repeated notes | Sometimes | How often the note just asked can come up again |

**About › Source code** opens the project on GitHub, where you can report bugs or suggest ideas.

## Troubleshooting

- **No sound:** turn the volume up and check that the phone isn't on silent, then tap **Replay Note**. If sound stops after switching apps, reload the page. Try Settings › Sound › Synthesizer to rule out the piano recording.
- **Your data** is kept in this browser only: settings, progress, history and your note sets. Clearing the site's data, or using a private window, removes it, and it doesn't move between devices or browsers.

## Native app

The iPhone, iPad and Mac app has the practice screen with Replay Note and Replay Key, your own note sets, the Progress screen, and the Labels, Key context, Sound and Note length settings. It doesn't have the Path, session summaries, the start card options or the other settings yet.
