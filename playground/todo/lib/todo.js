// Pure task operations — synchronous, no I/O (SPEC project layout).
// Every function returns new data; inputs are never mutated.
//
// Conventions:
// - addTodo returns { tasks, task } — task is the freshly appended one.
// - markDone/removeTodo return { tasks, task } on success, and null when no
//   task has that id (the CLI maps null to the FR9 error, store unchanged).

function nextId(tasks) {
  return tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1;
}

/** FR2/FR7: append { id, text, done: false }; id = max(existing) + 1, else 1. */
export function addTodo(tasks, text) {
  const task = { id: nextId(tasks), text, done: false };
  return { tasks: [...tasks, task], task };
}

/** FR5: mark the task with this id done. Unknown id -> null (FR9). */
export function markDone(tasks, id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return null;
  return {
    tasks: tasks.map((t) => (t.id === id ? { ...t, done: true } : t)),
    task: { ...task, done: true },
  };
}

/** FR6: remove the task; other ids are never renumbered. Unknown id -> null. */
export function removeTodo(tasks, id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return null;
  return { tasks: tasks.filter((t) => t.id !== id), task };
}

/**
 * FR3/FR4: pinned list rendering.
 * Ordering: incomplete first, then done; within each group by id ascending.
 * Empty store -> "No tasks."; otherwise lines joined by "\n" (no trailing
 * newline — the CLI appends it).
 */
export function formatList(tasks) {
  if (tasks.length === 0) return "No tasks.";
  const ordered = [...tasks].sort(
    (a, b) => Number(a.done) - Number(b.done) || a.id - b.id,
  );
  return ordered.map((t) => `[${t.done ? "x" : " "}] ${t.id}: ${t.text}`).join("\n");
}

/** Pinned success lines (output contract in SPEC). */
export function addedMessage(task) {
  return `Added ${task.id}: ${task.text}`;
}

export function doneMessage(task) {
  return `Done ${task.id}: ${task.text}`;
}

export function removedMessage(task) {
  return `Removed ${task.id}: ${task.text}`;
}
