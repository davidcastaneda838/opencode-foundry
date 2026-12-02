# QA-REPORT — CLI todo app (`playground/todo`)

**Date:** 2026-12-02 · **QA:** qa agent · **Build:** branch `todo-build` @ `98694fa` (T1–T5)
**Environment:** Windows 11 (win32), Node v26.14.0, npm lockfile `package-lock.json` committed, vitest ^5.1.2

**Verdict: ready.** All 12 SPEC acceptance criteria verified. 58/58 automated tests
green (4 files), fresh-install run green, no repo pollution. No defects found.
QA added 6 tests (coverage gaps + owner-pinned behavior); they are part of the
reviewed diff.

## Test additions (this QA pass)

- `test/structure.test.js` (new, 3 tests) — FR1 package shape (`type: module`,
  engines `>=20`, `todo` script, `dependencies: {}`, vitest-only devDependencies)
  and FR14 `.gitignore` content. These acceptance items previously had no
  automated assertion.
- `test/cli.test.js` (+2) — `list` on an **existing** store leaves the file
  byte-identical (FR8 "list never writes" was only covered for a missing
  store); `done` on an already-done task (owner note 2, pinned below).
- `test/todo.test.js` (+1) — unit-level `markDone` idempotency.

Suite: **58 passed / 0 failed** (`npm test`). Re-run after wiping
`node_modules` + `npm install` (fresh-clone simulation): **58 passed / 0 failed**.

## Passed — acceptance criteria → evidence

| # | Criterion (SPEC) | Evidence |
| --- | --- | --- |
| 1 | `npm run todo` (no args) → usage on stderr, exit 1 (FR1) | `test/cli.test.js` "no args" (child process: stdout empty, stderr contains `Usage:`, exit 1); manual npm run below |
| 2 | `add "Buy milk"` → `Added 1: Buy milk`, exit 0; `.todo.json` exists with task (FR2, FR8) | cli "adds a task and persists it in the pinned format" (asserts exact file bytes); manual npm run below |
| 3 | Second `add` prints `Added 2: …` (FR7) | cli "second add prints id 2 (persistence across two runs)" |
| 4 | `list` order: `[ ]` first, `[x]` after, ids ascending (FR3) | cli ordering test + unit `formatList` ordering test |
| 5 | `list` empty → `No tasks.`, exit 0 (FR4) | cli "empty store" (also asserts store file never created) + unit test |
| 6 | `done 1` flips task; file shows `"done": true` (FR5, FR8) | cli done test (parses file) + unit `markDone` |
| 7 | `rm 2` removes; id 1 untouched; next `add` does not reuse id 2 while higher ids exist (FR6, FR7) | cli rm tests (incl. `[1,2,3]` → rm 2 → add → id 4 with exact file bytes) + unit no-renumber / gap tests |
| 8 | `done 99`, `rm abc`, `add` (no text), `frobnicate` → stderr + exit 1, store unchanged (FR9, FR10, FR12) | cli: unknown id ×2 and non-numeric id ×3 (each asserts byte-identical store), add-no-text (unchanged), unknown subcommand (untouched) |
| 9 | Corrupt `.todo.json` → pinned error, exit 1 (FR11) | cli: `Error: .todo.json is not valid JSON` for `list`/`add`/`done`/`rm`, exit 1, store unchanged; unit: invalid + empty file |
| 10 | Tests spawn in temp cwd; no `.todo.json` in repo after `npm test` (FR13) | Static: every spawn uses `spawn(process.execPath, [SCRIPT, …], { cwd })` with `cwd` from `mkdtemp(tmpdir())` (`test/cli.test.js:24,30`, `test/store.test.js:19`); dynamic: recursive search of the worktree for `.todo.json` after the full suite → **none** |
| 11 | `package.json`: empty `dependencies`, only `vitest` devDependency (FR1) | `test/structure.test.js` (exact assertions) |
| 12 | Fresh clone: `npm install && npm test` green (FR15) | Manual: wiped `node_modules`, `npm install` (36 pkgs, 0 vulnerabilities), `npm test` → 58/58 |

Pinned strings are asserted twice per the SPEC design note — unit (`addedMessage`/
`doneMessage`/`removedMessage`, `formatList`, store format bytes) and end-to-end
(child process stdout/stderr/exit codes, exact store file contents).

## Manual verifications (exact commands and output)

npm `--` passthrough is documented in SPEC risks as not under automated test
(shell-dependent). QA exercised it in an **isolated temp copy** (bin+lib+package.json)
to avoid any repo writes:

```
> npm run todo -- add buy milk
> node bin/todo.js add buy milk
Added 1: buy milk          EXIT=0            (unquoted words joined with single spaces)
> npm run todo -- list
> node bin/todo.js list
[ ] 1: buy milk            EXIT=0
> npm run todo
Usage: npm run todo -- <command> [args]
… (usage)                   EXIT=1            (stderr; stdout empty)
```

Temp dir deleted afterwards; nothing written to the repository.

## Failed

None.

## Deviations & unpinned behavior (reviewed, none blocking)

1. **Non-array JSON → `Error: .todo.json does not contain a JSON array`, exit 1**
   (`lib/store.js`). Beyond FR11; **intentional defensive addition, accepted by
   the owner** (diff review note 1). Unit-tested (`test/store.test.js`).
2. **`done` on an already-done task is idempotent** — pinned as accepted
   behavior per owner note 2. Rationale for pinning rather than arguing: the
   spec's error families (FR9/FR10) are closed lists with no "already done"
   entry; the four-command surface in IDEA.md implies idempotent success; the
   echo `Done <id>: <text>` remains truthful after the command. Pinned at both
   levels: unit (`markDone` twice → same task, no mutation) and CLI (`done 1`
   twice → `Done 1: Buy milk`, exit 0, store byte-identical).
3. **Arg-validation precedence:** bad args are validated before the store is
   loaded, so `npm run todo` with no args prints usage even with a corrupt
   store (FR11 error only fires for actual commands). Defensible reading of
   "for all commands"; tested.
4. **Unpinned arg-edge choices** (all CLI-tested): non-numeric ids reuse the
   FR9 line (`Error: no task with id abc` / `1.5`) per the output-contract row
   grouping "unknown or non-numeric"; `done`/`rm` with no id arg → usage error;
   whitespace-only `add` text → usage error; stored `add` text is trimmed;
   ids parse strictly as `/^\d+$/` (so `1.0`, `0x2`, `-1` are errors).
5. **Out-of-contract store content** (valid JSON violating the data shape) —
   documented limitation, no tests pin it; SPEC only defines invalid-JSON
   handling. Observed manually:
   - UTF-8 **BOM**-prefixed store (e.g. written by Windows PowerShell
     `Set-Content -Encoding utf8`) → pinned `Error: .todo.json is not valid
     JSON`, exit 1, store unchanged (JSON.parse rejects BOM) — consistent
     with FR11's letter.
   - Entries with non-numeric ids (e.g. `{"id":"a"}`): no crash, exit 0;
     `add` echoes `Added NaN: …` and serializes `id: null`; `list` renders
     `[ ] null: …`; `done`/`rm <n>` safely report `Error: no task with id <n>`.
     Garbage in, parseable garbage out — acceptable for a toy app per SPEC
     assumptions (single user, hand-edits out of scope).

## Verdict

**ready** — every acceptance criterion has automated or recorded manual
evidence; zero failures; diff contains only `playground/todo/**` files
(implementation + QA tests + this report). Ready for owner merge review.
