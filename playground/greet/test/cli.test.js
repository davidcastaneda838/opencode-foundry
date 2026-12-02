import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../bin/greet.js", import.meta.url));
const USAGE = "Usage: node bin/greet.js <name> [--formal]\n";

describe("CLI missing-name contract (FR6, FR10)", () => {
  it("prints usage to stderr, leaves stdout empty, and exits 1", () => {
    const result = spawnSync(process.execPath, [SCRIPT], {
      encoding: "utf8",
      shell: false,
    });

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(USAGE);
  });
});
