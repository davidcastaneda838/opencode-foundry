# Foundry — Agent Instructions

## What this repository is

Foundry will become an OpenCode plugin (id: `foundry`, npm: `opencode-foundry`) that orchestrates a three-agent software team — architect, developer, QA — to build applications from a one-paragraph idea, with the owner approving plans and merges.

Right now the repository is in **Phase 0**: there is no plugin code. The OpenCode configuration in this repo *is* the product being validated. Treat it with the same care as production code.

## Roles

| Agent | Purpose | Writes |
| --- | --- | --- |
| `architect` | Turns an idea into `SPEC.md` + `TASKS.md` | only `playground/**` |
| `developer` | Implements tasks in a worktree, keeps tests green | app code in its worktree |
| `qa` | Verifies against the spec, writes tests + `QA-REPORT.md` | tests and QA report only |

## The Phase 0 loop

1. An idea lives at `playground/<app>/IDEA.md` — nothing else exists yet.
2. The architect writes `playground/<app>/SPEC.md` and `playground/<app>/TASKS.md`.
3. **Gate:** the owner reviews and approves the plan. No code before this.
4. A worktree is created; the developer executes tasks in order, committing small and often.
5. QA verifies against the spec's acceptance criteria and writes `QA-REPORT.md`.
6. **Gate:** the owner reviews the diff and merges.

## Ground rules (all agents)

- `playground/<app>/SPEC.md` and `TASKS.md` are the single source of truth. Task status is updated only in `TASKS.md`.
- One task at a time. Focused diffs. No drive-by refactors.
- Never `git push`. Merges are owner decisions.
- Run the test suite before declaring any task done. A task without a passing test is not done.
- Do not add dependencies without an explicit one-line justification.
- Durable decisions get an ADR in `docs/decisions/` (next number, dated, status line).
- If reality contradicts the spec, stop and flag it — never silently redesign.

## Repository map

- `.opencode/agents/` — the three role definitions (Phase 0 deliverable)
- `.opencode/opencode.json` — project permission policy (supervised mode)
- `docs/scope.md` — project scope, v2 (plugin architecture)
- `docs/decisions/` — architecture decision records
- `playground/` — toy apps validating the loop
