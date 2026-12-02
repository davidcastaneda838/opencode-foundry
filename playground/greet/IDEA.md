# Idea: greet CLI

A tiny command-line greeter for Node.js 20+, invoked as `node bin/greet.js <name> [--formal]`:

- `greet Ada` — prints `Hello, Ada!`
- `greet Ada --formal` — prints `Good day, Ada.`
- `greet` (no name) — prints usage to stderr, exit 1

Zero runtime dependencies; Vitest as the only dev dependency. Unit tests must cover the greeting formats, the formal flag, and the missing-name error (exit code and stderr).
