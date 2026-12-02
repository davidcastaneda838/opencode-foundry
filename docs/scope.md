# Foundry — Project Scope (v2)

**Status:** Phase 0 complete (2026-12-02) — loop validated; Phase 1 in progress (greet loop closed end-to-end; worktree isolation = increment 2, see `docs/increments.md`)
**Date:** 2026-12-02 (v2 — plugin architecture revision)
**Origin:** [ChatGPT conversation](https://chatgpt.com/share/6b101c96-500c-83e9-a19c-8fbb5b6c3efb), reviewed and re-scoped with OpenCode. A copy lives in the author's Obsidian vault.

The original "AI Foundry" spec (10 agents, 12 modules, dashboard, Postgres/Redis) is the long-term north star. This scope is the lean path to the same end state: grow a proven core instead of building the cathedral first.

## 1. Core thesis

Do not build a platform that reimplements a coding harness — and do not build a separate orchestrator beside it. Build Foundry **as an OpenCode plugin**: it registers the agent team, drives sessions, and enforces gates through OpenCode's own APIs, and vanishes when toggled off.

| Capability | Provided by |
| --- | --- |
| Agent execution, tools, model access | OpenCode |
| Agent workforce (architect/dev/qa) | plugin → `ctx.agent.transform` (registered only while plugin is loaded) |
| Driving the loop | plugin → `ctx.session.create / prompt / switchAgent / wait` |
| Per-task isolation | plugin → `ctx.worktree.create / remove / list` |
| Approval gates | plugin → `ctx.permission.assert` + hooks |
| Task state | plugin → `ctx.storage` (durable JSON; SQLite only if outgrown) |
| Spend tracking | `ctx.session.generate` token/cost results + event stream |
| Result collection | `ctx.vcs.status / diff` |
| Commands | plugin → `ctx.command.transform` (`/foundry:*`) |
| Task board | plugin TUI part (terminal), GUI part (Desktop) — later |

Toggle mechanics: auto-load from a project's `.opencode/plugins/` (per-project opt-in) or the `plugins` array in `opencode.json(c)` (global). Config changes apply live without restart.

## 2. Architecture

```
packages/core      ← pure TS: task model, workflow state machine, memory
                     conventions. No OpenCode imports. Vitest-tested.
packages/plugin    ← thin adapter: registers agents/commands/hooks, drives
                     sessions, maps tasks → worktrees. Disposable.
```

**The one discipline that matters:** all logic lives in `core`; the plugin is an adapter. The V2 plugin API is new and evolving — if it shifts, rewrite the shim, not the state machine. This also keeps a Pi-SDK swap-in possible later, since `core` could drive any session runtime.

## 3. Phases

### Phase 0 — Workflow validation (zero code) — ACTIVE

Prove the three-agent loop with OpenCode configuration alone.

**Deliverables:** this repository's `.opencode/agents/` (architect, developer, qa), `.opencode/opencode.json` permission policy, `AGENTS.md`, `playground/` with a toy idea.

**Acceptance:**
- MET 2026-12-02 — full loop completed on the CLI todo app: architect spec → owner plan gate → worktree build (T1–T5) → QA verification (58/58 tests, 6 coverage gaps closed by QA) → owner merge gate; merged to `main` at `c4d8dfc` (evidence: `playground/todo/QA-REPORT.md`)
- MET 2026-12-02 — changes landed via worktree + review; no agent overwrote another's work

### Phase 1 — Minimal plugin

Register the three agents + `/foundry:new|plan|run|status` commands; task state in `ctx.storage`; drive the loop via `ctx.session.*` in per-task worktrees.

**Status (2026-12-02):** loop machinery MET on `playground/greet` — end-to-end via plugin commands, and crash-resume proven (wedge → interrupt → settle → `/foundry-reset` → rerun). Four plugin defects found and fixed during validation (see `docs/increments.md`). Worktree isolation pending — increment 2 completes this phase.

**Acceptance:** orchestrating the toy build from a spec file works end-to-end via plugin commands; a crashed run resumes from task state.

### Phase 2 — Gates, memory, spend

Approval checkpoints via `permission.assert`; decision-log memory files agents must read/update; token/cost tracking per task with spend caps that halt the loop; project registry for multiple concurrent projects.

**Acceptance:** no implementation starts without owner approval; cost per task visible; caps stop execution safely.

### Phase 3 — Hardening & surfaces

Parallel sessions across worktrees; security pass + audit log; TUI task board, then Desktop GUI panels — a web dashboard only if those genuinely aren't enough.

## 4. First milestone (definition of success)

The three-agent team builds a small but real application from a one-paragraph spec: plan approved by the owner, code developed in worktrees, tests passing, PR-ready summary produced — with minimal human intervention beyond the gates.

## 5. Open decisions

| Decision | Status |
| --- | --- |
| Architecture: OpenCode plugin vs standalone orchestrator | **Resolved:** plugin (ADR-0001) |
| Plugin name | **Resolved:** Foundry (id `foundry`, npm `opencode-foundry`) |
| Model per role | **Partially resolved:** single `model` plugin option pins all spawned sessions (`1a4ba24`); per-role split queued (increment 3, `docs/increments.md`) |
| WSL2 vs native Windows for long autonomous runs | Open — recommend WSL2 when Docker enters the picture |
| npm publish timing | Open — after Phase 1 |

## 6. Explicitly deferred from the original spec

| Original item | Why deferred |
| --- | --- |
| 10-role agent org chart | Roles are prompts, not services; start with 3 |
| Standalone orchestrator service | Replaced by the plugin architecture |
| Redis + BullMQ | Task table + in-process loop is enough |
| PostgreSQL | `ctx.storage` first; only if genuinely outgrown |
| Next.js dashboard | TUI part first, GUI part second |
| Docker execution isolation | Worktrees + permission rules first; Docker when running untrusted code |

## 7. Risks

- **Plugin API evolution** — the V2 plugin system is new; pin versions, keep `core` harness-agnostic
- **Orchestrator complexity creep** — keep the loop dumb as long as possible
- **Agent quality variance** — QA gate + owner approval are the controls
- **Cost burn on retries** — per-task limits and global caps (Phase 2)
- **Spec drift between agents** — single source of truth files, referenced by every agent
