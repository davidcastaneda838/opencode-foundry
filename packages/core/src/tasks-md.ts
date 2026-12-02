// Parser for the architect's TASKS.md headline format (Phase 0 convention):
//
//   - [ ] **T1 — Scaffold the package** · depends-on: none
//   - [ ] **T4 — CLI wiring** · depends-on: T2, T3
//   - [x] **T5 — Final verification** · depends-on: T4
//
// Deliberately strict: only headline lines parse; nested task bodies are
// prose for agents, not data. If parsing yields nothing, the orchestrator
// must stop and report instead of guessing.

export interface TaskSpec {
  id: string;
  title: string;
  dependsOn: string[];
  done: boolean;
}

const HEADLINE =
  /^- \[([ xX])\]\s+\*\*([A-Za-z0-9_-]+)\s+—\s+(.+?)\*\*(?:\s+·\s+depends-on:\s*([^·\n]*))?/gm;

export function parseTasksMarkdown(markdown: string): TaskSpec[] {
  const specs: TaskSpec[] = [];
  for (const m of markdown.matchAll(HEADLINE)) {
    const dependsRaw = (m[4] ?? "none").trim();
    specs.push({
      id: m[2],
      title: m[3].trim(),
      dependsOn: /^none$/i.test(dependsRaw)
        ? []
        : dependsRaw
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
      done: m[1].toLowerCase() === "x",
    });
  }
  return specs;
}
