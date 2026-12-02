# ADR-0001: OpenCode plugin architecture instead of a standalone orchestrator

**Date:** 2026-12-02
**Status:** accepted

## Context

The original plan called for a standalone Node/TS orchestrator that spawns OpenCode sessions per task, maintaining its own task store and IPC with the harness. A revision proposed building the whole thing as an OpenCode plugin that can be toggled on and off.

The V2 plugin system provides first-class primitives for everything the standalone orchestrator would have hand-built: agent registration (`ctx.agent.transform`), session driving (`ctx.session.create/prompt/switchAgent/wait`), worktree operations (`ctx.worktree.*`), permission gates (`ctx.permission.assert`), durable state (`ctx.storage`), commands (`ctx.command.transform`), VCS inspection (`ctx.vcs.*`), and TUI/GUI extension parts.

## Decision

Build Foundry as an OpenCode plugin:

- **Server part** — registers the agent team and `/foundry:*` commands, drives the workflow, enforces gates.
- **TUI part (later)** — task board in the terminal. **GUI part (later)** — Desktop panels.
- **Toggle:** per-project via `.opencode/plugins/`, or globally via the `plugins` config array; config reloads live, so off truly means off — registered agents and commands disappear with the plugin.
- All workflow logic lives in a harness-agnostic `core` package; the plugin is a thin adapter.

## Consequences

**Positive**

- No separate process, no IPC, no session-spawning plumbing
- Agents, gates, and worktrees ride OpenCode's permission and config systems natively
- Per-project opt-in without touching global configuration
- Distributable via npm; the toggle is a config line

**Negative / mitigations**

- Coupling to an evolving plugin API → mitigate: core/adapter split, pin `@opencode/plugin` versions
- Autonomy bounded by host session lifecycle → acceptable; supervised mode is the intended operating point
- Pi-SDK swap-in preserved only if `core` stays clean → enforce with Vitest on `core` alone
