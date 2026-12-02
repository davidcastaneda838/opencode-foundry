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

  it("accepts leading zeros in the count (03 means 3)", () => {
    const result = runCli(["ab", "03"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("ababab\n");
    expect(result.stderr).toBe("");
  });

  it("preserves a quoted multi-word text verbatim (FR7, FR10)", () => {
    const result = runCli(["a b", "2"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("a ba b\n");
    expect(result.stderr).toBe("");
  });

  it("preserves a quoted multi-word text with a separator (FR7, FR10)", () => {
    const result = runCli(["a b", "2", "--sep", "-"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("a b-a b\n");
    expect(result.stderr).toBe("");
  });
});

// Every invocation outside the two valid grammar forms (SPEC "CLI grammar")
// follows the FR8 error contract. Covers each invalid family named in the
// output contract and FR8.
const INVALID_CASES = [
  { label: "zero arguments", args: [] },
  { label: "only one positional", args: ["ab"] },
  { label: "extra positional argument", args: ["ab", "3", "cd"] },
  { label: "count is 0", args: ["ab", "0"] },
  { label: "count is not digits-only", args: ["ab", "abc"] },
  { label: "count is decimal", args: ["ab", "3.5"] },
  { label: "count is scientific notation", args: ["ab", "1e3"] },
  { label: "count is an empty token", args: ["ab", ""] },
  { label: "count is dash-prefixed", args: ["ab", "-3"] },
  { label: "empty text token", args: ["", "3"] },
  { label: "text beginning with -", args: ["-ab", "3"] },
  { label: "unknown --help option", args: ["ab", "3", "--help"] },
  { label: "unknown short option", args: ["ab", "3", "-x"] },
  { label: "--sep without a value", args: ["ab", "3", "--sep"] },
  { label: "duplicate --sep", args: ["ab", "3", "--sep", "-", "--sep", "x"] },
  { label: "--sep before the positionals", args: ["--sep", "-", "ab", "3"] },
  { label: "leftover tokens after --sep value", args: ["ab", "3", "--sep", "-", "cd"] },
];

describe("CLI invalid invocations (FR8, FR10)", () => {
  it.each(INVALID_CASES)("$label: usage on stderr, empty stdout, exit 1", ({ args }) => {
    const result = runCli(args);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(USAGE);
  });
});
