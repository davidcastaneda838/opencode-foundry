#!/usr/bin/env node
// CLI wiring (T4): argv parsing + dispatch to lib, pinned stdout/stderr
// strings, exit codes 0/1 (FR1–FR12). Errors set process.exitCode instead of
// calling process.exit, so streams fully drain before the process exits.
import path from "node:path";
import { load, save } from "../lib/store.js";
import {
  addTodo,
  addedMessage,
  doneMessage,
  formatList,
  markDone,
  removedMessage,
  removeTodo,
} from "../lib/todo.js";

const STORE_FILE = ".todo.json";

const USAGE = `Usage: npm run todo -- <command> [args]

Commands:
  add <text>    Add a task (e.g. npm run todo -- add "Buy milk")
  list          Show tasks (incomplete first, then done)
  done <id>     Mark a task done
  rm <id>       Remove a task
`;

const storePath = () => path.join(process.cwd(), STORE_FILE);

function failUsage() {
  process.stderr.write(USAGE);
  process.exitCode = 1;
}

function fail(message) {
  process.stderr.write(`Error: ${message}\n`);
  process.exitCode = 1;
}

async function run(args) {
  // Arg validation comes first: bad args never touch the store (FR10).
  if (args.length === 0) return failUsage(); // FR1
  const [command, ...rest] = args;

  switch (command) {
    case "add": {
      // Unquoted args join with single spaces; the joined text is trimmed so
      // whitespace-only input counts as missing text (FR10).
      const text = rest.join(" ").trim();
      if (!text) return failUsage();
      const tasks = await load(storePath());
      const { tasks: next, task } = addTodo(tasks, text);
      await save(storePath(), next); // FR8: creates the store on first add
      process.stdout.write(`${addedMessage(task)}\n`);
      return;
    }

    case "list": {
      const tasks = await load(storePath()); // never writes (FR8)
      process.stdout.write(`${formatList(tasks)}\n`);
      return;
    }

    case "done":
    case "rm": {
      const rawId = rest[0];
      if (rawId === undefined) return failUsage(); // missing id arg (FR10)
      // Ids are digit strings only: "abc"/"1.5"/"-1" are "no task with id <raw>"
      // (covers FR9 unknown ids and FR10 non-numeric ids with one pinned line).
      const id = /^\d+$/.test(rawId) ? Number(rawId) : null;
      const tasks = await load(storePath());
      const result =
        id === null
          ? null
          : command === "done"
            ? markDone(tasks, id)
            : removeTodo(tasks, id);
      if (!result) return fail(`no task with id ${rawId}`); // store unchanged (FR9)
      await save(storePath(), result.tasks); // FR8
      process.stdout.write(
        `${command === "done" ? doneMessage(result.task) : removedMessage(result.task)}\n`,
      );
      return;
    }

    default:
      return failUsage(); // unknown subcommand (FR10)
  }
}

run(process.argv.slice(2)).catch((err) => {
  // Unexpected failures — most importantly the corrupt store (FR11): pinned
  // "Error: <message>" on stderr, exit 1, store unchanged.
  process.stderr.write(`Error: ${err.message}\n`);
  process.exitCode = 1;
});
