// Foundry core domain types. Pure data — no harness imports (ADR-0001).

/** Lifecycle of one unit of developer work inside a project. */
export type TaskStatus = "pending" | "in_progress" | "blocked" | "done" | "failed";

/** Lifecycle of a project as it moves through the Foundry workflow. */
export type ProjectPhase =
  | "idea" // idea recorded, no spec yet
  | "spec" // architect is producing SPEC.md / TASKS.md
  | "awaiting_plan" // spec written; waiting for owner approval (gate 1)
  | "building" // approved; developer tasks executing
  | "awaiting_qa" // build finished; QA verifying
  | "awaiting_merge" // QA passed; waiting for owner merge approval (gate 2)
  | "merged"; // owner merged the worktree; project complete

/** Events that drive project phase transitions. */
export type WorkflowEvent =
  | "spec_started"
  | "spec_written"
  | "plan_approved"
  | "plan_rejected"
  | "build_completed"
  | "qa_passed"
  | "qa_failed"
  | "merge_approved";

export interface Project {
  id: string;
  name: string;
  phase: ProjectPhase;
  /** Vault/repo path of the idea document, if any. */
  ideaRef?: string;
  /** Path of the approved spec (SPEC.md). */
  specRef?: string;
  /** Path of the task list (TASKS.md). */
  tasksRef?: string;
  /** Worktree directory hosting the build, if created. */
  worktree?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  /** Stable id within the project, e.g. "T1". */
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  /** Task ids that must be done before this one may start. */
  dependsOn: string[];
  /** Reference into the spec (section anchor or path). */
  specRef?: string;
  /** Number of times this task entered in_progress (retry counter). */
  attempts: number;
  /** OpenCode session driving the current/latest attempt. */
  sessionId?: string;
  /** Worktree directory for this task's execution, if isolated. */
  worktree?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
}
