// Workflow state machines — the workflow rules live here and nowhere else.
// The orchestrator (plugin) may only change phase/status through these
// functions, which is what makes runs resumable and auditable.

import type { ProjectPhase, TaskStatus, WorkflowEvent } from "./types";

export class WorkflowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkflowError";
  }
}

/**
 * Project phase transitions. Ordered by the Phase 0 loop:
 * idea → spec → awaiting_plan (gate) → building → awaiting_qa →
 * awaiting_merge (gate) → merged. Rejection and QA failure loop back.
 */
const PHASE_TRANSITIONS: Record<ProjectPhase, Partial<Record<WorkflowEvent, ProjectPhase>>> = {
  idea: { spec_started: "spec" },
  spec: { spec_written: "awaiting_plan" },
  awaiting_plan: { plan_approved: "building", plan_rejected: "idea" },
  building: { build_completed: "awaiting_qa" },
  awaiting_qa: { qa_passed: "awaiting_merge", qa_failed: "building" },
  awaiting_merge: { merge_approved: "merged" },
  merged: {},
};

/** Apply an event to a phase, returning the next phase. Throws on illegal moves. */
export function transitionPhase(phase: ProjectPhase, event: WorkflowEvent): ProjectPhase {
  const next = PHASE_TRANSITIONS[phase][event];
  if (!next) {
    throw new WorkflowError(`illegal workflow transition: ${phase} --${event}--> ?`);
  }
  return next;
}

/** Non-throwing predicate form of {@link transitionPhase}. */
export function canPhase(phase: ProjectPhase, event: WorkflowEvent): boolean {
  return PHASE_TRANSITIONS[phase][event] !== undefined;
}

/**
 * Task status transitions. `done` is terminal; `failed` may be retried
 * (back to pending, or straight back to in_progress). Same→same is a legal
 * no-op so retried orchestrations can re-assert status safely.
 */
const TASK_TRANSITIONS: Record<TaskStatus, readonly TaskStatus[]> = {
  pending: ["in_progress"],
  in_progress: ["done", "failed", "blocked"],
  blocked: ["pending", "in_progress"],
  failed: ["pending", "in_progress"],
  done: [],
};

export function transitionTask(from: TaskStatus, to: TaskStatus): TaskStatus {
  if (from === to) return to;
  if (!TASK_TRANSITIONS[from].includes(to)) {
    throw new WorkflowError(`illegal task transition: ${from} -> ${to}`);
  }
  return to;
}
