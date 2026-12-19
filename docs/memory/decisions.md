# Decisions

Settled decisions and the reason for each, newest last. Change one only after discussing it, and then update the entry rather than adding a contradicting one.

## Product

- **Functional hearing, movable do.** Every question first sets a key with a cadence or drone; the learner names the scale degree. Any octave counts. See [the proposal](../proposals/ear-trainer.md).
- **Resolution after every answer.** The target walks stepwise to the nearest tonic, right or wrong.
- **MVP scope.** Single notes in major keys; minor keys, levels, adaptive weighting and sampled sound wait for phase 2.

## Architecture

- **Foundation-only Swift core.** All theory, question generation, scoring and audio rendering live in `Packages/EarTrainerCore`, so it builds and tests on Linux.
- **Web is a TypeScript port, not WebAssembly.** The core is small, so a port costs less than a Swift–JavaScript bridge. Revisit if phase 3 harmony grows the core. See [the web proposal](../proposals/web-version.md).
- **Plain TypeScript Web Components**, no UI framework, for a small bundle and a simple build.
- **Shared fixtures keep the cores identical.** The Swift `FixtureTests` write `fixtures/*.json`; the web tests read them. A behaviour change regenerates the fixtures and updates both cores in the same PR.
- **GitHub Pages** hosts the web app, deployed from main by `web.yml`. The repo is public.

## Audio

- **Rendered, not streamed.** Each prompt is rendered to one PCM buffer by `ToneRenderer` and played as a whole.
- **Fixed gain.** Each note's gain is `peak / sum(harmonics)`, and a mix is scaled down only if it would clip, so the target note is as loud after a cadence as when played alone. The cadence voices play at 0.35.
- **Web audio wakes on every play.** The player resumes the `AudioContext` before each sound and replaces a closed or stuck one, because iOS Safari suspends it when the page loses focus.
- **44.1 kHz sample rate, for now.** Kept on 19 Dec 2026 when the piano-like synthesizer landed. 22.05 kHz would halve render time and is listed as a possible improvement in `status.md`.
- **Realistic sound.** Recorded samples through a sampler of our own are the long-term plan for the piano, with the synthesizer kept for the drone and as the fallback; a better synthesizer comes first because it needs no download. See *Future work: realistic sound* in the proposal.

## Practice

- **Degree first, then octave.** The question generator picks a degree uniformly (never the previous one), then one of that degree's notes, so presets with two dos don't favour the tonic. This scales to presets spanning more octaves.
- **New key every five questions**, any of the 12 tonics.
- **Arpeggio prompt order.** With the key arpeggio on, a new key plays cadence, arpeggio, cadence, then the target (or drone with the arpeggio over it), so the arpeggio doesn't give the answer away.
- **One-octave keyboard by default** for beginners, with two octaves as a setting. Notes outside the exercise are dimmed by default.

## Process

- **Screenshots per UI.** Pull requests that change a UI get a comment with screenshots of only that UI (`ios-screenshots.yml`, `web-screenshots.yml`); images live on the `screenshots` branch.
- **Parallel work in worktrees**, one per task, with shared interfaces defined in the briefs.
