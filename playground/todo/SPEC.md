# SPEC — CLI todo app (`playground/todo`)

**Status:** draft — awaiting owner approval (Phase 0 gate)
**Source:** `IDEA.md` in this folder. Today: 2026-12-02.

## Overview

A zero-dependency Node.js command-line todo list, invoked as an npm script
(`npm run todo -- <command>`). Tasks persist as a JSON array in `.todo.json`
in the current working directory. Every command and the persistence behavior
is covered by Vitest tests.

## Goals / Non-goals

**Goals**

- Four commands: `add`, `list`, `done`, `rm` — exactly as in `IDEA.md`.
- Durable JSON storage in the working directory, human-inspectable.
- 100% of commands covered by automated tests; deterministic output.
- Node 20+ ESM, **zero runtime dependencies**, Vitest as the **only** dev
  dependency (this rules out TypeScript, tsx, eslint — plain JavaScript only).

**Non-goals**

- No `edit`, `undone`, priorities, due dates, tags, or search.
- No global install / `bin` linking; npm script only.
- No file locking or multi-process safety (single user, single shell).
- No color output, no interactive prompts, no config file.

## Interface

Invocation (from the app root):

```
npm run todo -- add "Buy milk"
npm run todo -- list
npm run todo -- done 1
npm run todo -- rm 2
```

### Output contract (pinned — tests assert these exact strings)

| Command | stdout on success | Exit |
| --- | --- | --- |
| `add <text…>` | `Added 1: Buy milk` | 0 |
| `list` (empty) | `No tasks.` | 0 |
| `list` (per task) | `[ ] 1: Buy milk` / `[x] 2: Walk dog` | 0 |
| `done <id>` | `Done 1: Buy milk` | 0 |
| `rm <id>` | `Removed 1: Buy milk` | 0 |
| no args / unknown subcommand | usage text on **stderr** | 1 |
| `done`/`rm` with unknown or non-numeric id | `Error: no task with id 9` on **stderr** | 1 |
| `add` with no text | usage text on **stderr** | 1 |
| corrupt `.todo.json` | `Error: .todo.json is not valid JSON` on **stderr** | 1 |

- `list` ordering: incomplete first, then done; within each group by id ascending.
- `add` accepts multiple words: unquoted args are joined with single spaces
  (`todo -- add buy milk` → text `buy milk`).

### Data shape (`.todo.json`, in `process.cwd()`)

```json
[
  { "id": 1, "text": "Buy milk", "done": false },
  { "id": 2, "text": "Walk dog", "done": true }
]
```

- UTF-8, 2-space indent, trailing newline (stable diffs).
- Created on first mutating command if absent.
- Ids: next id = max(existing ids) + 1, else 1. Ids are never renumbered by
  `rm`; the next id can therefore repeat a previously-removed id only after
  every higher id is gone (accepted for a toy app; tests pin this rule).

## Functional requirements

1. **FR1 — Scaffold & invocation:** the app root has `package.json` with
   `"type": "module"`, `"engines": { "node": ">=20" }`, an npm script `todo`
   → `node bin/todo.js`, `"dependencies": {}`, and Vitest as the only
   devDependency. `npm run todo` with no args prints usage to stderr, exit 1.
2. **FR2 — add:** `add <text…>` appends `{ id, text, done: false }`, prints
   `Added <id>: <text>`, persists.
3. **FR3 — list:** prints tasks in the pinned format and order; exit 0.
4. **FR4 — list empty:** prints `No tasks.`, exit 0.
5. **FR5 — done:** marks the task done, prints `Done <id>: <text>`, persists.
   `list` afterwards shows it as `[x]` after all `[ ]` entries.
6. **FR6 — rm:** removes the task, prints `Removed <id>: <text>`, persists;
   other tasks keep their ids.
7. **FR7 — id assignment:** first task gets id 1; each new add gets
   max+1 regardless of gaps (spec section above).
8. **FR8 — persistence:** every mutating command writes `.todo.json` in the
   current working directory in the pinned format; `list` never writes.
