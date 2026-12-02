# SPEC — repeat CLI (`playground/repeat`)

**Status:** approved — Phase 0 gate passed (owner approval, 2026-12-02)  
**Source:** `IDEA.md` in this folder. Today: 2026-12-02.

## Overview

A tiny zero-runtime-dependency Node.js CLI that prints one text token repeated
N times, joined by an optional separator. It is invoked directly with
`node bin/repeat.js <text> <count> [--sep <s>]` and has deterministic stdout,
stderr, and exit-code behavior covered by Vitest.

## Goals / Non-goals

**Goals**

- Node.js 20+, plain JavaScript, ESM, **zero runtime dependencies**.
- Vitest as the **only** dev dependency; `npm test` runs the full suite.
- Exact repeat output including one trailing newline; default separator is the
  empty string (plain concatenation).
- Missing or invalid arguments print a pinned usage line to stderr and exit 1.
- Pure join logic is unit-tested; CLI streams and exit codes are tested by
  spawning the real entry point.

**Non-goals**

- No global install, npm `bin` linking, shell wrapper, or package publishing.
- No `--help`, colors, config files, interactive input, or localization.
- No options other than `--sep`; no flag reordering, no `--` escape syntax, no
  `--sep=value` syntax, no dash-prefixed text tokens.
- No upper bound on `<count>` and no streaming output: the full result string
  is built first and written once (memory use for absurd counts is the
  caller's problem).

## Interface

### CLI grammar

```text
node bin/repeat.js <text> <count>
node bin/repeat.js <text> <count> --sep <s>
```

- `<text>` is exactly one non-empty argv token that does not begin with `-`.
  A quoted multi-word text is one token and is preserved verbatim.
- `<count>` is exactly one token consisting only of ASCII digits `0-9` whose
  value is ≥ 1. `0`, `abc`, `3.5`, `1e3`, and an empty token are invalid.
  Leading zeros are accepted (`03` means 3, `007` means 7).
- `--sep <s>` is optional, may appear **only after both positional tokens**,
  and at most once. `<s>` is the next token taken verbatim: it may start with
  `-` (the documented example `--sep -` requires this) and may be the empty
  string (equivalent to the default separator).
- Every other shape is invalid and uses the usage/error contract below.

### Output contract

`\n` below denotes one trailing newline. Success writes nothing to stderr;
errors write nothing to stdout.

| Invocation | stdout | stderr | Exit code |
| --- | --- | --- | --- |
| `node bin/repeat.js ab 3` | `ababab\n` | empty | 0 |
| `node bin/repeat.js ab 3 --sep -` | `ab-ab-ab\n` | empty | 0 |
| any invalid invocation | empty | `Usage: node bin/repeat.js <text> <count> [--sep <s>]\n` | 1 |

Invalid examples include: zero arguments; only one positional; three or more
positional tokens; a `<count>` that is not a digits-only token ≥ 1; an empty
text token; an unknown option (`--help`, `-x`, a dash-prefixed text);
`--sep` without a value; a duplicate `--sep`; `--sep` before the positionals;
or leftover tokens after `--sep <s>`.

Separator copies appear only **between** copies:
`node bin/repeat.js ab 1 --sep -` prints `ab\n`, not `-ab` or `ab-`.

### Module API

`lib/repeat.js` exports one pure synchronous function:

```text
joinRepeats(text, count, separator = "") -> string
```

It returns the repeated text without a trailing newline and performs no I/O.
Argument validation belongs to the CLI, not to this function.

## Functional requirements

1. **FR1 — Package scaffold:** `package.json` is private, named `repeat`,
   uses `"type": "module"`, declares `"engines": { "node": ">=20" }`, defines
   `"test": "vitest run"`, has empty `dependencies`, and has only `vitest`
   (`^5.1.2`) in `devDependencies`. A generated `package-lock.json` is
   committed.
2. **FR2 — Default separator:** `joinRepeats("ab", 3)` and
   `joinRepeats("ab", 3, "")` return exactly `ababab`.
3. **FR3 — Explicit separator:** `joinRepeats("ab", 3, "-")` returns exactly
   `ab-ab-ab`.
4. **FR4 — Single copy:** `joinRepeats("ab", 1, "-")` returns exactly `ab` —
   the separator is never prefixed or suffixed.
5. **FR5 — Default CLI:** `node bin/repeat.js ab 3` writes exactly `ababab\n`
   to stdout, nothing to stderr, and exits 0.
6. **FR6 — Separator CLI:** `node bin/repeat.js ab 3 --sep -` writes exactly
   `ab-ab-ab\n` to stdout, nothing to stderr, and exits 0.
7. **FR7 — Text preservation:** a quoted multi-word text is emitted unchanged:
   `node bin/repeat.js "a b" 2 --sep -` writes exactly `a b-a b\n` to stdout
   and exits 0. An empty text token is invalid.
8. **FR8 — Missing/invalid arguments:** every invocation outside the two
   valid grammar forms writes exactly the pinned usage line to stderr, nothing
   to stdout, and exits 1.
9. **FR9 — Unit coverage:** Vitest unit tests assert the join logic: default
   separator, explicit separator, empty-string separator, single copy (no
   separator padding), and multi-word text preservation. Argument validation
   is covered at CLI level in FR10 because stderr content and exit codes are
   process-level behavior.
10. **FR10 — CLI coverage:** Vitest integration tests spawn
    `process.execPath` with the absolute path to `bin/repeat.js`, assert exact
    stdout/stderr and exit codes for both success cases, the zero-argument
    missing-args case, and each invalid family listed under the output
    contract, and do not invoke a shell.
11. **FR11 — Repository hygiene:** `.gitignore` contains `node_modules/`;
    tests create no runtime artifacts in the repository.
12. **FR12 — Clean install:** from a fresh checkout, `npm ci` followed by
    `npm test` succeeds without additional setup.

## Project layout

```text
playground/repeat/
├── IDEA.md
├── SPEC.md
├── TASKS.md
├── package.json
├── package-lock.json
├── .gitignore
├── bin/
│   └── repeat.js          # argv validation, join call, streams, exit code
├── lib/
│   └── repeat.js          # pure joinRepeats(text, count, separator)
└── test/
    ├── structure.test.js # package and ignore-file assertions
    ├── repeat.test.js    # joinRepeats unit tests
    └── cli.test.js       # child-process integration tests
```

Design decisions:

- **ESM** matches the existing playground apps. *Alternative considered:*
  CommonJS — rejected for consistency with `playground/greet` and
  `playground/todo`.
- **Pure join function plus thin CLI** keeps repetition rules fast to
  unit-test and stream/exit behavior visible end-to-end. *Alternative
  considered:* one file with subprocess-only tests — rejected because
  failures would not localize cleanly and there would be no true unit
  boundary.
- **Strict positional grammar** (`--sep` only after `<text> <count>`, at most
  once) mirrors the `IDEA.md` grammar and the `greet` precedent. *Alternative
  considered:* position-independent flags — rejected as parser complexity with
  no IDEA mandate.
- **Greedy separator value** (`<s>` is the next token verbatim, even if it
  starts with `-` or is empty) is the only rule under which the documented
  `--sep -` example parses. *Alternative considered:* rejecting dash-prefixed
  separator values — rejected as a special case that would break the example.
- **Manual parsing** of at most two accepted shapes preserves the
  zero-runtime-dependency requirement. *Alternative considered:* a general
  CLI framework — rejected as unnecessary weight.
- **Child-process integration tests** use `process.execPath` and an absolute
  script path, avoiding Windows `.cmd` and shell-quoting issues. *Alternative
  considered:* importing the CLI into tests — rejected because process streams
  and exit behavior would not be exercised.

## Acceptance criteria (QA checklist)

- [ ] `package.json` satisfies FR1, `.gitignore` ignores `node_modules/`, and a lockfile exists (FR1, FR11).
- [ ] `node bin/repeat.js ab 3` → exact stdout `ababab\n`, empty stderr, exit 0 (FR5).
- [ ] `node bin/repeat.js ab 3 --sep -` → exact stdout `ab-ab-ab\n`, empty stderr, exit 0 (FR6).
- [ ] `node bin/repeat.js ab 1 --sep -` → exact stdout `ab\n` (separators only between copies) (FR4).
- [ ] `node bin/repeat.js "a b" 2 --sep -` → exact stdout `a b-a b\n` (FR7).
- [ ] `node bin/repeat.js ab 3 --sep ""` behaves exactly like the default separator (FR2).
- [ ] Every invalid family in the output contract — zero args, one positional, extra positional, non-digit or zero count, empty text, unknown option, `--sep` without value, duplicate `--sep`, `--sep` before positionals — produces empty stdout, the exact pinned usage line on stderr, and exit 1 (FR8).
- [ ] Unit tests cover default separator, explicit separator, empty-string separator, single copy, and text preservation (FR9).
- [ ] CLI tests use `process.execPath` without a shell and assert exact streams plus exit codes for every interface table row and invalid family (FR10).
- [ ] `npm ci && npm test` passes from a clean install (FR12).
- [ ] After `npm test`, no unexpected generated files appear under `playground/repeat` (ignored `node_modules/` is expected) (FR11).

## Risks & assumptions

- **Trailing newline:** the IDEA examples say "prints `ababab`" without
  showing one; this spec pins exactly one trailing `\n`, matching the `greet`
  output contract and terminal convention. If the owner wants no trailing
  newline, this is a one-line spec change to make before approval.
- **Count upper bound:** none is specified. A digits-only token passes
  validation even when it exceeds `Number.MAX_SAFE_INTEGER` precision or
  available memory; behavior for such counts is out of scope (non-goal).
- **Leading-zero counts** (`03`) are accepted by the digits-only rule; the
  owner may prefer rejecting them, but that is stricter than the IDEA.
- **Vitest resolution:** `^5.1.2` follows the existing playground precedent;
  the committed lockfile pins the tested transitive graph. If a future Vitest
  release changes Node support, stop and flag the conflict with Node 20+.
- **Cross-platform tests:** direct child-process spawning avoids shell
  differences, but QA should still run on the repository's Windows
  environment.
