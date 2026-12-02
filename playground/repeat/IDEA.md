# Idea: repeat CLI

A tiny zero-dependency Node.js 20+ CLI, invoked as `node bin/repeat.js <text> <count> [--sep <s>]`:

- `repeat.js ab 3` — prints `ababab`
- `repeat.js ab 3 --sep -` — prints `ab-ab-ab`
- missing/invalid args (count not a positive integer, unknown option) — usage to stderr, exit 1

Zero runtime dependencies; Vitest as the only dev dependency. Unit tests must cover the join logic, the separator default, and the argument validation (exit code and stderr).
