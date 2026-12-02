// Foundry — OpenCode plugin, server part. Phase 1, increment 1:
//
//   - registers the architect/developer/qa agents (by id, overriding the
//     Phase 0 .md definitions while loaded; those remain the toggle-off
//     fallback)
//   - /foundry-new, /foundry-plan, /foundry-run, /foundry-approve,
//     /foundry-status commands
//   - task state in ctx.storage via the core KV port; project phases move
//     only through the core workflow state machines
//   - increment 2: each project's build runs in ONE worktree (created on
//     the first /foundry-run, reused for all sequential tasks — per-task
//     worktrees would break dependency chains; parallel per-task isolation
//     is Phase 3). Developer sessions bind location/agent/model at create
//     time (spike-verified) and create the build branch themselves: the
//     worktree API's `branch` requires an already-existing ref
//   - stored file refs (ideaRef/specRef/tasksRef) are project-relative
//     display strings; plugin-side file access resolves them against
//     ctx.location.directory, never process.cwd() (ADR-0003)
//   - /foundry-reset retries a failed/blocked task (state machine allows
//     failed -> pending; interrupted in_progress tasks settle to failed
//     via /foundry-run first)
//   - a "model" plugin option ("providerID/modelID") pins spawned agent
//     sessions to an explicit model; without it they inherit the location
//     default, which may be a free/queued variant that wedges long turns
//
// The host context is typed structurally (see Ctx) on purpose: the plugin
// must not depend on unpublished SDK type names, and each host API used here
// is verified against the plugin server docs. Marker scraping of transcripts
// (settleTask) is deliberately crude but schema-independent.

import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { Plugin } from "@opencode/plugin";
import {
  parseTasksMarkdown,
  pickNextTask,
  ProjectRepo,
  TaskRepo,
  type KV,
  type Project,
  type Task,
} from "foundry-core";
import { AGENTS } from "./agents";
import { kvFromStorage, type HostStorage } from "./kv";
import { resolveRef } from "./paths";

// ---------------------------------------------------------------------------
// Structural host types (verified against https://opencode.ai/docs/build/plugins/server)
// ---------------------------------------------------------------------------

interface AgentEditor {
  update(id: string, update: (agent: Record<string, unknown>) => void): void;
}

interface CommandEditor {
  add(definition: {
    name: string;
    description?: string;
    execute: (invocation: { sessionID: string; prompt: { text: string } }) => Promise<void>;
  }): void;
}

