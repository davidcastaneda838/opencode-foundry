// Store: load/save of the .todo.json file. All I/O lives here — lib/todo.js
// stays pure. Callers pass an explicit filePath (the CLI uses cwd/.todo.json).
import { readFile, writeFile } from "node:fs/promises";

const FILE_NAME = ".todo.json";

/**
 * Load tasks from filePath.
 * - Missing file  -> []
 * - Invalid JSON  -> throws Error(".todo.json is not valid JSON")  (FR11)
 * - Non-array JSON -> throws Error(".todo.json does not contain a JSON array")
 *   (defensive: the spec only defines arrays; a clear error beats a TypeError
 *   deep inside the pure ops)
 */
export async function load(filePath) {
  let raw;
  try {
    raw = await readFile(filePath, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") return [];
    throw err;
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`${FILE_NAME} is not valid JSON`);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`${FILE_NAME} does not contain a JSON array`);
  }
  return parsed;
}

/**
 * Save tasks to filePath in the pinned format:
 * UTF-8, 2-space indent, trailing newline (stable diffs — see SPEC).
 */
export async function save(filePath, tasks) {
  await writeFile(filePath, `${JSON.stringify(tasks, null, 2)}\n`, "utf8");
}
