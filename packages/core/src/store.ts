// Storage port + repositories. The KV port is deliberately shaped like
// OpenCode's plugin `ctx.storage` (get/set/remove/scan-by-prefix) so the
// plugin adapter is a pass-through and core never imports the harness
// (ADR-0001 consequence). Core ships an in-memory KV for tests and for
// anyone embedding Foundry elsewhere.

import type { Project, Task, TaskStatus } from "./types";
import { transitionPhase, transitionTask, WorkflowError } from "./state-machine";

export interface KVEntry {
  key: string;
  value: unknown;
}

export interface KV {
  get(key: string): Promise<unknown | undefined>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
  /** All entries whose key starts with `prefix`. */
  scan(prefix: string): Promise<KVEntry[]>;
}

/** Canonical key layout. Keep prefixes stable — stored data outlives code. */
export const key = {
  project: (projectId: string) => `project/${projectId}`,
  task: (projectId: string, taskId: string) => `project/${projectId}/task/${taskId}`,
  taskPrefix: (projectId: string) => `project/${projectId}/task/`,
  index: () => "index/projects",
};

export type Clock = () => string;

export const defaultClock: Clock = () => new Date().toISOString();

/** Minimal in-memory KV — the reference implementation and test double. */
export class MemoryKV implements KV {
  private map = new Map<string, unknown>();

  async get(k: string): Promise<unknown | undefined> {
    return this.map.get(k);
  }

  async set(k: string, value: unknown): Promise<void> {
    this.map.set(k, value);
  }

  async remove(k: string): Promise<void> {
    this.map.delete(k);
  }

  async scan(prefix: string): Promise<KVEntry[]> {
    return [...this.map.entries()]
      .filter(([k]) => k.startsWith(prefix))
      .map(([k, value]) => ({ key: k, value }));
  }
}

export class ProjectRepo {
  constructor(
    private readonly kv: KV,
    private readonly clock: Clock = defaultClock,
  ) {}

  async create(input: { id: string; name: string; ideaRef?: string }): Promise<Project> {
    if (await this.get(input.id)) {
      throw new Error(`project already exists: ${input.id}`);
    }
    const now = this.clock();
    const project: Project = {
      id: input.id,
      name: input.name,
      phase: "idea",
      ideaRef: input.ideaRef,
      createdAt: now,
      updatedAt: now,
    };
    await this.kv.set(key.project(project.id), project);
    const index = ((await this.kv.get(key.index())) as string[] | undefined) ?? [];
    await this.kv.set(key.index(), [...index, project.id]);
    return project;
  }

  async get(id: string): Promise<Project | undefined> {
    return (await this.kv.get(key.project(id))) as Project | undefined;
  }

  /** Read-clone-mutate-write; stamps updatedAt. */
  async update(id: string, mutate: (draft: Project) => Project): Promise<Project> {
    const current = await this.get(id);
    if (!current) throw new Error(`unknown project: ${id}`);
    const next = mutate(structuredClone(current));
    next.updatedAt = this.clock();
    await this.kv.set(key.project(id), next);
    return next;
  }

  /** Move the project phase through the workflow machine. */
  async transition(id: string, event: Parameters<typeof transitionPhase>[1]): Promise<Project> {
    return this.update(id, (draft) => ({ ...draft, phase: transitionPhase(draft.phase, event) }));
  }

  async list(): Promise<Project[]> {
    const ids = ((await this.kv.get(key.index())) as string[] | undefined) ?? [];
    const projects = await Promise.all(ids.map((id) => this.get(id)));
    return projects.filter((p): p is Project => p !== undefined);
  }
}

export class TaskRepo {
  constructor(
    private readonly kv: KV,
    private readonly clock: Clock = defaultClock,
  ) {}

  async create(
    projectId: string,
    input: { id: string; title: string; dependsOn?: string[]; specRef?: string },
  ): Promise<Task> {
    if (await this.get(projectId, input.id)) {
      throw new Error(`task already exists: ${projectId}/${input.id}`);
    }
    const now = this.clock();
    const task: Task = {
      id: input.id,
      projectId,
      title: input.title,
      status: "pending",
      dependsOn: input.dependsOn ?? [],
      specRef: input.specRef,
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    };
    await this.kv.set(key.task(projectId, task.id), task);
    return task;
  }

  async get(projectId: string, id: string): Promise<Task | undefined> {
    return (await this.kv.get(key.task(projectId, id))) as Task | undefined;
  }

  async update(projectId: string, id: string, mutate: (draft: Task) => Task): Promise<Task> {
    const current = await this.get(projectId, id);
    if (!current) throw new Error(`unknown task: ${projectId}/${id}`);
    const next = mutate(structuredClone(current));
    next.updatedAt = this.clock();
    await this.kv.set(key.task(projectId, id), next);
    return next;
  }

  /** Move a task through the task machine; entering in_progress counts an attempt. */
  async setStatus(projectId: string, id: string, status: TaskStatus): Promise<Task> {
    return this.update(projectId, id, (draft) => {
      const nextStatus = transitionTask(draft.status, status);
      const next = { ...draft, status: nextStatus };
      if (nextStatus === "in_progress") next.attempts = draft.attempts + 1;
      return next;
    });
  }

  async list(projectId: string): Promise<Task[]> {
    const entries = await this.kv.scan(key.taskPrefix(projectId));
    return entries
      .map((e) => e.value as Task)
      .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  }
}

/** Thrown by setStatus/repo methods on illegal workflow moves. */
export { WorkflowError };

/**
 * Orchestration helper: the first pending task (by id order) whose
 * dependencies are all done. Returns undefined when nothing is ready.
 */
export function pickNextTask(tasks: Task[]): Task | undefined {
  const done = new Set(tasks.filter((t) => t.status === "done").map((t) => t.id));
  return tasks.find(
    (t) => t.status === "pending" && t.dependsOn.every((dep) => done.has(dep)),
  );
}
