# ADR-0004: One build worktree per project; the developer creates its branch

**Date:** 2026-12-02
**Status:** accepted

## Context

Increment 2 adds worktree isolation to `/foundry-run`. Two constraints
shaped the design:

- **Dependency chains.** Tasks are sequential and depend on earlier tasks.
  A worktree per task, created from HEAD, would fork each task *without*
  the previous tasks' commits, breaking the chain. Merging between tasks is
  not an option — merges are owner decisions.
- **The worktree API's `branch` needs an existing ref.** Spike result:
  `POST /api/worktree {branch: "foundry/spike-test"}` fails with
  "fatal: invalid reference". The plugin therefore cannot ask the strategy
  to create a branch (and should not shell out to git itself).

Core's types anticipated the resolution: `Project.worktree?` is documented
as "worktree directory hosting the build" (project-scoped), while
`Task.worktree?` ("this task's execution") remains reserved.

## Decision

- **One worktree per project build**: created on the first `/foundry-run`
  in `building`, named `<projectId>/build`, recorded on `Project.worktree`,
  reused by every sequential task session.
- **Sessions bind at create time**: `location` (worktree), `agent`, and
  `model` are all session-create inputs (spike-verified); the plugin no
  longer calls `switchAgent`/`switchModel`.
- **The developer session creates the build branch** `foundry/<projectId>`
  as its first step (`git checkout -b`, idempotent on retry). The branch
  rides on task commits; the owner merges it at gate 2.
- **Plan files may ride the branch.** SPEC/TASKS are often uncommitted when
  building starts; the worktree forks from HEAD and would lack them. The
  developer reads the plan from canonical absolute paths (read-only) and
  copies it into the worktree (committing it there) when absent. Canonical
  is never modified by agent sessions.
- **Cleanup is best-effort at the merge gate**: recording gate 2 attempts
  `worktree.remove(force: false)` and clears `Project.worktree` on success;
  on failure (lingering session locks — spike-observed) the record keeps
  the path and the message defers cleanup. Branch refs are never deleted by
  worktree removal, so deferred cleanup cannot discard committed work.
- **Per-task worktree isolation is deferred to Phase 3** (parallel sessions
  across worktrees), where `Task.worktree` comes into play for independent
  tasks.

## Consequences

+ Dependent sequential tasks see each other's commits (one branch, one
  worktree).
+ Matches Phase 0's validated flow (one build worktree, owner merges once).
+ No plugin-side git invocation; the worktree API and agent sessions do the
  git work.
− All tasks share one worktree: a failed attempt can leave dirty state for
  the next attempt (the developer prompt handles cleanup; acceptable while
  tasks run one at a time).
− Canonical SPEC/TASKS edits made *after* gate 1 are invisible to the build
  unless committed before the worktree is created (stop-and-flag if this
  bites).
