# SPEC — greet CLI (`playground/greet`)

**Status:** draft — awaiting owner approval (Phase 0 gate)  
**Source:** `IDEA.md` in this folder. Today: 2026-12-02.

## Overview

A tiny zero-runtime-dependency Node.js CLI that prints a casual or formal
greeting for one supplied name. It is invoked directly with
`node bin/greet.js <name> [--formal]` and has deterministic stdout, stderr, and
exit-code behavior covered by Vitest.

## Goals / Non-goals

**Goals**

- Node.js 20+, plain JavaScript, ESM, **zero runtime dependencies**.
- Vitest as the **only** dev dependency; `npm test` runs the full suite.
- Exact casual and formal greeting output, including trailing newlines.
- Missing-name and other invalid invocations print usage to stderr and exit 1.
- Pure greeting logic is unit-tested; CLI streams and exit codes are tested by
  spawning the real entry point.

**Non-goals**

- No global install, npm `bin` linking, shell wrapper, or package publishing.
- No interactive input, colors, config files, localization, or `--help`.
- No multiple names, flag reordering, `--` escape syntax, or names beginning
  with `-`.
- No runtime argument-parsing library; the accepted grammar is deliberately tiny.

## Interface

### CLI grammar

```text
node bin/greet.js <name>
node bin/greet.js <name> --formal
```

- `<name>` is exactly one non-empty argv token that does not begin with `-`.
  A quoted multi-word name is one token and is preserved verbatim.
- `--formal` is optional and must appear after the name, at most once.
- Every other shape is invalid and uses the missing-name/usage error contract.

### Output contract

`\n` below denotes one trailing newline. Success writes nothing to stderr;
errors write nothing to stdout.

| Invocation | stdout | stderr | Exit code |
| --- | --- | --- | --- |
| `node bin/greet.js Ada` | `Hello, Ada!\n` | empty | 0 |
| `node bin/greet.js Ada --formal` | `Good day, Ada.\n` | empty | 0 |
| `node bin/greet.js` | empty | `Usage: node bin/greet.js <name> [--formal]\n` | 1 |
| any invalid invocation | empty | `Usage: node bin/greet.js <name> [--formal]\n` | 1 |

Invalid examples include `--formal` without a name, an empty name, an unknown
option, a second positional argument, a duplicate `--formal`, or `--formal`
before the name.

### Module API

`lib/greet.js` exports one pure synchronous function:

```text
formatGreeting(name, formal = false) -> string
```

It returns the greeting text without a trailing newline and performs no I/O.
Argument validation belongs to the CLI, not this formatter.

## Functional requirements

1. **FR1 — Package scaffold:** `package.json` is private, named `greet`, uses
   `"type": "module"`, declares `"engines": { "node": ">=20" }`, defines
   `"test": "vitest run"`, has empty `dependencies`, and has only `vitest`
   (`^5.1.2`) in `devDependencies`. A generated `package-lock.json` is committed.
2. **FR2 — Casual formatter:** `formatGreeting("Ada")` and
   `formatGreeting("Ada", false)` return exactly `Hello, Ada!`.
3. **FR3 — Formal formatter:** `formatGreeting("Ada", true)` returns exactly
   `Good day, Ada.`.
4. **FR4 — Casual CLI:** `node bin/greet.js Ada` writes exactly
   `Hello, Ada!\n` to stdout, nothing to stderr, and exits 0.
5. **FR5 — Formal CLI:** `node bin/greet.js Ada --formal` writes exactly
   `Good day, Ada.\n` to stdout, nothing to stderr, and exits 0.
6. **FR6 — Missing name:** `node bin/greet.js` writes exactly the pinned usage
   line to stderr, nothing to stdout, and exits 1.
7. **FR7 — Invalid arguments:** every invocation outside the two valid grammar
   forms follows the same usage/stderr/exit-1 contract as FR6.
8. **FR8 — Name handling:** a quoted multi-word name is emitted unchanged in
   the selected greeting format; an empty name is invalid.