interface Ctx {
  // Verified against https://opencode.ai/docs/build/plugins/server:
  // ctx.location describes where this plugin instance is loaded. The
  // server process's own CWD is the background service's CWD, NOT the
  // project's — file refs must resolve against location.directory
  // (ADR-0003), never process.cwd().
  location: { directory: string; project: { id: string } };
  options?: { model?: string };
  storage: HostStorage;
  agent: { transform(callback: (editor: AgentEditor) => void): Promise<unknown> };
  command: { transform(callback: (editor: CommandEditor) => void): Promise<unknown> };
  session: {
    create(input?: {
      title?: string;
      location?: { directory: string };
      agent?: string;
      model?: { providerID: string; id: string };
    }): Promise<{ id: string }>;
    prompt(input: { sessionID: string; text: string }): Promise<unknown>;
    wait(input: { sessionID: string }): Promise<void>;
    synthetic(input: { sessionID: string; text: string }): Promise<unknown>;
    context(input: { sessionID: string }): Promise<unknown>;
  };
  // Verified against the plugin server docs (Worktree operations) and the
  // /api/worktree schema: create needs only projectID + name; `branch` must
  // reference an EXISTING ref (spike: "fatal: invalid reference"), so the
  // plugin never passes it — the developer session creates the branch.
  worktree: {
    create(input: { projectID: string; name: string }): Promise<{ directory: string }>;
    remove(input: { projectID: string; directory: string; force: boolean }): Promise<unknown>;
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "project";

/** Last "TASK DONE: <id>" / "TASK FAILED: <id>" marker in a session transcript. */
function lastMarker(transcript: unknown): { outcome: "done" | "failed"; taskId: string } | undefined {
  const blob = JSON.stringify(transcript);
  const matches = [...blob.matchAll(/TASK (DONE|FAILED): ?([A-Za-z0-9_-]+)/g)];
  const last = matches.at(-1);
  if (!last) return undefined;
  return { outcome: last[1] === "DONE" ? "done" : "failed", taskId: last[2] };
}

/** Parse a "providerID/modelID" plugin option. Model ids may themselves
 * contain "/", so split on the first slash only. Returns undefined when
 * absent or malformed (sessions then keep the location default model). */
function parseModelRef(raw: string | undefined): { providerID: string; id: string } | undefined {
  if (!raw) return undefined;
  const idx = raw.indexOf("/");
  if (idx <= 0 || idx === raw.length - 1) return undefined;
  return { providerID: raw.slice(0, idx), id: raw.slice(idx + 1) };
}

function taskTally(tasks: Task[]): string {
  const done = tasks.filter((t) => t.status === "done").length;
  const current = tasks.find((t) => t.status === "in_progress");
  const failed = tasks.filter((t) => t.status === "failed").length;
  const bits = [`${done}/${tasks.length} done`];
  if (current) bits.push(`${current.id} in_progress (session ${current.sessionId ?? "?"})`);
  if (failed) bits.push(`${failed} failed`);
  return bits.join(", ");
}

// ---------------------------------------------------------------------------
// Plugin
// ---------------------------------------------------------------------------

export default Plugin.define({
  id: "foundry",
  async setup(host) {
    const ctx = host as unknown as Ctx;
    const root = ctx.location.directory;
    const projectID = ctx.location.project.id;
    // Spawned sessions default to the location's default model, which may be
    // an unsuitable free/queued variant that wedges long agent turns. A
    // "model" plugin option ("providerID/modelID") pins them explicitly.
    const model = parseModelRef(ctx.options?.model);
    const kv: KV = kvFromStorage(ctx.storage);
    const projects = new ProjectRepo(kv);
    const tasks = new TaskRepo(kv);

    // --- Agents ------------------------------------------------------------

    await ctx.agent.transform((editor) => {
      for (const [id, def] of Object.entries(AGENTS)) {
        editor.update(id, (agent) => {
          agent.description = def.description;
          agent.system = def.system;
          agent.mode = "all";
        });
      }
    });

    // --- Shared command helpers --------------------------------------------

    const say = (sessionID: string, text: string) => ctx.session.synthetic({ sessionID, text });
    const fail = (sessionID: string, err: unknown) =>
      say(sessionID, `Foundry error: ${err instanceof Error ? err.message : String(err)}`);

    const firstArg = (text: string) => text.trim().split(/\s+/).filter(Boolean)[0];

    const loadProject = async (sessionID: string, raw: string | undefined) => {
      if (!raw) {
        await say(sessionID, "Usage: provide a project id (see /foundry-status).");
        return undefined;
      }
      const project = await projects.get(raw);
      if (!project) await say(sessionID, `Unknown Foundry project: ${raw}`);
      return project;
    };

    /** Wait for a task's session to finish and record the outcome. Skips when
     * the task is no longer in_progress (a previous settle already ran). */
    const settleTask = async (projectId: string, taskId: string, sessionId: string) => {
      const task = await tasks.get(projectId, taskId);
      if (!task || task.status !== "in_progress") return;
      let marker: ReturnType<typeof lastMarker>;
      try {
        await ctx.session.wait({ sessionID: sessionId });
        marker = lastMarker(await ctx.session.context({ sessionID: sessionId }));
      } catch (err) {
        marker = { outcome: "failed", taskId }; // session gone: treat as failure
        await tasks.update(projectId, taskId, (t) => ({
          ...t,
          error: `session error: ${err instanceof Error ? err.message : String(err)}`,
        }));
      }
      if (marker && marker.taskId !== taskId) {
        // Model finished but reported a different id — treat as failed attempt.
        await tasks.update(projectId, taskId, (t) => ({
          ...t,
          error: `session reported ${marker.taskId}, expected ${taskId}`,
        }));
        await tasks.setStatus(projectId, taskId, "failed");
        return;
      }
      if (!marker || marker.outcome === "failed") {
        const reason = marker ? "task reported failure" : "no TASK DONE/FAILED marker in transcript";
        await tasks.update(projectId, taskId, (t) => ({ ...t, error: reason }));
        await tasks.setStatus(projectId, taskId, "failed");
        return;
      }
      await tasks.setStatus(projectId, taskId, "done");
    };

    /** The project's build worktree: created on first use, reused for every
     * sequential task — one branch carries the whole build, and merging it
     * is the owner's gate-2 decision (per-task worktrees would fork each
     * task from HEAD and break dependency chains). If a stale directory
     * lingers under the same name, the strategy mangles the path and we
     * store whatever it returned. */
    const ensureBuildWorktree = async (projectId: string): Promise<string> => {
      const project = await projects.get(projectId);
      if (!project) throw new Error(`unknown project: ${projectId}`);
      if (project.worktree) {
        try {
          await access(project.worktree);
          return project.worktree;
        } catch {
          // stale record (removed out-of-band) — fall through and recreate
        }
      }
      const created = await ctx.worktree.create({ projectID, name: `${projectId}/build` });
      await projects.update(projectId, (d) => ({ ...d, worktree: created.directory }));
      return created.directory;
    };

    /** Start (or resume) one task in a developer session bound to the build
     * worktree. Fire-and-forget: the command returns immediately; completion
     * settles the task record. */
    const startTask = async (
      projectId: string,
      task: Task,
      worktreeDir: string,
      plan: { spec: string; tasks: string },
    ) => {
      const started = await tasks.setStatus(projectId, task.id, "in_progress");
      const branch = `foundry/${projectId}`;
      const session = await ctx.session.create({
        title: `foundry: ${projectId}/${task.id} ${task.title}`,
        location: { directory: worktreeDir },
        agent: "developer",
        ...(model ? { model } : {}),
      });
      await tasks.update(projectId, task.id, (t) => ({ ...t, sessionId: session.id }));
      await ctx.session.prompt({
        sessionID: session.id,
        text: [
          `Your work directory is the task worktree: ${worktreeDir} (a fresh checkout, detached HEAD).`,
          `Switch to the build branch first — create it if missing: git checkout -b ${branch} (on a retry: git checkout ${branch}, then clean up leftovers from the failed attempt; check git status first).`,
          `The approved plan lives in the canonical checkout — read (never modify) these absolute paths:`,
          `  SPEC:  ${plan.spec}`,
          `  TASKS: ${plan.tasks}`,
          `If SPEC.md/TASKS.md are absent in the worktree (uncommitted in canonical), copy them in, commit them as your first commit, and tick the ${task.id} checkbox in the worktree copy of TASKS.md.`,
          `Execute ONLY task ${task.id} (its depends-on entries are already satisfied).`,
          `Install dependencies in the worktree first if needed (node_modules is not checked in; npm.ps1 may be policy-blocked on Windows — use npm.cmd).`,
          `Keep the test suite green, commit small and often on ${branch}. Never touch the canonical checkout at ${root}. Never push.`,
          `Finish your final message with exactly one line:`,
          `"TASK DONE: ${task.id}" on success, or "TASK FAILED: ${task.id}: <reason>" on failure.`,
        ].join("\n"),
      });
      void (async () => {
        try {
          await ctx.session.wait({ sessionID: session.id });
          await settleTask(projectId, task.id, session.id);
        } catch (err) {
          await tasks
            .update(projectId, task.id, (t) => ({
              ...t,
              error: `orchestration error: ${err instanceof Error ? err.message : String(err)}`,
            }))
            .catch(() => undefined);
          await tasks.setStatus(projectId, task.id, "failed").catch(() => undefined);
        }
      })();
      return started;
    };

    // --- Commands ------------------------------------------------------------

    await ctx.command.transform((editor) => {
      editor.add({
        name: "foundry-new",
        description: "Foundry: register a project from an idea file (/foundry-new <ideaPath> [name])",
        execute: async ({ sessionID, prompt }) => {
          try {
            const args = prompt.text.trim().split(/\s+/).filter(Boolean);
            if (args.length === 0) {
              await say(sessionID, "Usage: /foundry-new <ideaPath> [name]");
              return;
            }
            const ideaRef = args[0];
            const fallback = slug(ideaRef.replace(/^playground\//, "").replace(/\/IDEA\.md$/i, ""));
            const project = await projects.create({
              id: slug(args[1] ?? fallback),
              name: args[1] ?? fallback,
              ideaRef,
            });
            await say(
              sessionID,
              `Foundry project created: ${project.id} (idea: ${ideaRef}).\nNext: /foundry-plan ${project.id}`,
            );
          } catch (err) {
            await fail(sessionID, err);
          }
        },
      });

      editor.add({
        name: "foundry-plan",
        description: "Foundry: have the architect produce SPEC.md + TASKS.md (/foundry-plan <projectId>)",
        execute: async ({ sessionID, prompt }) => {
          try {
            const project = await loadProject(sessionID, firstArg(prompt.text));
            if (!project) return;
            if (project.phase !== "idea") {
              await say(
                sessionID,
                `Project ${project.id} is in phase "${project.phase}" — /foundry-plan applies to phase "idea".`,
              );
              return;
            }
            if (!project.ideaRef) {
              await say(sessionID, `Project ${project.id} has no ideaRef.`);
              return;
            }
            const appDir = path.dirname(project.ideaRef).replace(/\\/g, "/");
            const specRef = `${appDir}/SPEC.md`;
            const tasksRef = `${appDir}/TASKS.md`;
            await projects.transition(project.id, "spec_started");
            await projects.update(project.id, (d) => ({ ...d, specRef, tasksRef }));

            const session = await ctx.session.create({
              title: `foundry: plan ${project.name}`,
              agent: "architect",
              ...(model ? { model } : {}),
            });
            await ctx.session.prompt({
              sessionID: session.id,
              text: [
                `Read ${project.ideaRef} and produce the build plan exactly as your role defines:`,
                `write ${specRef} and ${tasksRef} (follow AGENTS.md).`,
                `Ask questions only if something blocks a usable spec.`,
              ].join("\n"),
            });
            await ctx.session.wait({ sessionID: session.id });
            await projects.transition(project.id, "spec_written");
            await say(
              sessionID,
              `Foundry: plan written for ${project.id} (architect session ${session.id}).\nReview ${specRef} and ${tasksRef}, then: /foundry-approve ${project.id}`,
            );
          } catch (err) {
            await fail(sessionID, err);
          }
        },
      });

      editor.add({
        name: "foundry-approve",
        description:
          "Foundry: record an owner gate decision (/foundry-approve <projectId> [reject]) — plan, QA, and merge gates",
        execute: async ({ sessionID, prompt }) => {
          try {
            const project = await loadProject(sessionID, firstArg(prompt.text));
            if (!project) return;
            if (project.phase === "awaiting_plan") {
              await projects.transition(project.id, "plan_approved");
              await say(
                sessionID,
                `Foundry: gate 1 passed — plan for ${project.id} approved, build phase started.\nNext: /foundry-run ${project.id} (repeat as tasks complete; /foundry-status ${project.id} to watch).`,
              );
              return;
            }
            if (project.phase === "awaiting_qa") {
              // QA gate (the third owner decision point): approve fires
              // qa_passed -> awaiting_merge; an explicit reject fires
              // qa_failed -> building so fixes can re-enter the run loop.
              if (/\b(reject|fail(ed)?)\b/i.test(prompt.text)) {
                await projects.transition(project.id, "qa_failed");
                await say(
                  sessionID,
                  `Foundry: QA gate failed — ${project.id} is back in "building". Address the findings, then /foundry-run ${project.id}.`,
                );
                return;
              }
              await projects.transition(project.id, "qa_passed");
              await say(
                sessionID,
                `Foundry: QA gate passed — ${project.id} is at the merge gate. Merge when satisfied, then /foundry-approve ${project.id} to record it.`,
              );
              return;
            }
            if (project.phase === "awaiting_merge") {
              const merged = await projects.transition(project.id, "merge_approved");
              // Best-effort worktree cleanup. The build branch survives in
              // the repository (worktree removal never deletes refs), so
              // removing the directory never discards committed work; a
              // lingering process lock only defers directory cleanup.
              let cleanupNote = "";
              if (merged.worktree) {
                try {
                  await ctx.worktree.remove({
                    projectID,
                    directory: merged.worktree,
                    force: false,
                  });
                  await projects.update(project.id, (d) => ({ ...d, worktree: undefined }));
                  cleanupNote = " Build worktree removed.";
                } catch (err) {
                  cleanupNote = ` Build worktree cleanup deferred (${
                    err instanceof Error ? err.message : String(err)
                  }) — the branch is safe; remove the directory later or reuse it.`;
                }
              }
              await say(
                sessionID,
                `Foundry: gate 2 recorded — ${project.id} marked merged. (Owner performs the git merge; the plugin records the decision.)${cleanupNote}`,
              );
              return;
            }
            await say(
              sessionID,
              `Nothing to approve: ${project.id} is in phase "${project.phase}". Gates apply at "awaiting_plan", "awaiting_qa", and "awaiting_merge".`,
            );
          } catch (err) {
            await fail(sessionID, err);
          }
        },
      });

      editor.add({
        name: "foundry-run",
        description: "Foundry: run the next ready task for a project (/foundry-run <projectId>)",
        execute: async ({ sessionID, prompt }) => {
          try {
            const project = await loadProject(sessionID, firstArg(prompt.text));
            if (!project) return;
            if (project.phase !== "building") {
              await say(
                sessionID,
                `Project ${project.id} is in phase "${project.phase}" — /foundry-run applies to phase "building" (approve the plan first).`,
              );
              return;
            }
            if (!project.tasksRef) {
              await say(sessionID, `Project ${project.id} has no tasksRef.`);
              return;
            }

            // Import TASKS.md into the store once.
            let all = await tasks.list(project.id);
            if (all.length === 0) {
              const specs = parseTasksMarkdown(
                await readFile(resolveRef(root, project.tasksRef), "utf8"),
              );
              if (specs.length === 0) {
                await say(sessionID, `Foundry: no tasks parsed from ${project.tasksRef} — stopping instead of guessing.`);
                return;
              }
              for (const spec of specs) {
                if (await tasks.get(project.id, spec.id)) continue;
                await tasks.create(project.id, {
                  id: spec.id,
                  title: spec.title,
                  dependsOn: spec.dependsOn,
                });
                if (spec.done) {
                  await tasks.setStatus(project.id, spec.id, "in_progress");
                  await tasks.setStatus(project.id, spec.id, "done");
                }
              }
              all = await tasks.list(project.id);
            }

            // Resume: settle an interrupted in_progress task before starting new work.
            const interrupted = all.find((t) => t.status === "in_progress" && t.sessionId);
            if (interrupted) {
              await settleTask(project.id, interrupted.id, interrupted.sessionId!);
              all = await tasks.list(project.id);
            }

            const next = pickNextTask(all);
            if (!next) {
              if (all.length > 0 && all.every((t) => t.status === "done")) {
                await projects.transition(project.id, "build_completed");
                await say(
                  sessionID,
                  `Foundry: all tasks done for ${project.id}. Next: QA — switch to the qa agent and verify against ${project.specRef}, then /foundry-approve ${project.id} to pass the QA gate; merge when satisfied, then /foundry-approve ${project.id} again to record it.`,
                );
                return;
              }
              const waiting = all.filter((t) => t.status !== "done").map((t) => `${t.id}[${t.status}]`);
              await say(
                sessionID,
                `Foundry: no runnable task for ${project.id} (waiting/failed: ${waiting.join(", ")}). Fix or reset the listed tasks and re-run.`,
              );
              return;
            }

            const worktreeDir = await ensureBuildWorktree(project.id);
            const planDir = path.dirname(project.tasksRef).replace(/\\/g, "/");
            await startTask(project.id, next, worktreeDir, {
              spec: resolveRef(root, project.specRef ?? `${planDir}/SPEC.md`),
              tasks: resolveRef(root, project.tasksRef),
            });
            await say(
              sessionID,
              `Foundry: started ${next.id} — ${next.title} in the build worktree (settles itself; watch with /foundry-status ${project.id}).`,
            );
          } catch (err) {
            await fail(sessionID, err);
          }
        },
      });

      editor.add({
        name: "foundry-reset",
        description:
          "Foundry: reset a failed (or blocked) task to pending for a retry (/foundry-reset <projectId> <taskId>)",
        execute: async ({ sessionID, prompt }) => {
          try {
            const args = prompt.text.trim().split(/\s+/).filter(Boolean);
            const [projectId, taskId] = args;
            if (!projectId || !taskId) {
              await say(sessionID, "Usage: /foundry-reset <projectId> <taskId>");
              return;
            }
            const project = await projects.get(projectId);
            if (!project) {
              await say(sessionID, `Unknown Foundry project: ${projectId}`);
              return;
            }
            const task = await tasks.get(projectId, taskId);
            if (!task) {
              await say(sessionID, `Unknown task: ${projectId}/${taskId}`);
              return;
            }
            if (task.status !== "failed" && task.status !== "blocked") {
              await say(
                sessionID,
                `Only failed/blocked tasks can be reset (${taskId} is "${task.status}"). ` +
                  `For an interrupted in_progress task, run /foundry-run ${projectId} first to settle it.`,
              );
              return;
            }
            const attempts = task.attempts;
            await tasks.setStatus(projectId, taskId, "pending");
            await say(
              sessionID,
              `Foundry: reset ${projectId}/${taskId} to pending (prior attempts: ${attempts}). Next: /foundry-run ${projectId}`,
            );
          } catch (err) {
            await fail(sessionID, err);
          }
        },
      });

      editor.add({
        name: "foundry-status",
        description: "Foundry: list projects, phases, and task state (/foundry-status)",
        execute: async ({ sessionID }) => {
          try {
            const all = await projects.list();
            if (all.length === 0) {
              await say(sessionID, "Foundry: no projects. Start one with /foundry-new <ideaPath>.");
              return;
            }
            const lines: string[] = ["Foundry projects:"];
            for (const project of all) {
              lines.push(
                `- ${project.id} [${project.phase}]${project.ideaRef ? ` idea: ${project.ideaRef}` : ""}`,
              );
              if (project.worktree) lines.push(`  worktree: ${project.worktree}`);
              const list = await tasks.list(project.id);
              if (list.length > 0) lines.push(`  tasks: ${taskTally(list)}`);
            }
            await say(sessionID, lines.join("\n"));
          } catch (err) {
            await fail(sessionID, err);
          }
        },
      });
    });
  },
});
