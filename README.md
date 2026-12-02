# Foundry

**An OpenCode plugin that turns an idea into working software** — an architect, a developer, and a QA engineer working as a coordinated team, isolated in Git worktrees, with the owner approving plans and merges.

> **Status: Phase 0 — workflow validation (zero plugin code).**
> We prove the three-agent loop with OpenCode configuration alone before writing any plugin code. If the loop doesn't work manually, the plugin won't fix it.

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
  agents/          architect.md · developer.md · qa.md   ← Phase 0 deliverable
  opencode.json    project permission policy
docs/
  scope.md         project scope (v2, plugin architecture)
  decisions/       architecture decision records (ADRs)
playground/        toy apps used to validate the loop
```

## Roadmap

| Phase | Goal | State |
| --- | --- | --- |
| 0 | Prove the 3-agent loop with config alone | **active** |
| 1 | Minimal plugin: agents + `/foundry:*` commands + task state | planned |
| 2 | Approval gates, memory, spend caps | planned |
| 3 | TUI task board, Desktop GUI panels, parallel execution | planned |

## License

[MIT](LICENSE)
