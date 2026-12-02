// QA additions (QA-REPORT.md): boundary rules stated in the SPEC grammar that
// the pre-existing suite did not automate. Written by QA; no product files or
// existing tests were modified. Same style as cli.test.js: spawnSync on
// process.execPath with the absolute script path and no shell.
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

describe("QA audit: separator taken verbatim (SPEC CLI grammar)", () => {
  it("accepts a dash-prefixed separator value (--sep --)", () => {
    const result = runCli(["ab", "3", "--sep", "--"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("ab--ab--ab\n");
    expect(result.stderr).toBe("");
  });
});

describe("QA audit: leading zeros with a separator (SPEC CLI grammar)", () => {
  it("treats 007 as 7 copies (--sep -)", () => {
    const result = runCli(["ab", "007", "--sep", "-"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("ab-ab-ab-ab-ab-ab-ab\n");
    expect(result.stderr).toBe("");
  });
});

describe("QA audit: --sep=value syntax is not supported (SPEC non-goal)", () => {
  it("rejects an inline --sep=<value> token", () => {
    const result = runCli(["ab", "3", "--sep=x"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(USAGE);
  });
});

describe("QA audit: count is ASCII digits only (SPEC CLI grammar)", () => {
  it("rejects a Unicode-digit count token", () => {
    const result = runCli(["ab", "٣"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(USAGE);
  });
});

describe("QA audit: minimal valid invocation (FR5 boundary)", () => {
  it("prints one copy with the default separator for count 1", () => {
    const result = runCli(["ab", "1"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("ab\n");
    expect(result.stderr).toBe("");
  });
});
