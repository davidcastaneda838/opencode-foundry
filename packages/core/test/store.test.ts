import { describe, expect, it } from "vitest";
import {
  key,
  MemoryKV,
  pickNextTask,
  ProjectRepo,
  TaskRepo,
  WorkflowError,
} from "../src/store";
import type { Task } from "../src/types";

describe("MemoryKV", () => {
  it("sets, gets, scans by prefix, and removes", async () => {
    const kv = new MemoryKV();
    await kv.set("a/1", { x: 1 });
    await kv.set("a/2", { x: 2 });
    await kv.set("b/1", 3);

    expect(await kv.get("a/1")).toEqual({ x: 1 });
    expect((await kv.scan("a/")).map((e) => e.key).sort()).toEqual(["a/1", "a/2"]);
    expect(await kv.scan("zzz/")).toEqual([]);

    await kv.remove("a/1");
    expect(await kv.get("a/1")).toBeUndefined();
  });
});

describe("key layout", () => {
  it("nests task keys under their project prefix", () => {
    expect(key.project("p1")).toBe("project/p1");
    expect(key.task("p1", "T1")).toBe("project/p1/task/T1");
    expect(key.taskPrefix("p1")).toBe("project/p1/task/");
  });
});

describe("ProjectRepo", () => {
  it("creates with phase idea, indexes, and refuses duplicates", async () => {
    const repo = new ProjectRepo(new MemoryKV());
    const p = await repo.create({ id: "p1", name: "todo", ideaRef: "playground/todo/IDEA.md" });
    expect(p.phase).toBe("idea");
    await expect(repo.create({ id: "p1", name: "dup" })).rejects.toThrow(/already exists/);
    expect((await repo.list()).map((x) => x.id)).toEqual(["p1"]);
  });

  it("updates clone-and-write and stamps updatedAt", async () => {
    let t = 0;
    const repo = new ProjectRepo(new MemoryKV(), () => `t${t++}`);
    await repo.create({ id: "p1", name: "todo" });
    const updated = await repo.update("p1", (d) => ({ ...d, specRef: "SPEC.md" }));
    expect(updated.specRef).toBe("SPEC.md");
    expect(updated.updatedAt).toBe("t1");
    expect(updated.createdAt).toBe("t0");
  });

  it("drives phase transitions through the workflow machine", async () => {
    const repo = new ProjectRepo(new MemoryKV());
    await repo.create({ id: "p1", name: "todo" });
    await repo.transition("p1", "spec_started");
    await repo.transition("p1", "spec_written");
    await repo.transition("p1", "plan_approved");
    expect((await repo.get("p1"))?.phase).toBe("building");
    await expect(repo.transition("p1", "merge_approved")).rejects.toThrow(WorkflowError);
  });

  it("throws when updating an unknown project", async () => {
    const repo = new ProjectRepo(new MemoryKV());
    await expect(repo.update("nope", (d) => d)).rejects.toThrow(/unknown project/);
  });
});

describe("TaskRepo", () => {
  it("creates pending tasks and lists them in id order", async () => {
    const tasks = new TaskRepo(new MemoryKV());
    await tasks.create("p1", { id: "T2", title: "wire" });
    await tasks.create("p1", { id: "T10", title: "later" });
    await tasks.create("p1", { id: "T1", title: "first" });
    expect((await tasks.list("p1")).map((t) => t.id)).toEqual(["T1", "T2", "T10"]);
  });

  it("counts attempts on entering in_progress", async () => {
    const tasks = new TaskRepo(new MemoryKV());
    await tasks.create("p1", { id: "T1", title: "scaffold" });
    expect((await tasks.setStatus("p1", "T1", "in_progress")).attempts).toBe(1);
    await tasks.setStatus("p1", "T1", "failed");
    expect((await tasks.setStatus("p1", "T1", "in_progress")).attempts).toBe(2);
  });

  it("enforces legal transitions and terminal done", async () => {
    const tasks = new TaskRepo(new MemoryKV());
    await tasks.create("p1", { id: "T1", title: "scaffold" });
    await tasks.setStatus("p1", "T1", "in_progress");
    await tasks.setStatus("p1", "T1", "done");
    await expect(tasks.setStatus("p1", "T1", "pending")).rejects.toThrow(WorkflowError);
    await expect(tasks.setStatus("p1", "T1", "in_progress")).rejects.toThrow(WorkflowError);
  });

  it("rejects duplicate ids and unknown updates", async () => {
    const tasks = new TaskRepo(new MemoryKV());
    await tasks.create("p1", { id: "T1", title: "a" });
    await expect(tasks.create("p1", { id: "T1", title: "b" })).rejects.toThrow(/already exists/);
    await expect(tasks.update("p1", "T9", (d) => d)).rejects.toThrow(/unknown task/);
  });
});

describe("pickNextTask", () => {
  const mk = (id: string, status: Task["status"], dependsOn: string[] = []): Task => ({
    id,
    projectId: "p1",
    title: id,
    status,
    dependsOn,
    attempts: 0,
    createdAt: "t",
    updatedAt: "t",
  });

  it("returns the first pending task whose dependencies are done", () => {
    const tasks = [
      mk("T1", "done"),
      mk("T2", "pending", ["T1"]),
      mk("T3", "pending", ["T1", "T2"]),
    ];
    expect(pickNextTask(tasks)?.id).toBe("T2");
  });

  it("skips tasks with unfinished dependencies", () => {
    const tasks = [mk("T1", "in_progress"), mk("T2", "pending", ["T1"]), mk("T3", "pending")];
    expect(pickNextTask(tasks)?.id).toBe("T3");
  });

  it("returns undefined when nothing is ready", () => {
    const tasks = [mk("T1", "in_progress"), mk("T2", "pending", ["T1"])];
    expect(pickNextTask(tasks)).toBeUndefined();
  });

  it("ignores done and failed tasks", () => {
    const tasks = [mk("T1", "done"), mk("T2", "failed")];
    expect(pickNextTask(tasks)).toBeUndefined();
  });
});
