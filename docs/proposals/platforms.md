# Ear Trainer: one codebase for every platform

20 Dec 2026

## Summary

Make the web app the only codebase, and reach phones, tablets and desktops from it instead of maintaining a second, SwiftUI app. First make the web app installable and usable offline, as a progressive web app (PWA). That alone gives an installed app on Windows, macOS, Linux, iPhone, iPad and Android. Wrap the same build in **Capacitor** only if an App Store or Play Store listing is wanted, and in **Tauri** only if desktop app stores or installers are. Freeze the SwiftUI app: keep it in the repository, unmaintained, and stop porting features to it.

The cost is the native feel and Apple-only polish of SwiftUI. The gain is that every feature is built once, for every platform, and the rules and CI that keep two cores identical can go.

## Where things stand

- **The web app is the main line.** It has everything the native app has, plus the Path and courses, session history and summaries, practice options, the key arpeggio, melodic dictation and, soon, weighted practice. It is about 6,000 lines of TypeScript.
- **The native app has fallen behind.** It has the practice screen, custom note sets, the Progress screen and four settings (see `status.md`). It is about 5,500 lines of Swift, of which 2,600 are core tests. It builds in CI but has never run on a device.
- **Keeping them in step is real work.** `fixtures/` (11 files) is written by the Swift tests and read by the web tests, and `CLAUDE.md` asks that the two cores behave identically. The curriculum work is already a web-only exception, because porting each step twice would slow it down. Each new feature widens the gap.
- **SwiftUI reaches only Apple devices.** There is no Windows, Linux or Android version, and none is possible without another codebase.
- **The web version proposal** planned an installable, offline web app from the start. Its PWA step was never done and is still listed in `status.md`.

## Options

| Option | Reaches | What it is | Costs and risks |
| --- | --- | --- | --- |
| **PWA** | Every platform with a current browser. Installs from Chrome and Edge on desktop, Safari on the Mac ("Add to Dock"), the iPhone and iPad home screen, and Android | The existing site plus a web app manifest, icons and a service worker that caches the app's files | Small. No store listing. Safari may clear the storage of sites that aren't installed and haven't been used for some days; installed home-screen apps are kept. Browser audio quirks, which the app already handles |
| **Capacitor** | App Store (iPhone, iPad) and Play Store | The web build inside a native app shell, with plugins for native features if ever needed | An Apple developer account and Xcode for releases. Apple can reject apps that are only a website (guideline 4.2); an offline app with real interaction usually passes, but it isn't guaranteed. Android needs a Play developer account |
| **Tauri** | Windows, macOS and Linux installers and stores; Tauri 2 also does iOS and Android | The web build in the operating system's own web view, with a small Rust shell; apps are about 5–15 MB | Rust tooling in CI. Each OS has a different web engine: WebKit on macOS, WebView2 on Windows, WebKitGTK on Linux, whose audio needs testing. Signing for each platform |
| **Electron** | Windows, macOS and Linux | The web build with its own bundled Chromium | The same engine everywhere, but each app is 100 MB or more and desktop only. Tauri covers the same need more lightly |
| **Keep SwiftUI** | Apple devices | Today's native app | The most native feel. Every feature twice, the fixtures rule, and no Windows, Linux or Android |

What the web app can't do as well as SwiftUI, and whether it matters here:

- **Native controls and feel.** The web UI already follows iOS conventions (grouped settings, segmented switch, sheets). Some details, such as haptics and native pickers, are missing. Minor for this app.
- **Audio.** Web Audio is enough for the cadence, drone, piano samples and synthesizer; the app already copes with iOS Safari's audio focus rules. Latency matters less here than in a performance app.
- **Data.** The web app stores everything in the browser. Installed PWAs and wrapped apps keep it; a site visited in a browser tab may lose it after long disuse on Safari. Export and import, already planned for later, would cover backups.
- **Future features.** MIDI input works in Chrome and Edge (Web MIDI), not Safari; a Capacitor or Tauri plugin could fill the gap. Singing needs microphone access, which all of them allow.

## Recommendation

1. **PWA now.** It is useful whatever else is decided, and it may be all that is needed:
   - a web app manifest with name, icons, theme colours and `display: standalone`;
   - a service worker that precaches the built files and the piano samples, and updates when a new version is deployed, with a "New version available" prompt;
   - checks with Playwright that the app loads offline, and that the install criteria are met in Chrome;
   - a short section in the manual on installing it.
2. **Freeze the SwiftUI app.**
   - Stop porting features. Mark it frozen in the README, `status.md` and `decisions.md`.
   - Retire the "keep the two cores identical" rule in `CLAUDE.md` and its web-only exception. The web core becomes the only core.
   - Keep `fixtures/` as test data owned by the web tests, no longer regenerated from Swift. Drop the Swift core tests and the iOS and macOS builds from CI, and the iOS screenshot workflow. CI gets faster.
   - Keep `App/`, `Packages/` and `project.yml` in the repository for reference (decided 20 Dec 2026).
3. **Capacitor, if an App Store listing is wanted.** Add it once the PWA works offline: an `ios/` and `android/` project generated from the web build, a release checklist, and an App Store privacy note (no data collected). Test on a device first.
4. **Tauri, if desktop installers or stores are wanted.** The PWA's install on desktop may make this unnecessary. If wanted later, start with macOS and Windows; test Linux audio before promising it.

## Implementation plan

Each step is a pull request.

| Step | What | Depends on |
| --- | --- | --- |
| 1 | PWA: manifest, icons, service worker with an update prompt, offline and install checks, manual section | Nothing |
| 2 | Freeze native: docs and `CLAUDE.md`, CI without the Swift jobs, fixtures owned by the web tests | The decision to freeze |
| 3 | Capacitor iOS and Android projects, build scripts, release notes | Step 1, and the decision to publish in the stores |
| 4 | Tauri desktop builds | Step 1, and a reason the PWA isn't enough |

## Decisions

- **Freeze the SwiftUI app** (20 Dec 2026). `App/`, `Packages/` and `project.yml` stay in the repository, unmaintained; no features are ported to them.

## Open questions

1. **Stores.** Is an App Store or Play Store listing wanted, and when? It needs developer accounts, a Mac for iOS releases, and review.
2. **Desktop.** Is installing the PWA from Chrome, Edge or Safari enough on desktop, or are downloadable installers wanted?
3. **Offline samples.** Precache the piano samples (about 0.8 MB) on first load, or cache them as they are first used? More instruments would make this bigger; the instrument sounds proposal loads them on demand.
4. **Name and icon.** An installed app needs an icon and a short name. Is "Ear Trainer" right, given the naming discussion, and who makes the icon?
