# Ear Trainer

SwiftUI ear training app for iOS 17+ and macOS 14+, with one multiplatform target, plus a static web version in `web/`.

## Goal

The app is for making better musicians: hearing, thinking and "speaking" musically, not only recognising notes. Using it should feel as much like playing music as possible. Weigh design choices by both:

- Exercises should sound like music. Melodies may do what melodies do, such as repeat a note.
- Keep the next question unpredictable, but let learning decide what comes up often, such as more practice on a weak or new note. A cluster of one note is a natural part of randomness, not a bug to engineer away.
- Move learners towards more musical material early: stretch exercises, such as short melodies, belong in a course before its single notes are mastered.
- Answering is playing: keys sound when pressed, the music keeps time, and the app plays along with the learner rather than quizzing them, for example by stopping at a blank in a melody until the learner plays it, then carrying on in tempo. Prefer flow to interruptions such as marking mid-phrase.

## Docs and memory

- Read `docs/memory/decisions.md` and `docs/memory/status.md` before starting work; they record what has been decided and what is built. Design proposals are in `docs/proposals/`, indexed by `docs/README.md`.
- When a change settles a decision, add or update its entry in `decisions.md`. When it changes what is built, in progress or next, update `status.md`. Do this in the same PR as the change.
- When a change departs from a proposal, update the proposal too, with the date.
- When you add a proposal, add it to the index in `docs/README.md` and to the Roadmap in the project `README.md` in the same PR. When a proposal's work ships or is dropped, update the Roadmap to match.
- Keep these files short and current: replace stale lines instead of appending corrections, and keep personal details out.

## Native app

- `project.yml` is the source of truth for the Xcode project. Never commit `EarTrainer.xcodeproj`; run `xcodegen generate` after adding or removing files.
- Keep music theory, question generation, scoring and audio rendering in `Packages/EarTrainerCore`. It may depend only on Foundation, so it builds and tests on Linux. Code that needs SwiftUI, AVFoundation or other Apple frameworks goes in `App/`.
- Put platform-specific code behind `#if os(iOS)` / `#if os(macOS)` in the shared files rather than in separate targets.
- Add tests for new logic in `Packages/EarTrainerCore/Tests` and run them with `swift test --package-path Packages/EarTrainerCore`.
- Tests that involve randomness use `SeededRandomNumberGenerator` so they're deterministic.

## Web

- `web/` is a TypeScript port of the core plus a web UI in plain TypeScript Web Components, with no UI framework. Run `npm test` and `npm run build` in `web/`.
- Keep the two cores' behaviour identical. `fixtures/` is written by the Swift `FixtureTests` and read by the web tests; when the Swift core's behaviour changes, run `UPDATE_FIXTURES=1 swift test --package-path Packages/EarTrainerCore`, commit the fixtures, and update the TypeScript port to match.
- Exception: the curriculum types (exercise types, the planner, session records version 2, courses, curricula and mastery) are web-only until that design settles; see `docs/proposals/curriculum.md`.
- To check the web UI visually, run `npm run build` then `npm run screenshots -- <dir>`, which saves phone, iPad-landscape and desktop shots of each screen and fails on page errors. Set `CHROMIUM_PATH` if Playwright's own browser isn't installed.

## Delegation

Delegate implementation tasks with a settled design to the `code-writer` agent, choosing its model per task as its description says. Keep design and orchestration in the main session.

Run independent tasks in parallel, each in its own git worktree, so runs don't share files or `.build` folders. Before starting them, define in the briefs any interface the tasks share. When they finish, merge the branches and run the full test suite once.
