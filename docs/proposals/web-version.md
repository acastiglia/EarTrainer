# Ear Trainer: static web version proposal

Dec 19, 2026

## Recommendation

Build the web version as a TypeScript port of the core plus a web UI, shipped as an installable progressive web app (PWA) on GitHub Pages. It gets the app onto an iPhone without a Mac, reuses the native app’s design and test cases, and leaves the native apps as they are.

The web version is meant to last alongside the native apps. While the core stays this small, shared test cases keep the two cores in step at lower cost than WebAssembly; compiling the Swift core to WebAssembly becomes the better choice if the core grows, for example with phase 3 harmony. A web-first single codebase is the alternative if the native apps might be dropped. Both are compared below.

## Goals and scope

The web version matches the native MVP feature for feature, so it can be used and tested on any phone or computer with a browser.

- **In scope:** single-note scale degrees in major keys; cadence or drone context; the on-screen keyboard (C4–C6) and the A–K typing row; the three presets; solfège, number and note-name labels; the resolution with lit keys; per-degree accuracy and mix-ups; settings; offline use and install to the home screen.
- **Out of scope for now:** accounts and sync, the phase 2 level path, staff notation and MIDI input. Each can follow the native roadmap later.
- **Constraint:** fully static. No server, no backend, no data leaves the device.

## Approaches

The three approaches differ in where the core logic lives and how many UIs there are to maintain.

1. **TypeScript port.** Rewrite `EarTrainerCore` (keys, degrees, cadence, drone, resolution, question generator, statistics) in TypeScript and build a web UI on it. The native apps keep the Swift core.
2. **Swift core in WebAssembly.** Compile the existing Swift core to WebAssembly and call it from a web UI. One core, two UIs.
3. **Web-first single codebase.** Make the web app the only app, and wrap it with Capacitor for the App Store and Mac. The SwiftUI app is retired.

|  | TypeScript port | Swift core in WebAssembly | Web-first single codebase |
| --- | --- | --- | --- |
| Cores to maintain | 2 (Swift, TypeScript) | 1 (Swift) | 1 (TypeScript) |
| UIs to maintain | 2 | 2 | 1 |
| Download size | Small (tens of KB) | Several MB with Foundation | Small |
| Tooling | Mainstream web tooling (Vite, Vitest, Playwright) | Swift’s WebAssembly support and a JavaScript bridge, both young | Mainstream web tooling plus Capacitor |
| Keeping behaviour in step | Shared JSON test cases checked by both test suites | Automatic for the core | Automatic |
| Native feel and audio | Native apps unchanged | Native apps unchanged | Web audio and web UI everywhere, including the App Store build |
| Phase 2 sampled piano | Native: AVAudioUnitSampler; web: a SoundFont player such as a Web Audio sampler | Same split as the port | Web sampler only |
| Best when | The web version is a companion or prototype | Both versions are kept long term and the core grows large | The native apps may be dropped |

**Keeping the two cores in step.** For the port, the Swift tests can write their expected results (cadence notes, drone timing, resolutions, note spellings) to JSON files in the repo. The TypeScript tests read the same files, so a difference in behaviour fails CI on one side.

**Why not WebAssembly by default.** The core is a few hundred lines of plain logic, small enough that porting it costs less than the bridge code, bundle size and debugging across the JavaScript–Swift boundary. That balance changes if the core grows, for example with phase 3 harmony.

**Why not web-first.** It gives up the native audio engine, SwiftUI’s platform feel and the work already done, to save maintaining one UI. It is worth no revisiting only if the native apps stop being the main product.

## How the app maps to the web

Every part of the native MVP has a direct web counterpart; none needs a server.

| Part | Native app | Web version |
| --- | --- | --- |
| Core logic | `EarTrainerCore` (Swift) | `core/` module in TypeScript, same types and rules |
| Sound | `ToneRenderer` rendering PCM, played by AVAudioEngine | The same additive synth rendered into an `AudioBuffer`, or built from Web Audio oscillators, played by an `AudioContext` |
| Keyboard | SwiftUI shapes, C4–C6, labelled by degree | SVG keys with pointer events, same range and labels |
| Typing row | A–K keys via `.onKeyPress` | The same keys via `keydown` |
| Layout | Tabs: Practice, Progress, Settings | The same tabs; CSS grid with a readable-width cap on wide screens |
| Saved settings and stats | JSON in UserDefaults | The same JSON schema in `localStorage` |
| Staff notation (later) | Canvas + Bravura font | VexFlow, or SVG + the Bravura web font |
| MIDI input (phase 4) | CoreMIDI | Web MIDI API |

## Browser constraints

Four browser rules shape the design; each has a known workaround.

- **Audio needs a tap first.** Browsers start an `AudioContext` only after a user gesture, so the practice screen opens with a Start button that unlocks audio and plays the first question.
- **The iPhone silent switch.** With the switch on silent, iOS mutes Web Audio by default. Routing playback through an `<audio>` element, or the newer audio-session setting in Safari, is the usual fix. It needs testing on a real iPhone early.
- **MIDI support is partial.** The Web MIDI API works in Chrome, Edge and Firefox but not Safari, so MIDI input on iPhone stays native-only.
- **Storage can be cleared.** `localStorage` survives normal use, but Safari can clear it for sites unused for weeks unless the app is installed to the home screen. An export and import of statistics as a JSON file covers the rest.

**Offline and install.** A web manifest and a service worker that caches the app’s files make it work offline and installable from “Add to Home Screen”, where it opens full screen like an app.

## Hosting, CI and testing

The site builds to plain files and deploys from GitHub Actions on every merge to main.

| Host | Private repo | Cost | Notes |
| --- | --- | --- | --- |
| Cloudflare Pages | Yes | Free | Preview deploys per pull request |
| Netlify | Yes | Free tier | Preview deploys per pull request |
| GitHub Pages | Needs a paid GitHub plan | Free for public repos | Simplest if the repo goes public |

- **Code location:** a `web/` folder in the EarTrainer repo, so the shared JSON test cases sit next to both cores.
- **Unit tests:** Vitest for the core, run on Linux in CI next to the Swift core tests.
- **UI tests and screenshots:** Playwright, already supported on Linux runners, with phone, tablet and desktop viewports. It replaces the macOS simulator job for web changes and needs no Mac.

## Plan and open questions

The TypeScript route splits into four steps; the first two can run in parallel.

1. **Shared test cases.** Add a Swift test that writes expected results to JSON files under `fixtures/`.
2. **Core port.** Port the core to TypeScript with Vitest tests, including checks against the shared files.
3. **Web UI.** Practice, Progress and Settings screens as Web Components in plain TypeScript, the SVG keyboard, Web Audio playback and `localStorage` persistence.
4. **PWA and deploy.** Manifest, service worker, Playwright tests and screenshots, and a deploy workflow.

**Open questions**

- Decided: GitHub Pages, for the simplest setup. The repo is public, so Pages is free. It has no preview per pull request: main deploys in 1–2 minutes.
- Decided: plain TypeScript with Web Components, no UI framework. It keeps the bundle smallest and the build simple.
- Decided: the web version is a lasting companion. The TypeScript port is still the starting point: shared test cases keep the two cores in step, and WebAssembly is reconsidered when phase 3 harmony grows the core.
