# TASKS — greet CLI

Spec: `SPEC.md` in this folder (owner-approved before T1 starts).
Execute in order. One task at a time; run `npm test` before marking any task
done. Commit small and often inside the worktree.

- [x] **T1 — Scaffold package and runnable CLI skeleton** · depends-on: none — Scaffolded the ESM/Vitest package, lockfile, ignore rules, and tested missing-name CLI contract.
  - Files: `package.json`, `package-lock.json`, `.gitignore`, `bin/greet.js`,
    `test/structure.test.js`, `test/cli.test.js`
  - Do: create the FR1 package with ESM, Node >=20, `npm test`, no runtime
    dependencies, and Vitest as the only dev dependency. Add `.gitignore` and
    structure assertions. Add a minimal CLI entry point plus integration test
    for the FR6 missing-name contract; valid greeting behavior is completed in
    T2.
  - Acceptance: `npm install` succeeds; `npm test` is green;
    `node bin/greet.js` exits 1 with empty stdout and exactly
    `Usage: node bin/greet.js <name> [--formal]\n` on stderr.

- [x] **T2 — Implement formatter and valid CLI behavior** · depends-on: T1 — Added pure `formatGreeting`, strict grammar validation/dispatch in the CLI, formatter unit tests, and success-path CLI tests.
  - Files: `lib/greet.js`, `bin/greet.js`, `test/greet.test.js`,
    `test/cli.test.js`
  - Do: add pure `formatGreeting(name, formal = false)` per FR2–FR3. Replace the
    CLI skeleton with strict argv validation and dispatch per FR4–FR8, using
    `process.stdout.write`, `process.stderr.write`, and `process.exitCode` so
    streams drain. Add unit tests for both formats, the default flag, and name
    preservation; add success-path CLI tests.
  - Acceptance: `npx vitest run test/greet.test.js` and `npm test` are green;
    `node bin/greet.js Ada` prints exactly `Hello, Ada!` and exits 0;
    `node bin/greet.js Ada --formal` prints exactly `Good day, Ada.` and exits 0.

- [x] **T3 — Complete CLI error and edge-case coverage** · depends-on: T2 — Extended child-process CLI tests for every invalid family and quoted multi-word names; no implementation change was needed.
  - Files: `test/cli.test.js`; `bin/greet.js` only to fix an implementation
    defect exposed by tests (stop and flag any SPEC contradiction)
  - Do: extend child-process tests to cover exact streams and exit codes for
    missing name, `--formal` without a name, empty name, unknown option, extra
    positional argument, duplicate flag, reordered flag, and quoted multi-word
    names in both modes. Tests must spawn `process.execPath` with the absolute
    script path and no shell.
  - Acceptance: `npx vitest run test/cli.test.js` and the full `npm test` suite
    are green; every interface table row and invalid family in FR6–FR10 has an
    automated assertion.

- [x] **T4 — Clean-install and final verification** · depends-on: T3 — `npm ci && npm test` green (20/20); documented commands byte-matched the SPEC table; also committed the previously untracked `SPEC.md` found during fresh-checkout verification.
  - Files: none expected; regenerate `package-lock.json` only if dependency
    resolution changed
  - Do: simulate a fresh checkout with `npm ci`, run the complete suite, execute
    the documented success and missing-name commands, and confirm the diff is
    limited to `playground/greet/**` with no unexpected generated files
    (ignored `node_modules/` is expected).
  - Acceptance: `npm ci && npm test` passes; manual outputs and exit codes match
    the SPEC table; `git status --short` shows only intended
    `playground/greet/**` changes.
