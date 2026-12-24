# Contributing to Ear Trainer

Developer documentation: how the app is put together, and why. To use the app, read the [user manual](../manual/README.md) instead.

| Page | Read it when |
| --- | --- |
| [Philosophy and architecture](architecture.md) | You're new to the code, or deciding where a change belongs |
| [The learning path](learning-path.md) | You want to add or change courses, lessons, exercises, mastery rules or how the next question is chosen |
| [Possible future work](future-work.md) | You're looking for something to work on, or checking whether an idea has been considered |

## Getting set up

For the web app, you need Node 22:

```bash
cd web && npm ci && npm run dev
```

The project [README](../../README.md#getting-started) covers building the native app and running each set of tests.

## Before you change something

1. Read [`CLAUDE.md`](../../CLAUDE.md). It holds the project's goal and conventions, for people as well as for AI agents.
2. Look up what you're changing in the [decision log](../memory/decisions.md). Most behaviour that looks arbitrary is there with its reason, often a measurement or a learner's feedback.
3. Check [status](../memory/status.md) for what is built and what is in progress.
4. For a larger feature, write or update a [proposal](../README.md#proposals) before the code.

## Before you open a pull request

- Run the tests for what you changed: `npm test` and `npm run build` in `web/`, and `swift test --package-path Packages/EarTrainerCore` for the Swift core.
- If the change settles a decision, update `decisions.md`. If it changes what is built or next, update `status.md`. Do both in the same pull request.
- If learners will see the change, update the [user manual](../manual/README.md).
- If it changes something these pages describe, update them too.

Changes to the web UI get a comment with screenshots from CI. To take them yourself, see [Screenshots](../../README.md#screenshots).
