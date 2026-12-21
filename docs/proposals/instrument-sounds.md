# Ear Trainer: more instrument sounds

20 Dec 2026

## Summary

Add a few recorded instruments next to the piano (acoustic guitar, organ, voice, electric guitar and perhaps banjo), chosen under Settings › Sound. Learners differ in what they hear best: a sustained organ or voice makes pitch easier to judge than a decaying piano, and a guitar is the instrument many players actually practise on.

The finding that shapes the plan is licensing. Sources that are CC0 (public domain) exist for nylon guitar, clean electric guitar, pipe organ, drawbar organ, recorder and harp, so those need no credit and nothing to worry about on the App Store. There is **no CC0 sung voice**: the one usable source is CC BY 4.0, which is fine but needs credit. There is **no clean source for steel-string guitar or a five-string banjo**: both are GPL, which should not be bundled in an app (see [Licensing](#licensing-concerns)). A CC0 six-string "guitar banjo" is the closest banjo. The app is meant to stay free, with no ads, so non-commercial (CC BY-NC) sources are usable too, with the conditions under [Licensing](#licensing-concerns).

Recommended first release: **Guitar (nylon), Organ (pipe), Organ (drawbar), Voice ("ah")**, adding **Electric guitar** and **Banjo** if the owner wants them. About 1.2 MB more on top of the piano's 0.8 MB, loaded on demand on the web.

Nothing here has been listened to. Each recommendation needs an audition of the rendered files (step 1 of the plan) before it ships.

## What the app needs from a sample set

From the code today:

- **Format.** One mono AAC file per pitch, 48 kHz, 80 kbit/s (about 10 KB per second), named by pitch (`A2.m4a`, `Ds3.m4a`). `pianoSampleFiles` lists them; `RecordedNote` trims leading silence and normalises to peak 1 on load; `PianoRenderer` plays the nearest file, resampled linearly, holds for the event, then fades out over a fixed 0.25 s `release`, and stops early if the file ends. One velocity layer.
- **Range.** Struck notes are the tonic (C4–B4, `60 + key`) up through the keyboard, at most two octaves, so about C4–B6; the cadence and arpeggio sit near the tonic; the drone is the tonic one octave and a fifth down (about C2–B3, played by the synthesizer). Cadence chords may go below C4. The piano's A2–C7 covers all of it. Pitch class is graded, not octave, so a sampler can fold a pitch an octave if its instrument doesn't reach (open question 2).
- **Lengths.** The default note is 0.6 s, the arpeggio's last note is held for twice that, and the drone holds for 6 s (`droneHold`). A struck sample therefore needs about 3 s; a drone needs a sustaining sound. (Since 21 Dec 2026 the web drone is oscillators that sound for as long as the question needs; see *A continuous drone* in the decisions.)
- **Loudness.** The synth sets a fixed gain and a ceiling, and a recorded note at level 1 should be as loud as a synthesized one. Peak normalisation is why the piano matches; it does not match a sustained organ or voice (see below).
- **Bundling.** The files live once, in `web/public/samples/piano/`; `project.yml` bundles that folder as a resource. The `instrument` setting is `"piano" | "synth"`, `isInstrument` rejects any other value when settings load, and the audio player plays the synthesizer until the samples are decoded.

## Licensing concerns

The repository is public on GitHub and the web app is served from GitHub Pages, so samples are redistributed verbatim; an App Store build bundles them too. The app is meant to stay free to use, with no paid release and no ads (owner, 20 Dec 2026). So the licence must allow redistribution of derived audio inside a free app, and must not make the app, or the repository, share-alike.

| Licence | What it asks of us | Verdict |
| --- | --- | --- |
| [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Nothing. We would still credit the source as a courtesy. | Preferred |
| [CC BY 3.0 / 4.0](https://creativecommons.org/licenses/by/4.0/) | Credit, a link to the licence, and a note that we changed the audio. No share-alike. Same as the piano today. | Fine; credits must be reachable in the app as well as in the README |
| CC BY-SA | Adaptations must be shared under the same licence. Unclear for a bundle of audio inside an app. | Avoid |
| [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) | Credit, as CC BY, and no use "primarily intended for or directed towards commercial advantage or monetary compensation". A free app with no ads, no in-app purchases and no paid tier meets that. | Usable, with the conditions below |
| CC BY-NC-SA | As BY-NC, plus share-alike, with the same uncertainty as BY-SA. | Avoid |
| GPL 3, with or without FreePats' exception | The [exception](https://freepats.zenvoid.org/licenses.html) covers "a composition which uses these sounds", not software that bundles them, and FreePats marks GPL deprecated. GPL 3 is widely read as incompatible with App Store terms, which has nothing to do with price, so a free app doesn't change this. | Avoid |
| Custom "free to use" | Depends on the wording. | Only with a written answer from the owner of the samples |

**Conditions for non-commercial samples.** The code is MIT, which lets anyone reuse it commercially; BY-NC samples would not pass that on. So:

- Keep each BY-NC instrument in its own folder with a `LICENSE` file naming its licence, and say in the README that the MIT licence covers the code and not the samples.
- Credit it like CC BY, in the README and in the app's credits.
- Record in `decisions.md` that using BY-NC samples commits the project to staying free, with no ads, purchases or paid tier. Changing that later means replacing those instruments first.
- Prefer a CC0 or CC BY source when it sounds as good, so the commitment stays small.

Two smaller points. The FreePats organs were rendered from free-software synthesizers (Aeolus, setBfree); FreePats publishes the output as CC0 and I'd take it at its word, but the chain is one level less direct than a recording. And FreePats states each bank's licence on its page and in the archive (`cc0.txt` in the nylon guitar's); I confirmed that for the guitar from the download, and the rest from the pages.

## Candidate sources

Licences below were read from the source pages on 20 Dec 2026 unless marked "not verified". Sizes are the vendor's download, not what the app would ship.

### Guitar

| Source | Licence | Coverage and format | Download | Notes |
| --- | --- | --- | --- | --- |
| [FreePats Nylon-String Acoustic Guitar](https://freepats.zenvoid.org/Guitar/acoustic-guitar.html) (Spanish classical guitar, 2008 recording) | CC0 1.0, confirmed in the archive's `cc0.txt` | One layer, a sample for every semitone G1–C6 (checked in the download), mono 44.1 kHz FLAC, 1.5–2.5 s each, no loops | 4.5 MiB (SFZ FLAC) | The author says the recording conditions were "far from ideal" and filtered it. Top note is C6, so keyboard pitches above that need folding or repitching |
| [FreePats Steel-String Acoustic Guitar](https://freepats.zenvoid.org/Guitar/steel-acoustic-guitar.html) (FlameStudios "FS Seagull") | GPL 3 or later with the FreePats exception; Gary Campion of FlameStudios gave permission | Not stated | 2.7 MiB small, 12 MiB full | The licence is the problem, not the sound |
| [FreePats Clean Electric Guitar](https://freepats.zenvoid.org/ElectricGuitar/clean-electric-guitar.html) (FSBS banks) | CC0 1.0 | Layers and range not stated; not inspected | 3.0 MiB "small" SFZ FLAC (bridge pickups); full bank 118 MiB | The small bank is enough |
| [University of Iowa MIS guitar](https://theremin.music.uiowa.edu/MISguitar.html) (Raimundo 118) | No licence text on the guitar page; the [main page](https://theremin.music.uiowa.edu/MIS.html) says the recordings "may be downloaded and used for any projects, without restrictions" | Per string, pp/mf/ff, anechoic, 44.1 kHz or 96 kHz | Not listed | Informal terms; a good fallback only if the FreePats guitar sounds poor |
| [Philharmonia samples](https://philharmonia.co.uk/audio-sound-samples/) (guitar, mandolin, banjo among them) | Custom: "free to use these samples as you wish, including releasing them as part of a commercial work", but not "sold or made available 'as is'" | Not checked | Not checked | Serving trimmed files from a public repo is a grey area; ask them first. A GitHub mirror says CC BY-SA 3.0; not verified, and I would not rely on it |
| Banjo: [sfzinstruments "ganjo"](https://github.com/sfzinstruments/ganjo) (SX six-string guitar banjo, by itsclipping) | CC0-1.0 per the repository page; LICENSE text not read | Range and layers not stated | 23 MB (catalogue) | Tuned like a guitar, so it is a banjo timbre, not a bluegrass five-string. Not inspected |
| Banjo: [Kay 5-String Banjo](https://sfzinstruments.github.io/folk/kay_5_string_banjo) | GPL-3.0-or-later | WAV, ARIA-oriented | 425 MB | Right instrument, wrong licence |

### Organ

| Source | Licence | Coverage and format | Download | Notes |
| --- | --- | --- | --- | --- |
| [FreePats Pipe Organ](https://freepats.zenvoid.org/Organ/pipe-organ.html) ("Church Organ Emulation", rendered from the Aeolus synthesizer) | CC0 1.0 | 11 stereo 44.1 kHz WAV files, every tritone C2–C7 (C and F♯), 9 s each, with loop points for each | 13 MiB | Checked in the download. Loops are already marked in the SFZ |
| [FreePats Drawbar Organ](https://freepats.zenvoid.org/Organ/electric-organ.html) ("Hammond"-style, rendered from setBfree) | CC0 1.0 | 16 mono 44.1 kHz WAV files, every major third C2–G♯6 plus C7, 4–8 s, with loop points | 5.8 MiB | Checked in the download. Percussive and Rock variants (12 MiB each) are also CC0 |
| [VSCO 2 Community Edition organ](https://github.com/sgossner/VSCO-2-CE/tree/master/Keys/Organ) (sampled by Simon Dalzell of Ivy Audio) | CC0-1.0 for the repository; `Info.txt` says redistribution is granted by Versilian Studios and credit is "encouraged" | Loud and Quiet layers; range not read | Not checked | A real pipe organ rather than a synthesized one. Worth auditioning against the FreePats one |
| MuseScore General / FluidR3 organ presets | MIT, with parts CC0 or public domain, per the [Debian copyright file](https://people.debian.org/~tg/sf/MuseScore_General_Full/copyright) | General MIDI quality | 200 MB+ bank | Per-sample provenance is mixed; not worth it when CC0 banks exist |

### Voice

| Source | Licence | Coverage and format | Download | Notes |
| --- | --- | --- | --- | --- |
| [epic-choir](https://github.com/thepok/epic-choir) (SATB vowels built from the VocalSet singers) | CC BY 4.0; derived from [VocalSet](https://zenodo.org/records/1442513), also CC BY 4.0. Asks for credit to VocalSet (Wilkins et al., 2018, DOI 10.5281/zenodo.1442513) and to epic-choir | "Ah", "oh", "oo", "ee" and "eh" for each part. Ranges: soprano C4–G♯5, alto A3–F5, tenor B2–G♯4, bass A2–F4. One sample per whole tone, p/mf/f crossfaded, 44.1 kHz stereo, no loops (sustains were extended from the singers' own audio) | About 165 MB per part; 740 MB for all | Several singers summed, so a choir rather than a solo voice. The README gives two different pitch-shift figures (1 and 2 semitones) |
| [VocalSet](https://zenodo.org/records/1442513) itself | CC BY 4.0 | 20 singers, 5 vowels, long tones and scales; 10.1 hours | 8.1 GB | Source material only; epic-choir has done the cutting |
| Polyphone ["Various Vocals"](https://www.polyphone.io/en/soundfonts/vocals/187-various-vocals) | Listed as public domain; not verified | A SoundFont of unknown contents | 7.4 MB | Worth a look, but I couldn't confirm it holds a sung "ah" |
| sfzinstruments [vocals](https://sfzinstruments.github.io/vocals) | CC0 only for a death-metal vocal pack; the rest commercial | n/a | n/a | Nothing usable |
| A formant synthesizer in the core | Ours | Additive or formant-filtered "ah" and "oo", rendered like the synth | 0 bytes | Deterministic, drone-capable, no licence; sounds synthetic. A realistic alternative to a licensed choir |

### Others worth considering

| Instrument | Source | Licence | Notes |
| --- | --- | --- | --- |
| Recorder / flute | [FreePats Wooden Recorder](https://freepats.zenvoid.org/Wind/recorder.html) (performed for FreePats) | CC0 1.0 | 8.9 MiB FLAC. A pure, near-sinusoidal tone is easy to judge pitch against. Range not inspected. [Ixox Flute](https://sfzinstruments.github.io/woodwinds) is CC BY 4.0 (10.7 MB) |
| Harp | [FreePats Harp](https://freepats.zenvoid.org/OrchestralStrings/harp.html) (from the Versilian Community Sample Library) | CC0 1.0 | 2.5 MiB small. Decaying, so it needs no loop |
| Xylophone | [FreePats Xylophone](https://freepats.zenvoid.org/ChromaticPercussion/xylophone.html) (Versilian) | CC0 1.0 | 2.3 MiB; small but very short and high |
| Marimba / vibraphone | [Iowa MIS marimba](https://theremin.music.uiowa.edu/MIS.html), [MSLP Vibes](https://sfzinstruments.github.io/melodic-percussion) | Iowa: informal "without restrictions"; MSLP: CC BY 3.0 | Marimba would suit low voices; neither checked |
| Strings | [Karoryfer cello and basses](https://sfzinstruments.github.io/strings), VSCO 2 CE | CC0 | Sustained, so they need the same treatment as the organ. Not inspected |
| Electric piano | [jRhodes3](https://sfzinstruments.github.io/pianos/jrhodes3d) | CC BY-NC 4.0 (c: BY-NC-SA 4.0) | Usable now that the app stays free (the BY-NC version, not the -SA one). Not in the recommendation; add it only if an electric piano is wanted |
| Sonatina Symphonic Orchestra | [peastman/sso](https://github.com/peastman/sso) | CC Sampling Plus 1.0 | Obsolete licence with a promotion clause; the CC0 sources above make it unnecessary |

Not verified: the licences of the ganjo repository's LICENSE text, VSCO's organ ranges, the recorder's and electric guitar's pitch coverage, and whether the Polyphone vocal font holds a sung "ah". I did not listen to any of the files.

## Recommendation

| Setting name | Source | Licence | Why |
| --- | --- | --- | --- |
| Guitar | FreePats nylon guitar | CC0 | Covers G1–C6 at every semitone, the cleanest licence, a real recording. Steel-string is the better bluegrass sound but only exists under GPL here |
| Organ | FreePats pipe organ, with the drawbar organ as a second option | CC0 | Both already have loop points; the drawbar organ is lighter and brighter, the pipe organ warmer and the better one for judging pitch |
| Voice | epic-choir, "ah" only, all four parts joined | CC BY 4.0 | The only licensed-for-reuse sung vowel with a usable range. Credit VocalSet and epic-choir. If a choir isn't wanted, build the formant synthesizer instead |
| Electric guitar (optional) | FreePats clean electric guitar, small bank | CC0 | Same pipeline as the nylon guitar |
| Banjo (optional) | sfzinstruments ganjo | CC0 | Substitute for a five-string; audition before promising "banjo" in the UI |

### Cutting each one down to the app's format

All instruments go through one script (step 2 of the plan) that writes `web/public/samples/<id>/<Name>.m4a` for the instrument's own list of pitches, plus a small `manifest.json`.

- **Pitches.** The piano's every-minor-third spacing works for any source that is sampled at least that densely: cut guitars to A2, C3, D♯3 and so on up to the source's top note (nylon: A5, then C6 where the source has it), and choose the nearest source note for each, so no note is repitched. Organs and voice are sampled more sparsely (tritone, major third, whole tone); keep the source spacing and let the renderer shift by up to 3 semitones, which is the same shift the piano already tolerates.
- **Length and release.** Struck, decaying instruments (guitar, banjo, harp): 2.5 s with a 0.5 s fade-out, which is the source length. Sustained instruments (organ, voice): bake a fixed 3.5 s file from the attack plus the loop, unrolled with a 50 ms crossfade at the join, and a 0.8 s fade-out, so the renderer needs no loop logic. Struck notes never exceed about 2.5 s. Each instrument gets its own `release` in the manifest: 0.25 s for the piano, about 0.4 s for guitar, 0.1 s for organ so notes stop cleanly, 0.2 s for voice.
- **Loudness.** The loader peak-normalises every note, so a plucked guitar at peak 1 is much quieter than an organ at peak 1. Set a per-instrument `gain` in the manifest: the script measures each instrument's mean loudness over the middle octaves (ffmpeg `ebur128` or an RMS of the first second) against the piano's A3–C6 files and writes the gain that matches them, with the peak capped at 0.89. A fixture asserts that each instrument's rendered question is within 1 dB of the piano's. The existing "drone prompts exceed the gain ceiling" item in `status.md` should be fixed at the same time.
- **Mono, stereo, rate.** Mix stereo sources to mono (the pipe organ and the choir are stereo); resample to 48 kHz; 80 kbit/s AAC as now, with 48 kbit/s as a trial for the organs, whose spectrum is simple.
- **Drone.** Keep the piano-like synthesizer for drones at first, as the piano does: it works with every instrument and keeps this change small. The sustained instruments could later play the drone from their own baked files, looped by the renderer (a loop-aware `addRecordedNote`, a longer file, and fixtures); if so, the drone for organ and voice is the better use of the extra work.

## Size budget

At the piano's encoding of 10 KB per second of mono audio. The piano is 18 files of 4 s (796 KB on disk).

| Instrument | Files | Seconds each | Estimated size |
| --- | --- | --- | --- |
| Guitar (nylon) | 13 (A2–A5, minor thirds) | 2.5 | about 330 KB |
| Electric guitar | 13 | 2.5 | about 330 KB |
| Banjo | 13 | 1.5 | about 200 KB |
| Pipe organ | 9 (C3–C7, tritones) | 3.5 | about 320 KB |
| Drawbar organ | 13 (C3–C7, major thirds) | 3.5 | about 460 KB, about 280 KB at 48 kbit/s |
| Voice | 18 (A2–G♯5, whole tones; or 12 minor thirds) | 3.5 | about 630 KB (about 420 KB) |

The recommended four (guitar, pipe organ, drawbar organ, voice) come to about 1.5 MB; all six to 2.1 MB. Disk sizes round up a little per file.

**Web.** Loading everything at start would multiply the piano's download by three. Instead: load the piano eagerly, as now, and fetch an instrument's folder only when it is first chosen (the setting already persists, so a returning learner on Organ loads it at start, and the synthesizer plays until it arrives). Cache the decoded `PianoSamples` per instrument in the audio player so switching back is instant. The PWA step in `status.md` can precache whatever the learner has used.

**Native.** Bundle every instrument folder; under 3 MB is not worth on-demand resources. `project.yml` already bundles one folder; it would list `web/public/samples` once instead of `web/public/samples/piano`.

## Settings and UI

- **The type.** `Instrument` grows from `"piano" | "synth"` to string ids such as `"piano"`, `"guitar"`, `"pipeOrgan"`, `"drawbarOrgan"`, `"voice"`, `"electricGuitar"`, `"banjo"`, `"synth"`. Each recorded instrument is described once, in both cores, by a small table (id, title, sample pitches, release, gain), generated from the same `manifest.json` that the script writes so the lists cannot disagree. Today `pianoSampleFiles` is the one hard-coded list.
- **Compatibility.** Saved settings with `"piano"` or `"synth"` keep working. An unknown id (a build that removed an instrument, or a newer build's value read by an older one) should fall back to the default instead of throwing, as `isInstrument` does today.
- **Naming.** Settings › Sound lists: Piano, Guitar, Electric Guitar, Organ, Drawbar Organ, Voice (Ah), Banjo, Synthesizer. Title the nylon guitar "Guitar" and say "Nylon" only in the credits; say "Voice (choir)" in the credits.
- **Loading.** On the web, show "Loading…" beside the row while a pack is fetched, and keep the synthesizer in the meantime; if the fetch fails, warn and keep the synthesizer, as the piano does today.
- **Relation to note packs.** The "note/scale packs" idea in the owner's notes is a separate list; the sound list only grows by instrument, and a grouped picker (Keyboard, Plucked, Sustained, Synthesizer) is worth doing only past about eight entries.
- **Credits.** The README's Credits section becomes a table with one row per instrument: source and author, licence with link, and what we changed (mono, trimmed, normalised, AAC; for the voice, joined across parts and extended). The CC BY instruments (piano 3.0, voice 4.0) also need credit inside the app, so add Settings › Sound credits (a short list with links) in both apps. CC0 sources are credited anyway, since FreePats asks nothing but we should.

## Implementation plan

Each step is a pull request.

1. **Audition.** Without changing the app, build the candidates with the script from step 2 in a scratch directory and listen to them on a phone, a laptop and headphones: nylon guitar, both organs, the choir, the clean electric guitar and the ganjo. Decide which ship. No repo change except notes in this proposal.
2. **Generalised sample script.** Replace `scripts/make-piano-samples.sh` with `scripts/make-samples.sh <instrument> <source>`, keeping the piano's recipe as one instrument. Per instrument a small recipe file lists the source, the pitches, the length, the fade and the gain target; the script writes the m4a files and `manifest.json`. Add an `ebur128` loudness check. Rerun the piano and confirm the output is unchanged.
3. **Cores: several instruments.** `PianoSamples` and `PianoRenderer` become `SampleBank` and `SampleRenderer` (or keep the names and add a manifest type): a bank carries its pitches, release and gain. `Instrument` gains the new ids, with the unknown-id fallback. Add `fixtures/instrument-render.json` from small synthetic banks (as `piano-render.json` does) for each shape: a decaying one, a baked sustained one, a folded pitch above the top note. Swift tests and the TypeScript port in the same PR; no audio files yet.
4. **Guitar.** Add the nylon guitar files, the web loader reading the manifest and loading on demand with a per-instrument cache, the Settings row, and the credit. Check loudness and the folded top octave on the web.
5. **Organs.** Pipe and drawbar organ files (baked sustained), their releases, credits. Optionally the looped drone.
6. **Voice.** The choir files and credits (CC BY 4.0, including the in-app credits screen if it doesn't exist yet). If the audition rejects the choir, build the formant voice in the core instead.
7. **Native.** Bundle the folders in `project.yml`, load the selected instrument in `AudioPlayer`, add the Settings rows and the credits screen. Not tested on a device, as with the piano.
8. **Optional.** Electric guitar, banjo, recorder, harp, using steps 2–4 as a template.
9. **Docs.** Update `decisions.md` and `status.md` with each step; replace "Option 2" in the realistic-sound section of the main proposal with a pointer here.

## Open questions

1. **Which instruments ship?** The guitar and organs are low risk; the voice is the weakest source; the banjo is a stand-in.
2. **High notes.** The nylon guitar tops out at C6 (84) and the choir at G♯5 (80), but a two-octave keyboard in some keys goes up to B6. Options: fold a too-high pitch down an octave (grading is by degree, so it still works, but the keyboard sounds an octave lower than pressed), repitch the top sample up (thin and unnatural past a few semitones), or fall back to the piano for those notes. Which?
3. **Steel guitar and a five-string banjo.** The sources found are GPL, which stays out whatever the price. Since non-commercial sources are now usable, should a second search look for CC BY-NC steel-string guitar, five-string banjo and solo voice before settling? Otherwise: is a CC0 nylon guitar and a six-string guitar banjo acceptable for the bluegrass use, or should the owner approach the FlameStudios author about a different licence?
4. **Philharmonia and Iowa.** Both have good guitars and banjo-like instruments under informal terms. Should the owner write to them for explicit permission, or stay with CC0 and CC BY only?
5. **Voice.** A licensed choir ("ah" from epic-choir, CC BY 4.0, about 165 MB per part to process), or a formant synthesizer with no licence and a more synthetic sound? Is a choir acceptable where a solo voice would be expected?
6. **Drone.** Keep the synthesizer for every instrument, or play the drone from sustained instruments (organ, voice) once they exist?
7. **Settings.** One flat list under Sound, or a grouped picker from the start?
8. **Credits.** Is a Settings credits screen in both apps acceptable, in addition to the README, to satisfy CC BY?
9. **Non-commercial samples.** Is the owner happy to record that the app stays free (no ads, purchases or paid tier) so BY-NC samples can be used, or should the app stay with CC0 and CC BY so that choice stays open?
