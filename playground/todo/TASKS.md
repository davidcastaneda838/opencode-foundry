# TASKS — CLI todo app

Spec: `SPEC.md` in this folder (owner-approved before T1 starts).
Execute in order. One task at a time; run `npm test` before marking any task
done. Commit small and often inside the worktree.

- [x] **T1 — Scaffold the package** · depends-on: none — package.json (type module, engines >=20, `todo` script, deps {}, vitest ^5.1.2 only devDep), .gitignore, stub bin/todo.js (usage→stderr, exit 1); npm install + npm run todo verified
  - Files: `package.json`, `.gitignore`, empty `test/todo.test.js` placeholder skipped (no placeholder — see T3)
  - Do: create `package.json` per FR1 (`"type": "module"`, engines node >=20,
    script `todo` → `node bin/todo.js`, `dependencies: {}`, devDependency
    `vitest` only) and `.gitignore` per FR14 (`node_modules/`, `.todo.json`).
    No source files yet.
  - Acceptance: `npm install` succeeds; `npm run todo` exits 1 with usage on
    stderr (a stub `bin/todo.js` printing usage is acceptable here, replaced in T4); `cat package.json` shows no runtime deps.

- [x] **T2 — Store module (load/save)** · depends-on: T1 — lib/store.js (load: missing→[], invalid JSON→pinned throw; save: 2-space indent, trailing newline, UTF-8) + test/store.test.js, 9 tests green (vitest run test/store.test.js)
  - Files: `lib/store.js`, `test/store.test.js`
  - Do: `load(filePath)` → parsed array; missing file → `[]`; invalid JSON →
    throw with message `.todo.json is not valid JSON`; `save(filePath, tasks)`
    → pinned format (2-space indent, trailing newline, UTF-8). Unit tests with
    a temp dir per test (FR13 rules apply to any file writes).
  - Acceptance: `npx vitest run test/store.test.js` green.

- [x] **T3 — Pure task operations** · depends-on: none (can parallel T2 after T1) — lib/todo.js (addTodo/markDone/removeTodo return {tasks, task} or null→FR9; formatList with pinned ordering; echo helpers) + test/todo.test.js, 21 tests green; full suite 30 green
  - Files: `lib/todo.js`, `test/todo.test.js`
  - Do: `addTodo(tasks, text)` → returns new array with id = max+1 (else 1);
    `markDone(tasks, id)`, `removeTodo(tasks, id)` (no renumbering; unknown id
    → null/undefined result the CLI maps to the FR9 error); `formatList(tasks)`
    → pinned ordering and `[ ]/[x] N: text` lines. All synchronous, no I/O.
  - Acceptance: `npx vitest run test/todo.test.js` green — covers FR2–FR7, FR9
    logic (add echo text, empty list text, ordering, id rules).

- [x] **T4 — CLI wiring (bin/todo.js)** · depends-on: T2, T3 — bin/todo.js (dispatch to lib, pinned stdout/stderr, exitCode-based exits, FR1–FR12) + test/cli.test.js (22 child-process tests in temp cwds incl. all error paths + two-run persistence); npm test 52/52 green
  - Files: `bin/todo.js`, `test/cli.test.js`
  - Do: argv parsing + dispatch to lib, pinned stdout/stderr strings, exit
    codes 0/1 (FR1–FR12). Integration tests spawn `process.execPath` +
    `bin/todo.js` with `cwd` = fresh temp dir per test (FR13): each command's
    happy path, all FR9/FR10/FR11 error paths, persistence of `.todo.json`
    across two child-process runs.
  - Acceptance: `npm test` green (store + todo + cli suites).

- [x] **T5 — Final verification** · depends-on: T4 — fresh-install check (node_modules wiped → npm install → npm test 52/52 green); no `.todo.json` and no stray files in the repo; diff vs main is only playground/todo/**; all 12 SPEC acceptance items walked and satisfied (results handed to QA; npm `--` passthrough smoke-tested in an isolated temp dir per SPEC risks); no vitest.config.js needed
  - Files: none created; may pin a one-line `vitest.config.js` only if the
    default include glob misses `test/*.test.js` (allowed, see SPEC risks).
  - Do: fresh-checkout style check — `npm install && npm test` green from the
    worktree root; confirm no `.todo.json` and no new files in the repo after
    the run; walk the SPEC acceptance checklist and record results.
  - Acceptance: `npm test` green in a clean install; every SPEC acceptance
    checkbox either checked or explicitly flagged to QA; diff contains only
    `playground/todo/**` files.
