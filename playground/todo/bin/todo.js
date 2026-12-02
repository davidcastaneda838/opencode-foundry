#!/usr/bin/env node
// T1 stub: prints usage to stderr and exits 1. Full CLI wiring lands in T4.
const USAGE = `Usage: npm run todo -- <command> [args]

Commands:
  add <text>    Add a task (e.g. npm run todo -- add "Buy milk")
  list          Show tasks (incomplete first, then done)
  done <id>     Mark a task done
  rm <id>       Remove a task
`;
process.stderr.write(USAGE);
process.exit(1);
