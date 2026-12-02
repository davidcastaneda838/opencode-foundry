import { describe, expect, it } from "vitest";
import { formatGreeting } from "../lib/greet.js";

describe("formatGreeting (FR2, FR3, FR9)", () => {
  it("formats a casual greeting by default", () => {
    expect(formatGreeting("Ada")).toBe("Hello, Ada!");
  });

  it("formats a casual greeting when formal is explicitly false", () => {
    expect(formatGreeting("Ada", false)).toBe("Hello, Ada!");
  });

  it("formats a formal greeting when formal is true", () => {
    expect(formatGreeting("Ada", true)).toBe("Good day, Ada.");
  });

  it("preserves a quoted multi-word name verbatim in both formats", () => {
    expect(formatGreeting("Ada Lovelace")).toBe("Hello, Ada Lovelace!");
    expect(formatGreeting("Ada Lovelace", true)).toBe("Good day, Ada Lovelace.");
  });
});
