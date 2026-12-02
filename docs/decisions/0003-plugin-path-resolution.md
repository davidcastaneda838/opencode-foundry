# ADR-0003: Plugin resolves stored file refs against `ctx.location.directory`

**Date:** 2026-12-02
**Status:** accepted

## Context

Phase 1 increment 1 stores `ideaRef` / `specRef` / `tasksRef` as
project-root-relative strings (e.g. `playground/greet/TASKS.md`). The plugin
server part runs inside the OpenCode background service, which owns sessions
and plugins for all projects; that process's CWD is wherever the service was
started, not the project directory. During the first `greet` validation run,
`/foundry-run` failed with `ENOENT` on `playground/greet/TASKS.md` although
the file exists — the relative path resolved against the service's CWD.
(The architect/developer *sessions* resolved the same relative paths fine,
because sessions run in the project location.)

## Decision

- Stored refs stay project-root-relative display strings: portable across
  checkouts and readable in `/foundry-status` output.
- The plugin resolves refs to absolute paths at use time, against
  `ctx.location.directory` (the plugin instance's loaded location), never
  against `process.cwd()`. The helper is `plugin/src/paths.ts::resolveRef`,
  pinned by a unit test.
- Session prompt text keeps relative paths for now (sessions run in the
  project location — increment header comment). Increment 2 (per-task
  worktrees) must pass resolved absolute paths to sessions, since a worktree
  is a different directory.

## Consequences

+ Plugin-side file access is independent of how or where the OpenCode
  service was started.
+ Refs remain human-readable in storage and status output.
− Every future plugin-side file touch must go through `resolveRef`.
− Session-side paths still rely on the session-runs-in-location invariant
  until increment 2.
