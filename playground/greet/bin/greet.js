#!/usr/bin/env node
// T1 CLI skeleton: only the missing-name error contract is wired so far.
// Valid greeting behavior and full argv validation arrive in T2.
const USAGE = "Usage: node bin/greet.js <name> [--formal]\n";

if (process.argv.length === 2) {
  process.stderr.write(USAGE);
  process.exitCode = 1;
}
