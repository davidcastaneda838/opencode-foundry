import { describe, expect, it } from "vitest";
import { joinRepeats } from "../lib/repeat.js";

describe("joinRepeats (FR2, FR3, FR4, FR9)", () => {
  it("repeats with the default empty separator (FR2)", () => {
    expect(joinRepeats("ab", 3)).toBe("ababab");
  });

  it("repeats with an explicit separator between copies (FR3)", () => {
    expect(joinRepeats("ab", 3, "-")).toBe("ab-ab-ab");
  });

  it("treats an explicit empty-string separator like the default (FR2)", () => {
    expect(joinRepeats("ab", 3, "")).toBe("ababab");
  });

  it("never pads a single copy with the separator (FR4)", () => {
    expect(joinRepeats("ab", 1, "-")).toBe("ab");
  });

  it("preserves a quoted multi-word text verbatim (FR7, FR9)", () => {
    expect(joinRepeats("a b", 2, "-")).toBe("a b-a b");
  });
});
