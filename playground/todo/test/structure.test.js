// Structural acceptance checks (QA): FR1 package shape and FR14 repo hygiene
// are acceptance-criteria items that no behavioral test otherwise covers.
// Reads only repo files — no writes, no child processes (FR13 trivially held).
import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const APP_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

describe("package.json (FR1)", () => {
  it("is ESM, requires node >=20, and wires the pinned todo script", async () => {
    const pkg = JSON.parse(await readFile(path.join(APP_ROOT, "package.json"), "utf8"));
    expect(pkg.type).toBe("module");
    expect(pkg.engines.node).toBe(">=20");
    expect(pkg.scripts.todo).toBe("node bin/todo.js");
  });

  it("has zero runtime dependencies and vitest as the only devDependency", async () => {
    const pkg = JSON.parse(await readFile(path.join(APP_ROOT, "package.json"), "utf8"));
    expect(pkg.dependencies).toEqual({});
    expect(Object.keys(pkg.devDependencies)).toEqual(["vitest"]);
  });
});

describe(".gitignore (FR14)", () => {
  it("ignores node_modules/ and .todo.json", async () => {
    const raw = await readFile(path.join(APP_ROOT, ".gitignore"), "utf8");
    const lines = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    expect(lines).toContain("node_modules/");
    expect(lines).toContain(".todo.json");
  });
});
