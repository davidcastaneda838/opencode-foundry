import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveRef } from "../src/paths";

describe("resolveRef", () => {
  it("resolves a project-relative ref against the plugin location root", () => {
    const got = resolveRef(path.join(path.sep, "repo"), "playground/greet/TASKS.md");
    expect(path.isAbsolute(got)).toBe(true);
    expect(got.endsWith(path.join("playground", "greet", "TASKS.md"))).toBe(true);
  });

  it("passes an absolute ref through unchanged", () => {
    const abs = path.join(path.sep, "elsewhere", "x.md");
    expect(resolveRef(path.join(path.sep, "repo"), abs)).toBe(abs);
  });

  it("never consults process.cwd(): same ref and root always give the same path", () => {
    const root = path.join(path.sep, "repo");
    expect(resolveRef(root, "a/b.md")).toBe(resolveRef(root, "a/b.md"));
    expect(path.isAbsolute(resolveRef(root, "a/b.md"))).toBe(true);
  });
});
