import { describe, expect, it } from "vitest";
import { parseTasksMarkdown } from "../src/tasks-md";

const SAMPLE = `# TASKS — CLI todo app

Spec: \`SPEC.md\` (owner-approved). Execute in order.

- [ ] **T1 — Scaffold the package** · depends-on: none
  - Files: package.json, .gitignore
- [ ] **T2 — Store module** · depends-on: T1
- [ ] **T4 — CLI wiring (bin/todo.js)** · depends-on: T2, T3
- [x] **T5 — Final verification** · depends-on: T4
- Plain bullet that is not a task: - [ ] **not-a-task** without separator text
`;

describe("parseTasksMarkdown", () => {
  it("parses headline tasks with dependencies and status", () => {
    const tasks = parseTasksMarkdown(SAMPLE);
    expect(tasks.map((t) => t.id)).toEqual(["T1", "T2", "T4", "T5"]);
    expect(tasks[0]).toEqual({ id: "T1", title: "Scaffold the package", dependsOn: [], done: false });
    expect(tasks[2].dependsOn).toEqual(["T2", "T3"]);
    expect(tasks[3].done).toBe(true);
  });

  it("returns empty for unparseable input", () => {
    expect(parseTasksMarkdown("nothing to see here")).toEqual([]);
  });
});
