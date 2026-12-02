# TASKS — repeat CLI

Spec: `SPEC.md` in this folder (owner-approved before T1 starts).
Execute in order. One task at a time; run `npm test` before marking any task
done. Commit small and often inside the worktree.

- [x] **T1 — Scaffold package and runnable CLI skeleton** · depends-on: none — Scaffolded the ESM/Vitest package with generated lockfile and ignore rules; structure tests and the zero-argument missing-args CLI contract pass.
  - Files: `package.json`, `package-lock.json`, `.gitignore`,
    `bin/repeat.js`, `test/structure.test.js`, `test/cli.test.js`
  - Do: create the FR1 package with ESM, Node >=20, `npm test`, no runtime
    dependencies, and Vitest as the only dev dependency. Add `.gitignore` and
    structure assertions. Add a minimal CLI entry point plus an integration
    test for the zero-argument missing-args contract; repeat behavior is
    completed in T2.
  - Acceptance: `npm install` succeeds; `npm test` is green;
    `node bin/repeat.js` exits 1 with empty stdout and exactly
    `Usage: node bin/repeat.js <text> <count> [--sep <s>]\n` on stderr.

- [x] **T2 — Implement join logic and valid CLI behavior** · depends-on: T1 — Added pure `joinRepeats` with separators only between copies, strict grammar validation/dispatch in the CLI, unit tests, and success-path CLI tests including `--sep ""`.
  - Files: `lib/repeat.js`, `bin/repeat.js`, `test/repeat.test.js`,
    `test/cli.test.js`
  - Do: add pure `joinRepeats(text, count, separator = "")` per FR2–FR4.
    Replace the CLI skeleton with strict argv validation and dispatch per
    FR5–FR8, using `process.stdout.write`, `process.stderr.write`, and
    `process.exitCode` so streams drain. Add unit tests for the default
    separator, explicit separator, empty-string separator, single copy, and
    multi-word text preservation; add success-path CLI tests for both
    documented commands and `--sep ""`.
  - Acceptance: `npx vitest run test/repeat.test.js` and `npm test` are green;
    `node bin/repeat.js ab 3` prints exactly `ababab` and exits 0;
    `node bin/repeat.js ab 3 --sep -` prints exactly `ab-ab-ab` and exits 0.

- [x] **T3 — Complete CLI error and edge-case coverage** · depends-on: T2 — Extended child-process tests for every invalid family, quoted multi-word text with a separator, and leading-zero counts; no implementation change was needed.
  - Files: `test/cli.test.js`; `bin/repeat.js` only to fix an implementation
    defect exposed by tests (stop and flag any SPEC contradiction)
  - Do: extend child-process tests to cover exact streams and exit codes for
    every invalid family: zero args, one positional, extra positional, count
    `0` / non-digit / decimal / scientific / dash-prefixed, empty text,
    unknown option, `--sep` without a value, duplicate `--sep`, `--sep`
    before the positionals, and quoted multi-word text with a separator.
    Tests must spawn `process.execPath` with the absolute script path and no
    shell.
  - Acceptance: `npx vitest run test/cli.test.js` and the full `npm test`
    suite are green; every interface table row and invalid family in FR5–FR10
    has an automated assertion.

- [x] **T4 — Clean-install and final verification** · depends-on: T3 — `npm ci && npm test` green (33/33); both success commands and two invalid families byte-matched the SPEC table; no unexpected generated files, lockfile unchanged.
  - Files: none expected; regenerate `package-lock.json` only if dependency
    resolution changed
  - Do: simulate a fresh checkout with `npm ci`, run the complete suite,
    execute the documented success and invalid commands, and confirm the diff
    is limited to `playground/repeat/**` with no unexpected generated files
    (ignored `node_modules/` is expected).
  - Acceptance: `npm ci && npm test` passes; manual outputs and exit codes
    match the SPEC table; `git status --short` shows only intended
    `playground/repeat/**` changes.
