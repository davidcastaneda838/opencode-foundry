// Integration tests for bin/todo.js (T4). Every test spawns the CLI as a
// child process (process.execPath + bin/todo.js) with cwd set to a fresh
// temp directory — never the repo (FR13). Asserts the pinned stdout/stderr
// strings and exit codes end-to-end.
import { afterEach, describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../bin/todo.js", import.meta.url));

let dir;

afterEach(async () => {
  if (dir) {
    await rm(dir, { recursive: true, force: true });
    dir = undefined;
  }
});

async function freshDir() {
  dir = await mkdtemp(path.join(tmpdir(), "todo-cli-"));
  return dir;
}

function runCli(args, cwd) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [SCRIPT, ...args], { cwd });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (code) => resolve({ code, out, err }));
  });
}

const storeFile = (cwd) => path.join(cwd, ".todo.json");

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

/** Seed .todo.json in the temp cwd directly (never the repo, FR13). */
function seed(cwd, tasks) {
  return writeFile(storeFile(cwd), `${JSON.stringify(tasks, null, 2)}\n`, "utf8");
}

const TASK = (id, text, done = false) => ({ id, text, done });

describe("usage and bad args (FR1, FR10, FR12)", () => {
  it("no args -> usage on stderr, stdout empty, exit 1", async () => {
    const cwd = await freshDir();
    const { code, out, err } = await runCli([], cwd);
    expect(code).toBe(1);
    expect(out).toBe("");
    expect(err).toContain("Usage:");
  });

  it("unknown subcommand -> usage on stderr, exit 1, store untouched", async () => {
    const cwd = await freshDir();
    const { code, out, err } = await runCli(["frobnicate"], cwd);
    expect(code).toBe(1);
    expect(out).toBe("");
    expect(err).toContain("Usage:");
    expect(await exists(storeFile(cwd))).toBe(false);
  });

  it("add with no text -> usage on stderr, exit 1, store unchanged", async () => {
    const cwd = await freshDir();
    await seed(cwd, [TASK(1, "Buy milk")]);
    const before = await readFile(storeFile(cwd), "utf8");
    const { code, out, err } = await runCli(["add"], cwd);
    expect(code).toBe(1);
    expect(out).toBe("");
    expect(err).toContain("Usage:");
    expect(await readFile(storeFile(cwd), "utf8")).toBe(before);
  });

  it("add with whitespace-only text -> usage on stderr, exit 1", async () => {
    const cwd = await freshDir();
    const { code, err } = await runCli(["add", "   "], cwd);
    expect(code).toBe(1);
    expect(err).toContain("Usage:");
  });

  it("done/rm with no id -> usage on stderr, exit 1", async () => {
    const cwd = await freshDir();
    for (const args of [["done"], ["rm"]]) {
      const { code, err } = await runCli(args, cwd);
      expect(code).toBe(1);
      expect(err).toContain("Usage:");
    }
  });
});

describe("add (FR2, FR7, FR8)", () => {
  it("adds a task and persists it in the pinned format", async () => {
    const cwd = await freshDir();
    const { code, out, err } = await runCli(["add", "Buy milk"], cwd);
    expect(code).toBe(0);
    expect(err).toBe("");
    expect(out).toBe("Added 1: Buy milk\n");
    expect(await readFile(storeFile(cwd), "utf8")).toBe(
      `[
  {
    "id": 1,
    "text": "Buy milk",
    "done": false
  }
]
`,
    );
  });

  it("joins unquoted words with single spaces", async () => {
    const cwd = await freshDir();
    const { out } = await runCli(["add", "buy", "milk"], cwd);
    expect(out).toBe("Added 1: buy milk\n");
    const tasks = JSON.parse(await readFile(storeFile(cwd), "utf8"));
    expect(tasks[0].text).toBe("buy milk");
  });

  it("second add prints id 2 (persistence across two runs, FR7)", async () => {
    const cwd = await freshDir();
    await runCli(["add", "Buy milk"], cwd);
    const { out } = await runCli(["add", "Walk dog"], cwd);
    expect(out).toBe("Added 2: Walk dog\n");
    const tasks = JSON.parse(await readFile(storeFile(cwd), "utf8"));
    expect(tasks.map((t) => t.text)).toEqual(["Buy milk", "Walk dog"]);
  });

  it("does not reuse a removed id while a higher id exists (FR6, FR7)", async () => {
    const cwd = await freshDir();
    await runCli(["add", "One"], cwd);
    await runCli(["add", "Two"], cwd);
    await runCli(["add", "Three"], cwd);
    await runCli(["rm", "2"], cwd);
    const { out } = await runCli(["add", "Replacement"], cwd);
    expect(out).toBe("Added 4: Replacement\n");
  });
});

