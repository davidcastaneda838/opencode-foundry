# Playground

Toy applications used to validate the Foundry loop (Phase 0). Each app folder starts with only an `IDEA.md`; everything else is produced by the agents.

## Running the Phase 0 loop

From the repository root:

1. Start `opencode`.
2. Switch to the **architect** agent and point it at `playground/todo/IDEA.md`. It writes `SPEC.md` and `TASKS.md` in that folder.
3. **Gate:** review the spec. Edit it or approve it. No code exists before this.
4. Create a worktree for the build so the developer works in isolation.
5. Switch to the **developer** agent in the worktree and have it execute `TASKS.md` top to bottom.
6. Switch to the **qa** agent; it writes tests and `QA-REPORT.md` with a `ready` / `not ready` verdict.
7. **Gate:** review the diff and the QA verdict, then merge the worktree yourself.

Permission prompts during the loop (shell commands, etc.) are the supervised permission policy in `.opencode/opencode.json` working as designed — approve what's reasonable, reject what isn't.

## What success looks like

The loop completes with the owner making exactly two decisions (approve plan, approve merge) and the app passing its own acceptance criteria.
