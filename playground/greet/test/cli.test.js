import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../bin/greet.js", import.meta.url));
const USAGE = "Usage: node bin/greet.js <name> [--formal]\n";

function runCli(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: "utf8",
    shell: false,
  });
}

describe("CLI success paths (FR4, FR5, FR10)", () => {
  it("prints the casual greeting for a bare name and exits 0", () => {
    const result = runCli(["Ada"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("Hello, Ada!\n");
    expect(result.stderr).toBe("");
  });

  it("prints the formal greeting for a name followed by --formal and exits 0", () => {
    const result = runCli(["Ada", "--formal"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("Good day, Ada.\n");
    expect(result.stderr).toBe("");
  });
});

describe("CLI missing-name contract (FR6, FR10)", () => {
  it("prints usage to stderr, leaves stdout empty, and exits 1", () => {
    const result = runCli([]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(USAGE);
  });
});