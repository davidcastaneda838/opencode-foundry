import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../bin/repeat.js", import.meta.url));
const USAGE = "Usage: node bin/repeat.js <text> <count> [--sep <s>]\n";

function runCli(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: "utf8",
    shell: false,
  });
}

// T2: success paths and the zero-argument missing-args contract.
// Strict grammar validation for the remaining invalid families is
// completed in T3.
describe("CLI success paths (FR5, FR6, FR10)", () => {
  it("prints the repeated text with the default separator and exits 0 (FR5)", () => {
    const result = runCli(["ab", "3"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("ababab\n");
    expect(result.stderr).toBe("");
  });

  it("prints the repeated text with an explicit separator and exits 0 (FR6)", () => {
    const result = runCli(["ab", "3", "--sep", "-"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("ab-ab-ab\n");
    expect(result.stderr).toBe("");
  });

  it("never pads a single copy with the separator (FR4, FR10)", () => {
    const result = runCli(["ab", "1", "--sep", "-"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("ab\n");
    expect(result.stderr).toBe("");
  });

  it("behaves exactly like the default separator for --sep \"\" (FR2, FR10)", () => {
    const result = runCli(["ab", "3", "--sep", ""]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("ababab\n");
    expect(result.stderr).toBe("");
  });
});

describe("CLI missing-args contract (FR8, FR10)", () => {
  it("prints usage to stderr, leaves stdout empty, and exits 1 with zero arguments", () => {
    const result = runCli([]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(USAGE);
  });
});
