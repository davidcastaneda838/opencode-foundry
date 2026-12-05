# OpenCode Foundry — Status

> OpenCode plugin that turns an idea into working software — architect, developer and QA as a coordinated team in git worktrees, with owner plan/merge gates.
> Repo: https://github.com/davidcastaneda838/opencode-foundry · Retrofitted: 2026-12-05 · Stack: TypeScript / Node.js
> Seeded retroactively from git history — reconcile this file with the codebase on your first work session.

## How to run / verify

<!-- Record commands here as soon as they exist: build, run, test, deploy. -->

## Conventions & decisions

- Stack: TypeScript / Node.js; packages/ contains the plugin; playground/ holds validation runs
- Phase 0 validated end-to-end on playground/todo (see README + QA-REPORT.md)
- Git: one commit per step, messages formatted `step N: description`
- Progress is tracked only in this file; every completed step gets checked off below

## Done

- [x] (seeded) Phase 0 complete (2026-12-02): three-agent loop validated end-to-end on playground/todo — architect spec → owner plan gate → worktree build (T1–T5) → QA verification (58/58 tests, 6 coverage gaps closed) → owner merge gate
- [x] (seeded) repeat CLI: pure joinRepeats + strict CLI dispatch, invalid-input test families, QA grammar boundaries (T1–T4 + extras)
- [x] (seeded) Phase-0 manual agents unloaded by owner decision (roles recoverable from git history at 3fab10b)

## In progress

- Unknown — reconcile on first work session. Per README, the next planned phase is Phase 1: the minimal plugin.

## Next up

- [ ] step 1: (define in the next work session — likely Phase 1 minimal plugin scoping)

## Backlog

- Phase 1: minimal plugin (per README; not yet detailed)
