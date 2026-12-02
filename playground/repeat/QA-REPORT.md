# QA-REPORT — repeat CLI (`playground/repeat`)

**Date:** 2026-12-02
**Spec:** `SPEC.md` (owner-approved 2026-12-02, tracked at `3435ec0`)
**Build:** T1–T4 complete (4/4 tasks); all committed on branch `repeat` through `9c15cd0`
**Verified on:** Windows (win32), Node via `process.execPath`, Vitest 5.1.2
**QA additions:** `test/qa-audit.test.js` at `68b347e` (5 boundary tests; no product file or existing test was modified)

## Verdict

**ready** — every acceptance criterion in the SPEC's QA checklist is verified
passing with byte-exact evidence. No behavioral deviations from the spec; no
defects found. One process observation (below), no spec/reality conflicts.

## Test counts

- Before QA additions: **33/33 passed** across 3 files (structure 4, repeat 5, CLI 24)
- After QA additions: **38/38 passed** across 4 files (structure 4, repeat 5, CLI 24, qa-audit 5)
- Suite audit vs. SPEC interface table and invalid-family list: **complete coverage
  confirmed** — all 3 output-contract table rows and all 17 exercised invalid
  shapes (superset of every family named in the checklist) have exact
  assertions on `status`/`stdout`/`stderr`; the five FR9 unit cases all have
  real assertions.
- Manual byte-checks independent of the suite: **27/27 matched** (script run
  by QA; each case records `JSON.stringify({status, stdout, stderr})` via
  `spawnSync(process.execPath, [script, ...args], { shell: false })`).

## Per-criterion checklist

| # | Acceptance criterion | Evidence |
| --- | --- | --- |
| 1 | FR1/FR11: `package.json` shape, `.gitignore` ignores `node_modules/`, lockfile exists | `test/structure.test.js` (4 tests); manual read of `package.json` — private, name `repeat`, `type: module`, engines `>=20`, `"test": "vitest run"`, `dependencies: {}`, devDeps exactly `{ vitest: "^5.1.2" }`; `.gitignore:1` = `node_modules/`; lockfile committed (hash `8ADF2BE2…`, byte-identical after `npm ci`) |
| 2 | FR5: `node bin/repeat.js ab 3` → stdout `ababab\n`, empty stderr, exit 0 | Manual byte-check: `{"status":0,"stdout":"ababab\n","stderr":""}`; `test/cli.test.js` FR5 test |
| 3 | FR6: `node bin/repeat.js ab 3 --sep -` → stdout `ab-ab-ab\n`, empty stderr, exit 0 | Manual byte-check: `{"status":0,"stdout":"ab-ab-ab\n","stderr":""}`; `test/cli.test.js` FR6 test |
| 4 | FR4: `node bin/repeat.js ab 1 --sep -` → stdout `ab\n` (separators only between copies) | Manual byte-check: `{"status":0,"stdout":"ab\n","stderr":""}`; `test/cli.test.js` FR4 test; unit twin at `test/repeat.test.js` |
| 5 | FR7: `node bin/repeat.js "a b" 2 --sep -` → stdout `a b-a b\n` | Manual byte-check: `{"status":0,"stdout":"a b-a b\n","stderr":""}`; `test/cli.test.js` multi-word + separator test |
| 6 | FR2: `node bin/repeat.js ab 3 --sep ""` behaves exactly like the default separator | Manual byte-check: `{"status":0,"stdout":"ababab\n","stderr":""}` — identical to row 2; `test/cli.test.js` `--sep ""` test + `test/repeat.test.js` unit test |
| 7 | Every invalid family → empty stdout, exact pinned usage line on stderr, exit 1 (FR8) | Manual byte-check of all 17 invalid shapes (zero args, one positional, extra positional, count `0`/`abc`/`3.5`/`1e3`/`""`/`-3`, empty text, dash-prefixed text, `--help`, `-x`, `--sep` without value, duplicate `--sep`, `--sep` before positionals, leftover after `--sep <s>`): every one returned `{"status":1,"stdout":"","stderr":"Usage: node bin/repeat.js <text> <count> [--sep <s>]\n"}`; automated as the 17-case `it.each` table in `test/cli.test.js` |
| 8 | FR9: unit coverage — default separator, explicit separator, empty-string separator, single copy, text preservation | `test/repeat.test.js`: 5 tests with real assertions, one per required case; all join claims (FR2–FR4) exercised against the real `joinRepeats` |
| 9 | FR10: CLI tests use `process.execPath` without a shell and assert exact streams + codes for every table row and invalid family | `runCli` helper at `test/cli.test.js:8` — `spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", shell: false })` with absolute script path via `fileURLToPath`; audited file-wide: every test asserts `error`/`status`/`stdout`/`stderr` exactly; no shell, no relative path |
| 10 | FR12: `npm ci && npm test` passes from a clean install | Re-run by QA: `npm.cmd ci` → "added 36 packages, audited 37… found 0 vulnerabilities"; `npm.cmd run test` → 38/38 green |
| 11 | FR11: no unexpected generated files after `npm test` | `git status --short` after the full run showed only `?? test/qa-audit.test.js` (QA's own addition, since committed); lockfile hash unchanged by `npm ci` |

## Added tests (QA)

`test/qa-audit.test.js` (`68b347e`) — automates five SPEC grammar
boundaries that the T1–T3 suite verified only implicitly:

1. **Greedy separator value:** `--sep --` → `ab--ab--ab\n`, exit 0. The SPEC
   pins "`<s>` is the next token verbatim: it may start with `-`"; the
   existing suite only exercised the minimal `--sep -`.
2. **Leading zeros with a separator:** `007 --sep -` → 7 copies, exit 0. The
   SPEC documents both `03` and `007`; the suite only tested `03` without a
   separator.
3. **`--sep=value` rejection:** exit 1 + usage. Explicit SPEC non-goal; not
   automated anywhere before.
4. **ASCII-digits-only count:** a Unicode-digit token (`٣`) is rejected with
   the usage contract. The SPEC says digits "0-9" only.
5. **Count 1 with default separator:** `ab 1` → `ab\n` — smallest valid
   invocation without `--sep`.

All five passed on first run against the real entry point — they codify
verified-correct behavior, no defects were exposed.

## Failed

None.

## Deviations

- **None behavioral.** The strict-grammar invalid families and the pinned
  trailing newline go beyond `IDEA.md`'s literal wording, but both are
  explicit, documented decisions in the owner-approved SPEC (output contract,
  Risks section) — spec-compliant, not deviations.
- **Process (not app):** T3's file list reserves `bin/repeat.js` "only to fix
  an implementation defect exposed by tests"; the completion note says none
  was needed, and history confirms it — T3's commit (`357dcdb`) touched only
  `test/cli.test.js`, and `bin/repeat.js` was last modified at T2 (`fd20eee`).
- **Spec-vs-IDEA note (documented, resolved):** `IDEA.md` says validation must
  cover "argument validation" in unit tests; the SPEC routes argument
  validation to CLI-level integration tests (FR10) because stderr/exit-code
  behavior is process-level. The SPEC's stated rationale is sound and the
  coverage requirement is met end-to-end. Flagging only because the wording
  differs from the IDEA.

## Merge notes for the owner

- Scope of the diff: everything is `playground/repeat/**`; QA added only
  `test/qa-audit.test.js` and this report. Nothing outside the folder was
  touched by QA.
- Nothing pushed; merge is yours (gate 2).