describe("list (FR3, FR4, FR8)", () => {
  it("empty store -> No tasks., exit 0, and never creates the store", async () => {
    const cwd = await freshDir();
    const { code, out, err } = await runCli(["list"], cwd);
    expect(code).toBe(0);
    expect(err).toBe("");
    expect(out).toBe("No tasks.\n");
    expect(await exists(storeFile(cwd))).toBe(false);
  });

  it("shows incomplete first, then done, ids ascending (FR3)", async () => {
    const cwd = await freshDir();
    await runCli(["add", "A"], cwd);
    await runCli(["add", "B"], cwd);
    await runCli(["add", "C"], cwd);
    await runCli(["done", "2"], cwd);
    const { code, out } = await runCli(["list"], cwd);
    expect(code).toBe(0);
    expect(out).toBe("[ ] 1: A\n[ ] 3: C\n[x] 2: B\n");
  });

  it("shows a done task as [x] after all [ ] entries (FR5)", async () => {
    const cwd = await freshDir();
    await runCli(["add", "Buy milk"], cwd);
    await runCli(["add", "Walk dog"], cwd);
    await runCli(["done", "1"], cwd);
    const { out } = await runCli(["list"], cwd);
    expect(out).toBe("[ ] 2: Walk dog\n[x] 1: Buy milk\n");
  });

  it("never writes an existing store (FR8): file stays byte-identical", async () => {
    const cwd = await freshDir();
    await seed(cwd, [TASK(1, "Buy milk"), TASK(2, "Walk dog", true)]);
    const before = await readFile(storeFile(cwd), "utf8");
    const { code, out, err } = await runCli(["list"], cwd);
    expect(code).toBe(0);
    expect(err).toBe("");
    expect(out).toBe("[ ] 1: Buy milk\n[x] 2: Walk dog\n");
    expect(await readFile(storeFile(cwd), "utf8")).toBe(before);
  });
});

describe("done (FR5, FR8)", () => {
  it("marks the task done and persists", async () => {
    const cwd = await freshDir();
    await runCli(["add", "Buy milk"], cwd);
    const { code, out, err } = await runCli(["done", "1"], cwd);
    expect(code).toBe(0);
    expect(err).toBe("");
    expect(out).toBe("Done 1: Buy milk\n");
    const tasks = JSON.parse(await readFile(storeFile(cwd), "utf8"));
    expect(tasks[0]).toEqual({ id: 1, text: "Buy milk", done: true });
  });

  it("is idempotent on an already-done task: same line, exit 0, store unchanged", async () => {
    // Accepted behavior pinned per owner review: the spec defines no error
    // path for re-done tasks; FR9/FR10's error families are closed lists.
    const cwd = await freshDir();
    await runCli(["add", "Buy milk"], cwd);
    await runCli(["done", "1"], cwd);
    const before = await readFile(storeFile(cwd), "utf8");
    const { code, out, err } = await runCli(["done", "1"], cwd);
    expect(code).toBe(0);
    expect(err).toBe("");
    expect(out).toBe("Done 1: Buy milk\n");
    expect(await readFile(storeFile(cwd), "utf8")).toBe(before);
  });
});

