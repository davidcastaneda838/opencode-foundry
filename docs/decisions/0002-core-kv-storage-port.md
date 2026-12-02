# ADR-0002: Core owns a KV storage port; harness storage is an adapter

**Date:** 2026-12-02
**Status:** accepted

## Context

Phase 1 stores task/project state. The plugin host offers `ctx.storage`
(durable JSON get/set/remove + scan-by-prefix), but Phase 0's architecture
discipline (ADR-0001) requires `packages/core` to stay harness-agnostic so it
is unit-testable and could drive a different session runtime (e.g. Pi) later.

## Decision

- `foundry-core` defines a minimal `KV` port (`get` / `set` / `remove` /
  `scan(prefix)`) shaped to match `ctx.storage`'s surface, plus a `MemoryKV`
  reference implementation.
- Repositories (`ProjectRepo`, `TaskRepo`) and all workflow rules live in
  core, on top of the port. The plugin passes `ctx.storage` in as the adapter.
- Key layout is canonical and stable (`project/<id>`, `project/<id>/task/<id>`,
  `index/projects`) because stored data outlives code versions.

## Consequences

+ Core tests run with zero harness (pure `MemoryKV`)
+ Swapping runtimes means writing one adapter, not reworking state logic
− `ctx.storage` pagination is hidden inside the adapter (core scans ask for
  all entries of a prefix)
− JSON-only values; larger blobs (logs) stay out of the KV by design
