#!/usr/bin/env node
// bin/repeat.js — argv validation, join dispatch, streams, exit code.
import { joinRepeats } from "../lib/repeat.js";

const USAGE = "Usage: node bin/repeat.js <text> <count> [--sep <s>]\n";

// Strict grammar (SPEC "CLI grammar"):
//   node bin/repeat.js <text> <count>
//   node bin/repeat.js <text> <count> --sep <s>
// <text> is one non-empty token that does not begin with "-". <count> is a
// token of ASCII digits 0-9 whose value is >= 1 (leading zeros accepted).
// --sep is optional, appears only after both positionals, at most once, and
// takes the next token verbatim: it may start with "-" and may be empty.
// Every other shape is invalid and uses the usage/error contract.
function isValidText(token) {
  return token.length > 0 && !token.startsWith("-");
}

function isValidCount(token) {
  return /^[0-9]+$/.test(token) && Number(token) >= 1;
}

const args = process.argv.slice(2);
let text = null;
let count = null;
let separator = "";

if (
  args.length === 2 &&
  isValidText(args[0]) &&
  isValidCount(args[1])
) {
  text = args[0];
  count = Number(args[1]);
} else if (
  args.length === 4 &&
  args[2] === "--sep" &&
  isValidText(args[0]) &&
  isValidCount(args[1])
) {
  text = args[0];
  count = Number(args[1]);
  separator = args[3]; // taken verbatim, even if empty or dash-prefixed
}

if (text === null) {
  process.stderr.write(USAGE);
  process.exitCode = 1;
} else {
  process.stdout.write(`${joinRepeats(text, count, separator)}\n`);
}
