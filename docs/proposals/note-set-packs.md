# Ear Trainer: note set packs

20 Dec 2026

## Summary

Add **packs**: named, described collections of note sets that ship with the app and that a learner adds from the Notes picker's dialogue. The built-in list stays short; a pack's sets appear in the picker only after the learner adds the pack, under a group of their own. The owner's example is a bluegrass pack of a major arpeggio plus blue notes. The aim is to make room for non-standard note sets without growing the dropdown for everyone.

Packs are a layer over [note sets](note-sets-and-levels.md), not a new kind of exercise. A pack set is an ordinary note set with a stable id, so the generator, the history and the paths work on it unchanged, and a session on a pack set counts as the same exercise as a custom set with the same notes.

The proposal has five parts: what a pack is, the starter catalogue, the UI, the data model, and the implementation plan.

## Where the code is today

- The Notes picker (`practiceScreen.ts` on the web, `PracticeView.swift` natively) lists **Built-in** sets (seven, from Do, Mi, Sol to Chromatic), then **My Note Sets**, then **New Note Set…**. Adding even a handful of everyday sets to the built-ins would make this list long for learners who never want them.
- `resolveNoteSet(id, customSets)` looks an id up in the built-ins, then the custom sets, then falls back to Do, Mi, Sol. Custom ids start with `custom-`. Both cores have this, with `fixtures/custom-note-sets.json` as the shared check.
- A set is a list of (degree 0 to 11, octave 0 or 1) above the tonic of a **major** key, with at least two distinct degrees. Contexts are a major-key cadence (I, IV, V7, I) or a drone. There are no minor keys or modal cadences.
- An exercise's identity comes from the notes and the settings, not from a name, so the same notes in a built-in, custom or pack set are one exercise.

## What a pack is

A **pack** is a named, described list of note sets, with:

| Field | Contents |
| --- | --- |
| `id` | A stable slug, for example `bluegrass`. Never reused or changed once shipped |
| `title` | Shown in the picker group and the browser, for example "Bluegrass" |
| `summary` | One or two plain sentences on what the pack is for and why those notes |
| `noteSets` | The sets, each with a `slug`, a `title`, a one-line `detail` (what it is for) and `notes` |

Packs are **built in**: they are written in the code of both cores, like the built-in sets and the Major keys path, and ship with each app release. The learner chooses which to add; none is added by default. Adding a pack stores only its id, so a later release can fix a note or add a set and every learner who added it gets the change. Nothing is downloaded.

How packs relate to the other kinds of set:

| | Built-in sets | Pack sets | Custom sets |
| --- | --- | --- | --- |
| Come from | The app, always listed | The app, listed once the pack is added | The learner |
| Id | `doMiSol` … | `pack.<packID>.<slug>`, for example `pack.bluegrass.arpeggioBlue` | `custom-<uuid>` |
| Editable | No | No; **Duplicate to My Note Sets** makes an editable copy | Yes |
| Stored | Nowhere | The added pack ids | The sets themselves |

- **Ids.** The `pack.` prefix cannot clash with a built-in id or the `custom-` prefix. A slug is never reused for different notes. If a set's notes must change, it gets a new slug and the old one is kept as an alias that resolves to the new set.
- **Exercise identity** is unchanged. A pack set's identity comes from its notes, context, cadence frequency and range. Sessions on "Bluegrass: Arpeggio + blue notes" count the same as sessions on a custom set with those notes, survive removing the pack, and are found again if the pack is re-added. A pack set whose notes equal a path level's (the major pentatonic set equals level 5, Do, Re, Mi, Sol, La, Do) counts toward that level, as free practice of those notes already does.
- **Levels and paths** inline their notes, so removing a pack never breaks one. Later, packs may carry levels or a short path (for example a "Blues" path), as a second list beside `noteSets`; the id scheme (`pack.<packID>.…`) leaves room for it.

## Catalogue

Everything is expressed as scale degrees of a major key and shown with movable-do names: do, ra (♭2), re, me (♭3), mi, fa, fi (♯4 or ♭5), sol, le (♭6), la, te (♭7), ti. Sets use octave 0 only, except where noted. The app plays every question after a major-key cadence (or over a drone on do), so a note is always heard against a **major** tonic. That is how blue notes sound in the music this pack serves: ♭3 against a major I chord is the point. It is the wrong frame for sets whose tonic chord is minor; those are marked Later below.

