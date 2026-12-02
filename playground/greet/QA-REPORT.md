# QA-REPORT — greet CLI (`playground/greet`)

**Date:** 2026-12-02
**Spec:** `SPEC.md` (owner-approved, tracked at `f9cea57`)
**Build:** T1–T4 complete (4/4 tasks); reviewed task-by-task by the owner's session
**Verified on:** Windows (win32), Node via `process.execPath`, Vitest 5.1.2
**Re-verified:** second pass on 2026-12-02 — suite re-run (20/20) and manual
byte-checks extended to cover **every** invalid family and both multi-word
modes directly (previously suite-covered only)

## Verdict

**ready** — every acceptance criterion in the SPEC's QA checklist is verified
passing with byte-exact evidence. One process deviation noted (below); no
behavioral deviations from the spec.

## Passed

Evidence: `npm ci` + `npm test` re-run by QA on 2026-12-02 — 20/20 tests green
across 3 files (structure 4, formatter 4, CLI 12); plus direct `spawnSync`
byte-checks of the pinned table, recorded as JSON (`status`/`stdout`/`stderr`).

| # | Acceptance criterion | Evidence |
| --- | --- | --- |
| 1 | FR1/FR11: package.json shape, `.gitignore` ignores `node_modules/`, lockfile exists | `test/structure.test.js` (4 assertions); root `npm ci` → 36 packages, 0 vulnerabilities; `.gitignore:1` = `node_modules/` |
| 2 | FR4: `Ada` → stdout `Hello, Ada!\n`, empty stderr, exit 0 | Manual byte-check: `{"status":0,"stdout":"Hello, Ada!\n","stderr":""}`; `test/cli.test.js:16` |
| 3 | FR5: `Ada --formal` → stdout `Good day, Ada.\n`, empty stderr, exit 0 | Manual byte-check: `{"status":0,"stdout":"Good day, Ada.\n","stderr":""}`; `test/cli.test.js:25` |
| 4 | FR6: no args → empty stdout, exact usage on stderr, exit 1 | Manual byte-check: `{"status":1,"stdout":"","stderr":"Usage: node bin/greet.js <name> [--formal]\n"}`; `test/cli.test.js:36` |
| 5 | FR7/FR8: all invalid families hit the FR6 contract | `it.each` table at `test/cli.test.js:48` covers `--formal` alone, empty name, unknown option, extra positional, duplicate flag, reordered flag, dash-prefixed name — re-verification byte-checked all seven manually, each `{"status":1,"stdout":"","stderr":"Usage: node bin/greet.js <name> [--formal]\n"}` |
| 6 | FR8: quoted multi-word name preserved in both modes | `test/cli.test.js:69` (casual + formal, exact bytes); both modes manually byte-checked: `"Hello, Ada Lovelace!\n"` and `"Good day, Ada Lovelace.\n"`, exit 0 |
| 7 | FR2/FR3/FR9: formatter unit coverage (casual, formal, default flag, name preservation) | `test/greet.test.js` — 4 tests with real assertions (assertion-free T2 shells were found in review and filled at `dca3cf5`) |
| 8 | FR10: CLI tests spawn `process.execPath`, absolute path, `shell: false`, exact streams + codes for every row/family | `runCli` helper at `test/cli.test.js:8`; audited file-wide — no `shell` option anywhere, all 12 CLI tests assert `error`/`status`/`stdout`/`stderr` |
| 9 | FR12: `npm ci && npm test` from a clean install | Re-run by QA: ci succeeded (0 vulnerabilities), suite 20/20 (T4 first demonstrated it at `0a54eac`) |
| 10 | FR11: no unexpected generated files after `npm test` | `git status --short` after full run: only the owner's pre-existing `.opencode/opencode.json` edit; nothing under `playground/greet/**` |

## Failed

None.

## Deviations

- **None behavioral.** The strict-grammar invalid families (unknown option,
  duplicate/reordered flag, dash-prefixed names) exceed `IDEA.md`'s literal
  ask but are explicitly specified in the owner-approved SPEC (FR7/FR8), so
  they are spec-compliant, not deviations.
- **Process (not app):** `TASKS.md`'s header says "commit small and often
  inside the worktree", but this plugin increment runs sessions in the
  project location (no per-task worktrees until increment 2). Developers
  committed in-place correctly throughout; the wording is stale, not the
  behavior.
- **Process (not app):** T2 was briefly settled with assertion-free unit
  tests (caught in owner-session review, fixed at `dca3cf5`), and the first
  T3 attempt wedged on a free-tier default model and was interrupted
  (recovered via `/foundry-reset` after `1a4ba24`). Both are Foundry-plugin
  findings, not greet defects; the final tree is unaffected.

## Merge notes for the owner

- Scope of the diff: everything is `playground/greet/**` plus two plugin
  fixes (`ac5676e`, `1a4ba24`) and repo docs; nothing outside was touched.
- Nothing pushed; merge is yours (gate 2). Record it with
  `/foundry-approve greet`.
