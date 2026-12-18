# Ear Trainer

SwiftUI ear training app for iOS 17+ and macOS 14+, with one multiplatform target.

- `project.yml` is the source of truth for the Xcode project. Never commit `EarTrainer.xcodeproj`; run `xcodegen generate` after adding or removing files.
- Keep music theory, question generation, scoring and audio rendering in `Packages/EarTrainerCore`. It may depend only on Foundation, so it builds and tests on Linux. Code that needs SwiftUI, AVFoundation or other Apple frameworks goes in `App/`.
- Put platform-specific code behind `#if os(iOS)` / `#if os(macOS)` in the shared files rather than in separate targets.
- Add tests for new logic in `Packages/EarTrainerCore/Tests` and run them with `swift test --package-path Packages/EarTrainerCore`.
- Tests that involve randomness use `SeededRandomNumberGenerator` so they're deterministic.

## Delegation

Delegate implementation tasks with a settled design to the `code-writer` agent, choosing its model per task as its description says. Keep design and orchestration in the main session.

Run independent tasks in parallel, each in its own git worktree, so runs don't share files or `.build` folders. Before starting them, define in the briefs any interface the tasks share. When they finish, merge the branches and run the full test suite once.
