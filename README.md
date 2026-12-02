# Foundry

**An OpenCode plugin that turns an idea into working software** — an architect, a developer, and a QA engineer working as a coordinated team, isolated in Git worktrees, with the owner approving plans and merges.

> **Status: Phase 0 complete (2026-12-02).** The three-agent loop was validated end-to-end on `playground/todo`: architect spec → owner plan gate → worktree build (T1–T5) → QA verification (58/58 tests, 6 coverage gaps closed) → owner merge gate (`c4d8dfc`). Evidence: `playground/todo/QA-REPORT.md`. Phase 1 — the minimal plugin — is next.

## The idea

Foundry is built *inside* OpenCode rather than beside it. The plugin (planned: id `foundry`, npm `opencode-foundry`) registers the agent team, drives sessions per task, creates worktrees, and enforces approval gates — all through OpenCode's plugin APIs, and it disappears completely when toggled off.

What Foundry deliberately does **not** do:

- No reimplemented harness — OpenCode already is one
- No simulated org chart — three roles, defined as prompts, not services
- No database, queue, or dashboard until the loop is proven and boring

## Phase 0: the loop, by hand

From the repository root:

1. `opencode`
2. Switch to the **architect** agent, point it at an idea file (see `playground/todo/IDEA.md`)
3. Architect produces `SPEC.md` + `TASKS.md` — **owner reviews and approves** ← gate
4. Create a worktree; switch to **developer**; it executes tasks in order
5. Switch to **qa**; it verifies against the spec's acceptance criteria
6. **Owner reviews the diff and merges** ← gate

Permission prompts during the loop are the supervised mode working as designed.

## Repository layout

```
.opencode/
  agents/          architect.md · developer.md · qa.md   ← Phase 0 deliverable (manual-mode fallback)
  opencode.json    project permission policy + plugin registration
docs/
  scope.md         project scope (v2, plugin architecture)
  decisions/       architecture decision records (ADRs)
packages/
  core/            foundry-core — task model, state machines, KV port (no harness imports)
  plugin/          opencode-foundry — the OpenCode plugin (thin adapter)
playground/        toy apps used to validate the loop
```

## Roadmap

| Phase | Goal | State |
| --- | --- | --- |
| 0 | Prove the 3-agent loop with config alone | **done** |
| 1 | Minimal plugin: agents + `/foundry:*` commands + task state | planned |
| 2 | Approval gates, memory, spend caps | planned |
| 3 | TUI task board, Desktop GUI panels, parallel execution | planned |

## License

[MIT](LICENSE)