9. **FR9 — Unit coverage:** Vitest unit tests assert both formatter outputs,
   the default/formal flag behavior, and name preservation. The missing-name
   error is covered at CLI level in FR10 because stderr and exit codes are
   process-level behavior.
10. **FR10 — CLI coverage:** Vitest integration tests spawn
    `process.execPath` with the absolute path to `bin/greet.js`, assert exact
    stdout/stderr and exit codes for both success cases, the missing-name case,
    and each invalid-argument family, and do not invoke a shell.
11. **FR11 — Repository hygiene:** `.gitignore` contains `node_modules/`; tests
    create no runtime artifacts in the repository.
12. **FR12 — Clean install:** from a fresh checkout, `npm ci` followed by
    `npm test` succeeds without additional setup.

## Project layout

```text
playground/greet/
├── IDEA.md
├── SPEC.md
├── TASKS.md
├── package.json
├── package-lock.json
├── .gitignore
├── bin/
│   └── greet.js          # argv validation, formatter call, streams, exit code
├── lib/
│   └── greet.js          # pure formatGreeting(name, formal)
└── test/
    ├── structure.test.js # package and ignore-file assertions
    ├── greet.test.js     # formatter unit tests
    └── cli.test.js       # child-process integration tests
```

Design decisions:

- **ESM** matches the existing playground app and Node 20 norms. *Alternative
  considered:* CommonJS — rejected for consistency with `playground/todo`.
- **Pure formatter plus thin CLI** keeps string rules fast to unit-test and
  stream/exit behavior visible end-to-end. *Alternative considered:* one file
  with subprocess-only tests — rejected because failures would not localize
  cleanly and there would be no true unit boundary.
- **Manual parsing** is sufficient for two accepted shapes and preserves the
  zero-runtime-dependency requirement. *Alternative considered:* a general CLI
  framework — rejected as unnecessary weight.
- **Child-process integration tests** use `process.execPath` and an absolute
  script path, avoiding Windows `.cmd` and shell-quoting issues. *Alternative
  considered:* importing the CLI into tests — rejected because process streams
  and exit behavior would not be exercised.

## Acceptance criteria (QA checklist)

- [ ] `package.json` satisfies FR1, `.gitignore` ignores `node_modules/`, and a lockfile exists (FR1, FR11).
- [ ] `node bin/greet.js Ada` → exact stdout `Hello, Ada!\n`, empty stderr, exit 0 (FR4).
- [ ] `node bin/greet.js Ada --formal` → exact stdout `Good day, Ada.\n`, empty stderr, exit 0 (FR5).
- [ ] `node bin/greet.js` → empty stdout, exact pinned usage on stderr, exit 1 (FR6).
- [ ] Missing name with `--formal`, empty name, unknown option, extra positional argument, duplicate flag, and reordered flag all produce the FR6 error contract (FR7, FR8).
- [ ] `node bin/greet.js "Ada Lovelace"` and the formal variant preserve the full quoted name (FR8).
- [ ] Formatter unit tests cover casual, formal, default flag, and name preservation (FR2, FR3, FR9).
- [ ] CLI tests use `process.execPath` without a shell and assert exact streams plus exit codes for every interface row and invalid family (FR10).
- [ ] `npm ci && npm test` passes from a clean install (FR12).
- [ ] After `npm test`, no unexpected generated files appear under `playground/greet` (ignored `node_modules/` is expected) (FR11).

## Risks & assumptions

- **Vitest resolution:** `^5.1.2` follows the existing playground precedent;
  the committed lockfile pins the tested transitive graph. If a future Vitest
  release changes Node support, stop and flag the conflict with Node 20+.
- **Strict grammar:** flag reordering and dash-prefixed names are intentionally
  invalid; this keeps the interface exactly aligned with `IDEA.md`.
- **Cross-platform tests:** direct child-process spawning avoids shell
  differences, but QA should still run on the repository's Windows environment.
- **No runtime I/O:** the app only writes process streams, so integration tests
  need no temporary working directory or cleanup fixture.
