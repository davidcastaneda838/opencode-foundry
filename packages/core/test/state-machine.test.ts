import { describe, expect, it } from "vitest";
import {
  canPhase,
  transitionPhase,
  transitionTask,
  WorkflowError,
} from "../src/state-machine";
import type { ProjectPhase, WorkflowEvent } from "../src/types";

const HAPPY_PATH: ReadonlyArray<[ProjectPhase, WorkflowEvent, ProjectPhase]> = [
  ["idea", "spec_started", "spec"],
  ["spec", "spec_written", "awaiting_plan"],
  ["awaiting_plan", "plan_approved", "building"],
  ["building", "build_completed", "awaiting_qa"],
  ["awaiting_qa", "qa_passed", "awaiting_merge"],
  ["awaiting_merge", "merge_approved", "merged"],
];

describe("project phase machine", () => {
  it("walks the Phase 0 loop end to end", () => {
    let phase: ProjectPhase = "idea";
    for (const [from, event, to] of HAPPY_PATH) {
      expect(phase).toBe(from);
      phase = transitionPhase(phase, event);
      expect(phase).toBe(to);
    }
    expect(phase).toBe("merged");
  });

  it("loops rejected plans back to idea", () => {
    expect(transitionPhase("awaiting_plan", "plan_rejected")).toBe("idea");
  });

  it("loops failed QA back to building", () => {
    expect(transitionPhase("awaiting_qa", "qa_failed")).toBe("building");
  });

  it("throws on illegal transitions", () => {
    expect(() => transitionPhase("idea", "merge_approved")).toThrow(WorkflowError);
    expect(() => transitionPhase("merged", "spec_started")).toThrow(WorkflowError);
    expect(() => transitionPhase("building", "plan_approved")).toThrow(WorkflowError);
  });

  it("canPhase reports without throwing", () => {
    expect(canPhase("building", "build_completed")).toBe(true);
    expect(canPhase("building", "merge_approved")).toBe(false);
    expect(canPhase("merged", "merge_approved")).toBe(false);
  });
});

describe("task status machine", () => {
  it("allows pending -> in_progress -> done", () => {
    expect(transitionTask("pending", "in_progress")).toBe("in_progress");
    expect(transitionTask("in_progress", "done")).toBe("done");
  });

  it("allows blocking and unblocking", () => {
    expect(transitionTask("in_progress", "blocked")).toBe("blocked");
    expect(transitionTask("blocked", "in_progress")).toBe("in_progress");
    expect(transitionTask("blocked", "pending")).toBe("pending");
  });

  it("allows retry from failed", () => {
    expect(transitionTask("failed", "pending")).toBe("pending");
    expect(transitionTask("failed", "in_progress")).toBe("in_progress");
  });

  it("treats same-to-same as a legal no-op", () => {
    expect(transitionTask("in_progress", "in_progress")).toBe("in_progress");
  });

  it("treats done as terminal", () => {
    expect(() => transitionTask("done", "pending")).toThrow(WorkflowError);
    expect(() => transitionTask("done", "in_progress")).toThrow(WorkflowError);
  });

  it("rejects skipping the start", () => {
    expect(() => transitionTask("pending", "done")).toThrow(WorkflowError);
  });
});
