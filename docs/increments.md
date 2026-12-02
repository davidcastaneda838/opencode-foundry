# Foundry — plugin increments (Phase 1 execution log & plan)

Phase-level goals live in `docs/scope.md`. This file tracks the finer
increments inside Phase 1: what shipped, what it was validated against, and
what is queued next. One increment = one coherent, mergeable unit of plugin
work.

## Increment 1 — minimal plugin loop (shipped 2026-12-02)

**Shipped:** `78626be` (core + plugin), agent registration, `/foundry-new |
plan | approve | run | status`, task state in `ctx.storage` via the core KV
port, marker-based task settling, sessions in the project location (no
worktree isolation yet).

**Validation run:** `playground/greet` — first end-to-end plugin-driven build
(idea → plan → gate 1 → T1–T4 → QA → gates). See `playground/greet/QA-REPORT.md`.

**Defects found and fixed during validation:**

| Commit | Defect | Fix |
| --- | --- | --- |
| `ac5676e` | `/foundry-run` ENOENT: stored refs are project-relative, but the plugin server runs in the OpenCode background service whose CWD is not the project's | resolve refs at use time against `ctx.location.directory` (`plugin/src/paths.ts`, ADR-0003) |
| `1a4ba24` (part 1) | spawned sessions inherited the location's default model — a free/queued variant wedged a developer turn for 17+ min | `model` plugin option ("providerID/modelID") pins spawned sessions via `session.switchModel` |
| `1a4ba24` (part 2) | failed task dead-ended the loop: `pickNextTask` only picks `pending`, no command performed the `failed → pending` reset the machine allows | `/foundry-reset <projectId> <taskId>`, gated to failed/blocked |
| `04db99f` | QA gate dead-end: machine gates `awaiting_qa` behind `qa_passed`/`qa_failed`, but no command fired either event | `/foundry-approve` at `awaiting_qa` fires `qa_passed` (or `qa_failed` on explicit reject) |

**Pattern:** every defect sat at a seam where the core state machine was
already right and the plugin wiring lagged it. Core has stayed
harness-agnostic and correct throughout (ADR-0001/0002 holding).

**Also validated:** plugin commands are invocable programmatically via
`POST /api/session/{id}/command` after `POST /api/location/reload` — used to
record the greet gates headlessly; a useful primitive for orchestration.

## Increment 2 — per-task worktree isolation (queued)

Phase 1's own definition includes worktrees, so this increment *completes*
Phase 1. Scope, in order:

1. **Verify session-per-directory support.** The blocker named in increment 1.
   Spike: create a session bound to a `ctx.worktree.create({ projectID:
   ctx.location.project.id, name: <taskId> })` worktree, confirm the
   developer session's tools resolve paths inside it. Flag findings against
   the plugin server docs before building on it.
2. **Wire worktrees into the task lifecycle.** `foundry-run` creates the
   worktree before starting the task session; the task record stores its
   directory; developer prompts receive absolute paths (ADR-0003 consequence
   — a worktree is a different directory); `foundry-status` shows the
   worktree per in-progress task.
3. **Merge & cleanup policy.** On `done`: owner merges (gate stays theirs);
   on `failed`/`reset`: worktree removed or reused — decide with an ADR if
   the policy is non-obvious. Nothing pushed, ever.
4. **Multi-task safety.** Two projects may run concurrently; worktree names
   are per-project (`greet/T3` vs `todo/T2`); document collision behavior.

**Acceptance:** a two-task project builds with each task isolated in its own
worktree; an interrupted run resumes from task state; `foundry-status`
reflects worktree and task state throughout.

## Increment 3 — loop hardening (queued, evidence-driven)

1. **Settle logic vs vacuous tests (T2 finding):** the marker-only settle
   passed a task whose "tests" had empty bodies. Cheap mitigations, in order:
   developer prompt states "every `it()` must contain at least one
   `expect`"; optionally settle verifies the app suite exits 0 (keep it
   marker-first — settle must stay schema-independent per the increment-1
   header).
2. **`qa_failed` end-to-end drill:** the rejection path exists in the machine
   and now in the wiring, but has never been driven. Run a deliberate
   failing-QA drill on a toy project and confirm the building-loop return.
3. **Per-role models:** promote the single `model` option to per-role
   (`architect`/`developer`/`qa`) — resolves the "Model per role" open
   decision in `docs/scope.md` (strong model for review roles, cheaper for
   routine tasks).
4. **Agent permission friction:** the repo policy (`shell: ask` outside the
   git allowlist) stalls agent sessions on approval prompts. Either
   allowlist the loop's known-safe commands (`npm`/`node`/`vitest` inside
   `playground/**`) or document the expected approval UX; owners should not
   have to babysit a healthy run.
5. **Template fix:** `playground/*/TASKS.md` header still says "commit small
   and often inside the worktree" — architect role should emit wording that
   matches the increment's actual isolation mode.
