#!/usr/bin/env node
import { formatGreeting } from "../lib/greet.js";

const USAGE = "Usage: node bin/greet.js <name> [--formal]\n";

// Strict grammar (SPEC "CLI grammar"):
//   node bin/greet.js <name>
//   node bin/greet.js <name> --formal
// <name> is one non-empty token that does not begin with "-"; every other
// invocation shape is invalid and uses the missing-name/usage contract.
function isValidName(token) {
  return token.length > 0 && !token.startsWith("-");
}

const args = process.argv.slice(2);
let name = null;
let formal = false;

if (args.length === 1 && isValidName(args[0])) {
  name = args[0];
} else if (args.length === 2 && isValidName(args[0]) && args[1] === "--formal") {
  name = args[0];
  formal = true;
}

if (name === null) {
  process.stderr.write(USAGE);
  process.exitCode = 1;
} else {
  process.stdout.write(`${formatGreeting(name, formal)}\n`);
}