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

// T1 skeleton: only the zero-argument missing-args contract is wired.
// Strict grammar validation, success paths, and the remaining invalid
// families are completed in T2/T3.
describe("CLI missing-args contract (FR8, FR10)", () => {
  it("prints usage to stderr, leaves stdout empty, and exits 1 with zero arguments", () => {
    const result = runCli([]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(USAGE);
  });
});
