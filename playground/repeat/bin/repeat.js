#!/usr/bin/env node
// bin/repeat.js — T1 skeleton.
// The only implemented behavior is the zero-argument missing-args contract
// (SPEC FR8). Strict argv validation and repeat behavior land in T2.

const USAGE = "Usage: node bin/repeat.js <text> <count> [--sep <s>]\n";

if (process.argv.slice(2).length === 0) {
  process.stderr.write(USAGE);
  process.exitCode = 1;
}