### 1. Bluegrass and old-time

The owner's example. Bluegrass and flatpicking lead playing is described by teachers as built mostly on the major pentatonic, with the full major scale and Mixolydian close behind ([ArtistWorks](https://artistworks.com/go/bluegrass-guitar-scales)). The ♭3 is added as a passing tone that resolves to the natural 3, which gives the major blues sound ([Wikipedia: Blues scale](https://en.wikipedia.org/wiki/Blues_scale)). The ♭7 comes with Mixolydian, which is common in old-time fiddle tunes ([Fiddlehed](https://fiddlehed.com/fiddling-with-the-mixolydian-mode/), [Peghead Nation](https://www.pegheadnation.com/string-school/courses/weekly-mandolin-workout/the-mixolydian-mode-week-one/)). Flatpicking players such as Tony Rice are noted for using ♭3 and ♭7 over the I chord ([Wikipedia: Flatpicking](https://en.wikipedia.org/wiki/Flatpicking)). A forum post claims almost all bluegrass solos flat the 3rd, 5th and 7th; that is opinion and conflicts with the passing-tone view, so ♭5 is **left out** of this pack and lives in the Blues pack.

| Set | Degrees | Why |
| --- | --- | --- |
| Arpeggio + blue third | do, me, mi, sol | The I chord with the slide from ♭3 to 3 that fiddle and guitar leads lean on |
| Arpeggio + blue notes | do, me, mi, sol, te | The owner's example: the major arpeggio plus ♭3 and ♭7 |
| Major pentatonic + ♭3 | do, re, me, mi, sol, la | The major blues scale: the pentatonic bluegrass leads use, plus its passing tone |
| Mixolydian | do, re, mi, fa, sol, la, te | The "old-time" scale: major with a flat seventh |

### 2. Blues

