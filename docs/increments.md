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
   ✅ **VERIFIED by spike, 2026-12-02** (session `ses_dc806026…`, worktree
   `spike/session-dir`, since cleaned up):
   - `POST /api/worktree {projectID, name}` creates a detached-HEAD git
     worktree under `~/.local/share/opencode/worktree/<projPrefix>/<name>`.
   - `POST /api/session` accepts `location: {directory}`, **and binds
     `agent` and `model` at create time** — the plugin can drop the
     `switchAgent`/`switchModel` calls entirely.
   - Functional proof: a prompt in that session ran `git status` and got
     "Not currently on any branch" (worktree detached HEAD) instead of
     "On branch main" — tool execution resolves inside the session's bound
     directory.
   - **Cleanup gotcha:** deleting the session then removing the worktree
     failed with a lingering process lock (`Permission denied` on the
     directory; git pruned the registration but files stayed locked).
     The plugin's cleanup policy must tolerate deferred/failed removal and
     retry after session teardown.
   - **`branch` needs an existing ref:** `{branch: "foundry/spike-test"}`
     fails with "fatal: invalid reference" — the API never creates branches,
     so the developer session creates the build branch itself (ADR-0004).
   - **Bonus discovery:** `parentID` on session create spawns child sessions
     at the parent's location that report their final reply back as a
     background result — a structured alternative to marker-scraping for
     settling tasks. Evaluate in increment 2 design before building on
     `session.wait` + transcript scraping.
2. **Wire worktrees into the task lifecycle.** ✅ **Implemented, 2026-12-02**
   (ADR-0004): one build worktree per project (`<projectId>/build`, recorded
   on `Project.worktree`), created on first `/foundry-run`, reused by all
   sequential tasks; developer sessions bind `location`/`agent`/`model` at
   create time; the developer creates branch `foundry/<projectId>` itself
   (the API's `branch` needs an existing ref); plan files ride the branch
   when uncommitted; gate-2 approval attempts best-effort worktree removal
   with deferred-failure tolerance; `/foundry-status` shows the worktree.
3. **Merge & cleanup policy.** ✅ Covered by ADR-0004: cleanup is
   best-effort at gate 2 (`worktree.remove(force: false)`), tolerated to
   defer on lingering locks — branch refs are never deleted by worktree
   removal, so deferred cleanup cannot discard committed work. Nothing
   pushed, ever.
4. **Multi-task safety.** Two projects may run concurrently; worktree names
   are per-project (`greet/T3` vs `todo/T2`); document collision behavior.

**Acceptance:** a multi-task project builds inside one build worktree with
the developer session bound to it (sessions never touch the canonical
checkout); an interrupted run resumes from task state; `/foundry-status`
reflects the worktree throughout; gate-2 approval cleans it up or defers
cleanly. (Per-task worktrees are deliberately deferred to Phase 3 — see
ADR-0004.)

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