describe("rm (FR6, FR7, FR8)", () => {
  it("removes the task, keeps other ids, prints the pinned line", async () => {
    const cwd = await freshDir();
    await runCli(["add", "Buy milk"], cwd);
    await runCli(["add", "Walk dog"], cwd);
    const { code, out, err } = await runCli(["rm", "2"], cwd);
    expect(code).toBe(0);
    expect(err).toBe("");
    expect(out).toBe("Removed 2: Walk dog\n");
    const tasks = JSON.parse(await readFile(storeFile(cwd), "utf8"));
    expect(tasks).toEqual([{ id: 1, text: "Buy milk", done: false }]);
  });

  it("next add after rm 2 of [1,2,3] gets id 4, not 2 (FR7)", async () => {
    const cwd = await freshDir();
    await seed(cwd, [TASK(1, "One"), TASK(2, "Two"), TASK(3, "Three")]);
    await runCli(["rm", "2"], cwd);
    const { out } = await runCli(["add", "New"], cwd);
    expect(out).toBe("Added 4: New\n");
    expect(await readFile(storeFile(cwd), "utf8")).toBe(
      `[
  {
    "id": 1,
    "text": "One",
    "done": false
  },
  {
    "id": 3,
    "text": "Three",
    "done": false
  },
  {
    "id": 4,
    "text": "New",
    "done": false
  }
]
`,
    );
  });
});

describe("unknown id (FR9, FR12)", () => {
  it.each([
    ["done", "99"],
    ["rm", "99"],
  ])("%s %s -> pinned stderr, exit 1, store unchanged", async (cmd, id) => {
    const cwd = await freshDir();
    await seed(cwd, [TASK(1, "Buy milk")]);
    const before = await readFile(storeFile(cwd), "utf8");
    const { code, out, err } = await runCli([cmd, id], cwd);
    expect(code).toBe(1);
    expect(out).toBe("");
    expect(err).toBe("Error: no task with id 99\n");
    expect(await readFile(storeFile(cwd), "utf8")).toBe(before);
  });
});

describe("non-numeric id (FR10, FR12)", () => {
  it.each([
    ["done", "abc"],
    ["rm", "abc"],
    ["done", "1.5"],
  ])("%s %s -> pinned stderr, exit 1, store unchanged", async (cmd, rawId) => {
    const cwd = await freshDir();
    await seed(cwd, [TASK(1, "Buy milk")]);
    const before = await readFile(storeFile(cwd), "utf8");
    const { code, out, err } = await runCli([cmd, rawId], cwd);
    expect(code).toBe(1);
    expect(out).toBe("");
    expect(err).toBe(`Error: no task with id ${rawId}\n`);
    expect(await readFile(storeFile(cwd), "utf8")).toBe(before);
  });
});

describe("corrupt store (FR11, FR12)", () => {
  it("pinned error and exit 1 for every command, store unchanged", async () => {
    const cwd = await freshDir();
    await writeFile(storeFile(cwd), "{not json", "utf8");
    for (const args of [["list"], ["add", "x"], ["done", "1"], ["rm", "1"]]) {
      const { code, out, err } = await runCli(args, cwd);
      expect(code).toBe(1);
      expect(out).toBe("");
      expect(err).toBe("Error: .todo.json is not valid JSON\n");
      expect(await readFile(storeFile(cwd), "utf8")).toBe("{not json");
    }
  });
});

describe("persistence across child-process runs (FR8)", () => {
  it("add in run 1 is visible to list in run 2", async () => {
    const cwd = await freshDir();
    await runCli(["add", "Buy milk"], cwd);
    const { code, out } = await runCli(["list"], cwd);
    expect(code).toBe(0);
    expect(out).toBe("[ ] 1: Buy milk\n");
  });
});