Blues melody mixes major and minor colour over a major-sounding tonic chord, so it fits the major-key cadence better than "minor" suggests. The usual blues scale is the minor pentatonic with a ♭5 added ([Wikipedia: Blues scale](https://en.wikipedia.org/wiki/Blues_scale), [Happy Bluesman](https://happybluesman.com/blues-scale-guitar/)); the major blues scale is the major pentatonic with a ♭3 ([Wikipedia: Hexatonic scale](https://en.wikipedia.org/wiki/Hexatonic_scale)).

| Set | Degrees | Why |
| --- | --- | --- |
| Blue notes | do, me, fi, te | Only the three notes the blues bends: ♭3, ♭5, ♭7 |
| Blues scale | do, me, fa, fi, sol, te | The minor pentatonic with ♭5, heard over a major tonic, as in a 12-bar blues played on I7 |
| Major blues scale | do, re, me, mi, sol, la | Shared with the bluegrass pack; the same notes, so one exercise. Listed in both, titled the same |
| Dominant seventh arpeggio | do, mi, sol, te | The I7 chord that most blues is built on |

The major blues scale appears in both packs on purpose, with the same slug (`majorBlues`) and a single id: a pack set may be listed by more than one pack, and the picker shows it once per added pack. (If that proves confusing, drop it from Bluegrass. See open questions.)

### 3. Pentatonic

Pentatonic scales have no half steps, so no note pulls hard to another. Kodály teaching introduces the pentatonic do, re, mi, sol, la before the half steps, as the [progressive exercises proposal](progressive-exercises.md) already uses.

| Set | Degrees | Why |
| --- | --- | --- |
| Major pentatonic | do, re, mi, sol, la, do (upper) | Level 5 of the path as a free-practice set |
| Minor pentatonic | do, me, fa, sol, te | The same shape from la; against a major tonic every note but do and sol is a colour tone |
| Pentatonic + fa | do, re, mi, fa, sol, la | Adds the first half step, to hear it as a tension against mi |
| Pentatonic + ti | do, re, mi, sol, la, ti | Adds the leading tone, the other half step |

Note that "La pentatonic" is the same pitches as the major pentatonic, so it is not a separate set: what differs is the tonic the ear hears, and the app fixes that with the cadence.

### 4. Modes on a major tonic

Modes are shown here **relative to the same tonic** (parallel modes: C Mixolydian, not D Dorian). That is the useful view for a functional ear: each mode is the major scale with one or two degrees altered, and the altered degree is what the ear learns. The cadence is major, so only modes whose tonic triad is major hold together:

| Set | Degrees | Altered degree | Fits major cadence? |
| --- | --- | --- | --- |
| Lydian | do, re, mi, fi, sol, la, ti | fi (♯4) | Yes: the tonic triad is major |
| Ionian (major) | already the built-in Diatonic | none | Yes |
| Mixolydian | do, re, mi, fa, sol, la, te | te (♭7) | Yes; also in the bluegrass pack, same notes and slug |
| **Later:** Dorian | do, re, me, fa, sol, la, te | me, te | Needs a minor cadence |
| **Later:** Aeolian | do, re, me, fa, sol, le, te | me, le, te | Needs a minor cadence |
| **Later:** Phrygian | do, ra, me, fa, sol, le, te | ra, me, le, te | Needs a minor cadence |
| **Later:** Locrian | do, ra, me, fa, fi, le, te | ra, me, fi (♭5), le, te | Needs a diminished sound the cadence can't give |

Dorian and Aeolian can already be *selected* with a major cadence (the notes are valid), but they would teach the wrong thing: the cadence sets up a major tonic, so the ear hears "major with lowered notes" rather than a minor mode. They are marked Later until the app has minor keys, when each gets a minor cadence ([note sets proposal, open questions](note-sets-and-levels.md#open-questions)). A smaller step available now is a **Borrowed notes** set, do, me, sol, le, te (♭3, ♭6, ♭7 borrowed from the parallel minor), which is how these notes are met in major-key songs. It is in the catalogue below as "Borrowed from the minor", under Chord colours.

Lydian is not backed by a search source here; it is standard music theory (a raised fourth over a major tonic).

### 5. Jazz chord tones

Jazz teaching builds improvisation on **guide tones**: the 3rd and 7th of each chord, which carry its quality and move by half step to the next chord ([Jazzify](https://en.jazzify.jp/blog/jazz-piano-ear-training/), [Nathaniel School](https://sightsinging.nathanielschool.com/jazz)). In a ii–V–I in C the guide tones are F and C (Dm7), B and F (G7), E and B (Cmaj7). The app cannot play those chords, only a tonic cadence, so these are the degrees of the key that the guide tones fall on, not a chord-aware exercise.

| Set | Degrees | Why |
| --- | --- | --- |
| Major seventh arpeggio | do, mi, sol, ti | Imaj7 |
| Dominant seventh arpeggio | do, mi, sol, te | I7; shared with Blues, same slug |
| Guide tones of the I chord | mi, ti | The 3rd and 7th of Imaj7 |
| Guide tones of ii–V–I | do, mi, fa, ti | The union of the guide tones above: ii (fa, do), V (ti, fa), I (mi, ti) |
| V7 guide tones | fa, ti | The tritone that pulls to mi and do |

### 6. Chord colours

Triad qualities on do, for hearing what a changed chord tone does. Major is built in (Do, Mi, Sol).

| Set | Degrees | Why |
| --- | --- | --- |
| Minor triad | do, me, sol | The third lowered |
| Diminished triad | do, me, fi | Both third and fifth lowered |
| Augmented triad | do, mi, le | The fifth raised: ♯5, which the app names le, the same key as ♭6 |
| Suspended | do, re, fa, sol | The third replaced by re (sus2) or fa (sus4) |
| Borrowed from the minor | do, me, sol, le, te | ♭3, ♭6, ♭7 as heard in major-key songs |

As with the modes, a minor triad is shown as the **notes** the learner hears over a major tonic. It is not "do-minor" with its own cadence.

### Summary of the catalogue

| Pack | Sets | Needs |
| --- | --- | --- |
| Bluegrass and old-time | 4 | Nothing new |
| Blues | 4 (1 shared) | Nothing new |
| Pentatonic | 4 | Nothing new |
| Modes on a major tonic | 2 (Lydian, Mixolydian) now; 4 later | Minor cadence for the later four |
| Jazz chord tones | 5 (1 shared) | Nothing new |
| Chord colours | 5 | Nothing new |

That is 6 packs and about 21 distinct sets, against 7 built-ins. Set titles in a pack are names, not note lists ("Arpeggio + blue notes"), and the notes are shown beside them in the browser and on the start card.

## Cadences (added 20 Dec 2026)

Every question today starts with the same I–IV–V–I cadence (or a drone). A note is heard against whatever key the cadence sets up, so for several packs the cadence matters as much as the notes: Mixolydian heard after a cadence with ♭VII sounds like a mode, and after I–IV–V–I it sounds like major with a wrong note. Packs can therefore come with **cadences** as well as note sets.

### Cadence types

A cadence type is a short chord sequence on the tonic, written as Roman numerals in the key. The voicings follow today's cadence: four voices, the bass on the root, the upper voices moving by the smallest steps, and the last chord the tonic in the same voicing as the first, so the ear settles on do.

| Cadence | Chords | Sets it serves | Tonic heard |
| --- | --- | --- | --- |
| **Standard** (today's) | I–IV–V–I | Everything; the default | Major |
| Dominant seventh | I–IV–V7–I | Bluegrass, the Major keys path if testing prefers it | Major |
| Blues | I7–IV7–I7–V7–I7 | Blues sets, Dominant seventh arpeggio | Major with ♭7 |
| Mixolydian | I–♭VII–IV–I | Mixolydian, Arpeggio + blue notes | Major with ♭7 |
| Lydian | I–II–I | Lydian | Major with ♯4 |
| Jazz ii–V–I | ii7–V7–Imaj7 | Jazz chord tones, guide tones | Major |
| **Later:** Dorian | i–IV–i | Dorian | Minor |
| **Later:** Aeolian | i–♭VI–♭VII–i | Aeolian, Minor pentatonic | Minor |
| **Later:** Phrygian | i–♭II–i | Phrygian | Minor |
| **Later:** Harmonic minor | i–iv–V–i | Minor keys (phase 2) | Minor |

The first six keep a major tonic, so the labels, resolutions and answers work as today. The four marked Later set up a **minor** tonic. With do-based labels (Dorian as do, re, me, fa, sol, la, te), they would let the modal sets the catalogue marks Later ship before full minor keys, because the cadence, not a key signature, is what makes the ear hear the mode. Whether to do that, or wait for minor keys with their label choice (do-based or la-based), is an open question below.

### How a set gets its cadence

- A pack set may name a **cadence type**; most don't, and use Standard. Built-in and custom sets use Standard unless the learner picks another.
- **Settings › Context** keeps Cadence or Drone, and gains **Cadence chords**: *Follow the note set* (the default) or one fixed type. *Follow* uses the set's cadence, or Standard for a set without one.
- The note set editor gains an optional **Cadence** picker, so a learner's own set can name one too.
- Path levels already have a `context`; a level can name a cadence type in the same way, which is how a later Blues or Bluegrass path would use them.
- **Replay cadence** and the key arpeggio play the chosen cadence. The arpeggio stays the tonic triad (major, or minor for the Later types).

### Exercise identity

The cadence changes what the ear hears, so it is part of the **exercise identity**: the context part becomes the cadence type, for example `cadence.blues`. The Standard cadence keeps today's `cadence`, so every existing session, statistic and level stays the same exercise. Sessions after a different cadence are compared only with each other, as drone sessions already are.

### In the cores and plan

`CadenceType` (id, title, chords as offsets from the tonic per voice, and the tonic quality) in both cores, with the events checked across cores in a new fixture (every type in every key), as `events.json` checks today's cadence. Resolutions are unchanged for the major-tonic types. This adds two steps to the plan: cadence types in the cores (after step 1), and the setting, the editor picker and pack sets naming their cadence on the web (after step 3); the native app follows in step 4.

## UI

The UI has two jobs: let a learner find and add a pack, and keep the Notes picker as short as it is now for those who never do.

### The Notes picker

```
Notes  [ Do, Mi, Sol                     ▾ ]
        ┌─────────────────────────────────┐
        │ Built-in                        │
        │   Do, Mi, Sol                   │
        │   …                             │
        │ Bluegrass                       │  ← one group per added pack
        │   Arpeggio + blue third         │
        │   Arpeggio + blue notes         │
        │   Major pentatonic + ♭3         │
        │   Mixolydian                    │
        │ My Note Sets                    │
        │   Mi, Fa, Ti                    │
        │ ─────────────────────────────── │
        │ New Note Set…                   │
        │ More Note Sets…                 │  ← opens the pack browser
        └─────────────────────────────────┘
```

- **More Note Sets…** sits beside **New Note Set…** at the bottom, so it is one entry however many packs exist. A learner who has added none sees the same list as today plus that line.
- An added pack gets its own group, ordered after Built-in and before My Note Sets, in the order they were added. A pack set is chosen like any other.
- Group headings are the pack titles, so the dropdown says where each set came from.
- On the web the question header's picker lists added sets but cannot open the browser, as with the editor today.

### The pack browser

A sheet opened by **More Note Sets…**. Packs are a plain list; each shows its summary, its sets and one button:

```
┌────────────────────────────────────┐
│ Done           More Note Sets      │
│                                    │
│ Bluegrass and old-time             │
│ Blue notes and the pentatonic that │
│ lead playing is built on.          │
│  Arpeggio + blue notes             │
│  Do, Me, Mi, Sol, Te    [ Hear It ]│
│  Mixolydian ·  3 more   ▸          │
│                          [ Add ]   │
│ ────────────────────────────────── │
│ Blues                              │
│ …                       [ Added ✓ ]│
│                          Remove    │
└────────────────────────────────────┘
```

- Each pack shows its first set and a **▸** that expands the rest, each with its notes and its **Hear It**, which plays a cadence in a random key then the notes in order, as the editor's does.
- **Add** stores the pack. A line below the list says "Bluegrass added. Find it under Notes." and moves focus to it. The learner's current choice is not changed.
- **Added ✓** replaces **Add**, with **Remove** beside it. Removing asks "Remove Bluegrass? Its note sets leave the Notes picker. Your practice history is kept." If the learner is currently practising one of its sets, the sheet says so.
- On a phone this is a full-height sheet; on a wide screen it is a centred dialog, like the note set editor.

### Removing a pack, and a set that vanishes

When a pack is removed, the selected set falls back to **Do, Mi, Sol**, as it does when a custom set is deleted. On the start card this happens immediately; during a session the question on screen is unaffected and the change applies at the next. The history stays: sessions are recorded by exercise identity, so they reappear if the pack is added again, and they are still compared with sessions of any custom set with the same notes.

### Duplicate to My Note Sets

A pack set is read-only, so the Edit button does not show for it. Beside the picker there is a **Duplicate** action (in the picker's group on the start card) that opens the note set editor with the set's notes and a name "Mixolydian (copy)"; saving creates an ordinary custom set. This is how a learner adapts a pack set.

### Accessibility

- The sheet is a dialog with a heading, focus moves into it when it opens and back to **More Note Sets…** when it closes, and Escape closes it.
- Each pack is a labelled group: its title is a heading and each button's name includes the pack ("Add Bluegrass and old-time"). Added state is text ("Added") with a symbol, not colour.
- Adding and removing are announced through a live region ("Bluegrass added. 4 note sets in the Notes picker").
- Hear It uses the editor's existing audio path and announces "Playing" and "Stopped". Notes are always shown as text beside it, so no information is audio-only.
- The picker is a native `select` on the web and a `Picker` natively, so group headings and selection are already read by assistive technology.
- Native: **More Note Sets…** is a `Picker` option like New Note Set…, opening a sheet with a `NavigationStack` and `List`, so Dynamic Type and VoiceOver work as elsewhere.

## Data model and architecture

Everything that is a rule lives in both cores, with a shared fixture, as with custom sets. Storage and the UI stay in each app.

### In the cores

| Piece | Contents |
| --- | --- |
| `NotePack` | `id`, `title`, `summary`, `noteSets: [PackNoteSet]` |
| `PackNoteSet` | A `NoteSet` (its `id` is `pack.<packID>.<slug>`, built with `makeNoteSet`), plus `detail` |
| `builtInNotePacks` | The catalogue, in browser order. Note sets are built with the same validation as built-ins, so an invalid pack is a code bug that the tests catch |
| `NoteSet.packIDPrefix` / `isPackID` | The `pack.` prefix and its test, beside `customIDPrefix` |
| `resolveNoteSet(id, customSets, addedPackIDs)` | Built-ins, then the sets of added packs, then custom sets, then Do, Mi, Sol. An unknown or removed id gives Do, Mi, Sol |
| `addedNoteSets(addedPackIDs)` | The added packs in the order added, each with its sets, for the picker's groups |
| `decodeAddedPackIDs` / `encodeAddedPackIDs` | A JSON array of strings; skips entries that are not strings, repeat or are not in the catalogue; anything else gives none |
| `setAliases` | Old slug to new id, for a renamed set |

Resolution order puts pack sets before custom sets; the prefixes already keep the three id spaces apart, so order cannot matter for valid ids.

Unknown pack ids are **dropped** when decoded, not kept: a pack removed from a later release of the app disappears, and a learner who restores an old backup in a newer app sees only the packs that exist.

### Fixture

`fixtures/note-packs.json`, written by the Swift `FixtureTests` and read by the web tests, holds:

- The catalogue: for each pack its id, title, summary and, for each set, its id, title, detail, degrees and notes. This catches drift between the two catalogues, which are written by hand in each language.
- Decoding cases for added pack ids: empty, not JSON, not an array, a repeated id, an unknown id, a non-string entry.
- Resolution cases: a pack set with the pack added, with it removed (Do, Mi, Sol), a custom id and a built-in id.

### Storage

| Platform | Key | Value |
| --- | --- | --- |
| Web | `localStorage` `earTrainer.notePacks` | JSON array of added pack ids, for example `["bluegrass","blues"]` |
| Native | `UserDefaults` `notePacks` | The same JSON, as data |

Missing or unreadable means no packs. Only ids are saved, so the catalogue can improve without migration, and the web and native formats match, which helps any later transfer between devices.

### Models and views

- `AppModel` (both) gains `addedPackIDs`, `addPack(id)` and `removePack(id)`; `removePack` resets the selected set to Do, Mi, Sol if it was in that pack. `noteSet` resolves with the added packs.
- The picker builds its groups from `addedNoteSets`. The browser is a new sheet; the editor gains a "copy of" entry point for Duplicate.

### Sharing and import (later)

The open question on sharing in the note sets proposal covers sending a note set or path as JSON. Packs fit it with one addition: an **imported pack** is stored whole, not by id, because there is no catalogue to look it up in.

```json
{
  "format": "eartrainer.pack",
  "version": 1,
  "id": "userpack-…",
  "title": "Fiddle tunes",
  "summary": "…",
  "noteSets": [ { "slug": "…", "title": "…", "detail": "…", "notes": [ { "degree": 0, "octave": 0 } ] } ]
}
```

- Decoding uses the same validation as `decodeCustomNoteSets`, skips invalid sets and rejects a pack with none valid.
- Imported packs get ids with a `userpack-` prefix, so they cannot clash with a built-in `pack.` id, and their sets `userpack-<id>.<slug>`. They appear in the browser under **Imported** with Remove, and in the picker as their own group, exactly like built-in packs.
- A learner's own custom sets can be exported in the same shape (a pack of one's own), which gives teachers a way to hand students a sequence without a server.
- Export and import ship as a separate step, after the built-in packs, and share a file format with path export if that is built.

## Later uses

Two future features are likely to get more out of packs than free practice does. Neither is needed for the first implementation, and nothing in the plan below depends on them (noted 20 Dec 2026):

- **Customised learning paths.** When learners can build or copy paths ([note sets proposal](note-sets-and-levels.md#the-path-and-level-editors)), a pack's sets are ready-made material for levels: a short Blues or Bluegrass path could be assembled from a pack, or shipped with it (see "Paths in packs" under Open questions).
- **Melodic dictation.** Phase 2 of the [main proposal](ear-trainer.md) adds short melodies. Sets such as the major blues scale, Mixolydian or the jazz guide tones are vocabularies more than single-note drills, so they are likely to be more useful once a melody can be drawn from them, as the progressive exercises proposal suggests for melodies drawn from a path's degrees.

## Implementation plan

Each step is its own pull request and leaves the app working. Steps 1 to 3 deliver packs on the web, 4 to the native app, 5 and 6 are follow-ups. Cadence types (see [Cadences](#cadences-added-20-dec-2026)) add steps 1b and 3b.

| Step | What | Where |
| --- | --- | --- |
| 1 | **Packs in the cores.** `NotePack`, the six-pack catalogue, resolution with added packs, the id codec, `fixtures/note-packs.json`, tests including a check that every catalogue set is valid and that ids are unique and match their slugs | Both cores, fixtures |
| 1b | **Cadence types in the cores.** `CadenceType` with the six major-tonic types, events for each, `fixtures/cadences.json`, and the context part of the exercise identity (Standard unchanged) | Both cores, fixtures |
| 2 | **Added packs on the web.** `earTrainer.notePacks` storage, `AppModel` support, the picker's pack groups and a **More Note Sets…** entry that, until step 3, is hidden | Web |
| 3 | **The pack browser on the web.** The sheet with summaries, expandable sets, Hear It, Add and Remove, the live region and the removal fallback, plus screenshots | Web |
| 3b | **Cadences on the web.** Settings › Cadence chords (Follow the note set or a fixed type), the editor's Cadence picker, pack sets naming their cadence, Replay cadence | Web |
| 4 | **Packs natively.** `UserDefaults` storage, picker groups, the browser sheet with Hear It, Add and Remove, and the cadence types | Native |
| 5 | **Duplicate to My Note Sets** from the picker, on both platforms | Web, native |
| 6 | **Export and import** of packs as JSON (see above), with the `userpack-` ids and the Imported list. Left out until the owner wants sharing | Both cores, both apps |

Each step includes its tests; steps that change a UI get screenshots from the existing workflows. The decision log and status file are updated as each lands. The catalogue is the largest piece of review, so it is worth a music-teacher read before step 1 merges.

## Open questions

- **Pack content.** Is the catalogue right for the owner's students? In particular whether ♭5 belongs in Bluegrass (left out here), whether the major blues set should be listed in both Bluegrass and Blues or in one, and whether the two-note guide-tone sets are too thin to be worth listing.
- **Upper do.** Pack sets are octave 0 except the major pentatonic, which includes upper do so it is exactly level 5. Should arpeggio and blues sets include upper do for a more melodic feel? It changes their identity from the same notes without upper do.
- **Set titles.** Built-in sets are titled by their notes ("Do, Mi, Sol"); pack sets are titled by name, with the notes beside them in the browser. In the picker's closed state only the title shows. Should the start card show the notes under the picker?
- **Modes need a minor cadence.** Dorian, Aeolian, Phrygian and Locrian wait for minor keys; whether the packs' later versions arrive with that work or earlier is open. When minor keys arrive a pack set will need a mode ([note sets proposal](note-sets-and-levels.md#open-questions)), so packs will get a `mode` field with a major default and fixtures for both.
- **Cadences.** Is the list of cadence types right, and should the Dominant seventh cadence replace Standard for everyone? Should the minor-tonic cadences (Dorian, Aeolian, Phrygian) ship early with do-based labels, so the modal sets can leave Later, or wait for minor keys and their label choice? And should a set's own cadence be the default (*Follow the note set*), or should learners opt in?
- **Paths in packs.** Whether a pack should be able to carry levels (a short Blues path, for example) and when, likely together with customised learning paths (see [Later uses](#later-uses)). This proposal leaves room but does not plan it.
- **Default packs.** Whether any pack, such as Pentatonic, should be on by default for new learners. The proposal says none, to keep the picker as it is.
- **Pack updates.** Ids are stable and a pack's sets can grow between releases. Whether learners should be told when a pack they added gains sets.
- **Three octaves and range.** Pack sets with octave-1 notes other than upper do switch the keyboard to two octaves, as custom sets do; none in the starter catalogue does.
