import { describe, expect, it } from "vitest";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const APP_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

async function readPackage() {
  return JSON.parse(await readFile(path.join(APP_ROOT, "package.json"), "utf8"));
}

describe("package scaffold (FR1)", () => {
  it("is a private ESM package for Node >=20 with the Vitest test script", async () => {
    const pkg = await readPackage();

    expect(pkg.name).toBe("repeat");
    expect(pkg.private).toBe(true);
    expect(pkg.type).toBe("module");
    expect(pkg.engines).toEqual({ node: ">=20" });
    expect(pkg.scripts.test).toBe("vitest run");
  });

  it("has no runtime dependencies and only Vitest as a dev dependency", async () => {
    const pkg = await readPackage();

    expect(pkg.dependencies).toEqual({});
    expect(pkg.devDependencies).toEqual({ vitest: "^5.1.2" });
  });

  it("has a generated lockfile", async () => {
    await expect(access(path.join(APP_ROOT, "package-lock.json"))).resolves.toBeUndefined();
  });
});

describe("repository hygiene (FR11)", () => {
  it("ignores node_modules/", async () => {
    const raw = await readFile(path.join(APP_ROOT, ".gitignore"), "utf8");
    const lines = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    expect(lines).toContain("node_modules/");
  });
});