9. **FR9 — unknown id:** `done`/`rm` with an id that does not exist → stderr
   error `Error: no task with id <id>`, exit 1, store unchanged.
10. **FR10 — bad args:** non-numeric id, missing `add` text, unknown
    subcommand, or no args → stderr message, exit 1, store unchanged.
11. **FR11 — corrupt store:** `.todo.json` containing invalid JSON → stderr
    `Error: .todo.json is not valid JSON`, exit 1, for all commands.
12. **FR12 — exit codes:** 0 on success, 1 on any error above.
13. **FR13 — test isolation:** integration tests spawn the CLI as a child
    process (`process.execPath` + `bin/todo.js`) with `cwd` set to a fresh
    temp directory per test — never the repo. No test may write `.todo.json`
    into the repository.
14. **FR14 — repo hygiene:** `playground/todo/.gitignore` ignores
    `.todo.json` and `node_modules/`.
15. **FR15 — clean install:** from a fresh clone, `npm install` then
    `npm test` passes with no other setup steps.

## Project layout

```
playground/todo/
├── IDEA.md            (exists)
├── SPEC.md            (this file)
├── TASKS.md           (task list)
├── package.json       (FR1)
├── .gitignore         (FR14)
├── bin/
│   └── todo.js        (argv parse, dispatch, print, exit codes)
├── lib/
│   ├── store.js       (load/save .todo.json; missing → [], invalid → throw)
│   └── todo.js        (pure ops: addTodo, markDone, removeTodo, formatList;
│                       synchronous, no I/O — unit-testable in isolation)
└── test/
    ├── todo.test.js   (unit tests over lib/ — pure, fast)
    └── cli.test.js    (integration tests — child process in temp cwd, FR13)
```

Design note: logic/IO are split so every command rule (FR2–FR11) is asserted
twice — pure unit tests on `lib/`, plus child-process tests asserting the
pinned stdout/stderr strings and exit codes end-to-end.
*Alternative considered:* one file with only child-process tests — rejected;
slower, and failures wouldn't localize to logic vs wiring.

## Acceptance criteria (QA checklist)

- [ ] `npm run todo` (no args) → usage on stderr, exit 1 (FR1)
- [ ] `npm run todo -- add "Buy milk"` → `Added 1: Buy milk`, exit 0; `.todo.json` exists with the task (FR2, FR8)
- [ ] Second `add` prints `Added 2: …` (FR7)
- [ ] `list` shows `[ ]` tasks first, `[x]` after, ids ascending (FR3)
- [ ] `list` on empty store prints `No tasks.`, exit 0 (FR4)
- [ ] `done 1` flips the task; file shows `"done": true` (FR5, FR8)
- [ ] `rm 2` removes it; id 1 untouched; next `add` does not reuse id 2 while 2 < 3 exists (FR6, FR7)
- [ ] `done 99`, `rm abc`, `add` (no text), `frobnicate` → stderr + exit 1, store unchanged (FR9, FR10, FR12)
- [ ] Corrupted `.todo.json` → pinned error, exit 1 (FR11)
- [ ] All tests spawn in temp cwd; no `.todo.json` created in the repo after `npm test` (FR13)
- [ ] `package.json` has empty `dependencies` and only `vitest` in devDependencies (FR1)
- [ ] Fresh clone: `npm install && npm test` green (FR15)

## Risks & assumptions

- **Windows (this dev machine):** integration tests use `process.execPath`
  with the script path instead of npm shims/`.cmd` wrappers — avoids
  PATHEXT/shell quoting issues; `npm run todo -- add "two words"` passthrough
  is documented but not itself under test (shell-dependent).
- **Vitest version:** latest stable, `^`-pinned. If the default test include
  glob changes across majors, add a one-line `vitest.config.js` (allowed as
  part of the Vitest devDependency).
- **Assumption:** single-user, single-shell usage; no concurrent writers to
  `.todo.json` (non-goal above).
- **Assumption:** `list` reads the file fresh each run — no caching needed.
