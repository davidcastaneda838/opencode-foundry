// Unit tests for lib/store.js (T2). File writes only inside a fresh temp dir
// per test — never the repo (FR13).
import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { load, save } from "../lib/store.js";

let dir;

afterEach(async () => {
  if (dir) {
    await rm(dir, { recursive: true, force: true });
    dir = undefined;
  }
});

async function freshDir() {
  dir = await mkdtemp(path.join(tmpdir(), "todo-store-"));
  return dir;
}

const TASKS = [
  { id: 1, text: "Buy milk", done: false },
  { id: 2, text: "Walk dog", done: true },
];

describe("load", () => {
  it("returns [] when the file is missing", async () => {
    const file = path.join(await freshDir(), ".todo.json");
    expect(await load(file)).toEqual([]);
  });

  it("returns the parsed array for a valid store", async () => {
    const file = path.join(await freshDir(), ".todo.json");
    await writeFile(file, JSON.stringify(TASKS), "utf8");
    expect(await load(file)).toEqual(TASKS);
  });

  it("throws the pinned message for invalid JSON", async () => {
    const file = path.join(await freshDir(), ".todo.json");
    await writeFile(file, "{not json", "utf8");
    await expect(load(file)).rejects.toThrow(".todo.json is not valid JSON");
  });

  it("throws the pinned message for an empty file", async () => {
    const file = path.join(await freshDir(), ".todo.json");
    await writeFile(file, "", "utf8");
    await expect(load(file)).rejects.toThrow(".todo.json is not valid JSON");
  });

  it("throws a clear error for valid JSON that is not an array", async () => {
    const file = path.join(await freshDir(), ".todo.json");
    await writeFile(file, '{"id":1}', "utf8");
    await expect(load(file)).rejects.toThrow("does not contain a JSON array");
  });
});

describe("save", () => {
  it("writes the pinned format: 2-space indent, trailing newline", async () => {
    const file = path.join(await freshDir(), ".todo.json");
    await save(file, TASKS);
    const raw = await readFile(file, "utf8");
    const expected = `[
  {
    "id": 1,
    "text": "Buy milk",
    "done": false
  },
  {
    "id": 2,
    "text": "Walk dog",
    "done": true
  }
]
`;
    expect(raw).toBe(expected);
  });

  it("writes a single empty array as []\\n", async () => {
    const file = path.join(await freshDir(), ".todo.json");
    await save(file, []);
    expect(await readFile(file, "utf8")).toBe("[]\n");
  });

  it("is UTF-8 (non-ASCII text round-trips)", async () => {
    const file = path.join(await freshDir(), ".todo.json");
    const tasks = [{ id: 1, text: "Café ☕", done: false }];
    await save(file, tasks);
    expect(await load(file)).toEqual(tasks);
  });

  it("round-trips through save + load", async () => {
    const file = path.join(await freshDir(), ".todo.json");
    await save(file, TASKS);
    expect(await load(file)).toEqual(TASKS);
  });
});
