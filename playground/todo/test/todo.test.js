// Unit tests for lib/todo.js (T3) — pure, no I/O, no temp dirs needed.
// Covers FR2–FR7 logic and the FR9 unknown-id mapping.
import { describe, expect, it } from "vitest";
import {
  addTodo,
  addedMessage,
  doneMessage,
  formatList,
  markDone,
  removedMessage,
  removeTodo,
} from "../lib/todo.js";

const T1 = { id: 1, text: "Buy milk", done: false };
const T2 = { id: 2, text: "Walk dog", done: true };

describe("addTodo", () => {
  it("gives the first task id 1 (FR7)", () => {
    const { tasks, task } = addTodo([], "Buy milk");
    expect(task).toEqual({ id: 1, text: "Buy milk", done: false });
    expect(tasks).toEqual([task]);
  });

  it("gives the next id as max + 1 (FR2, FR7)", () => {
    const { task } = addTodo([T1], "Walk dog");
    expect(task).toEqual({ id: 2, text: "Walk dog", done: false });
  });

  it("skips gaps: id = max + 1 even after removals (FR7)", () => {
    const { tasks, task } = addTodo([T1, { ...T2, id: 5 }], "Third");
    expect(task.id).toBe(6);
    expect(tasks).toHaveLength(3);
  });

  it("never mutates the input array", () => {
    const before = [T1];
    addTodo(before, "More");
    expect(before).toEqual([T1]);
  });

  it("keeps ids unique after rm: no reuse while a higher id exists (FR6, FR7)", () => {
    const three = [T1, T2, { id: 3, text: "Third", done: false }];
    const { tasks: afterRm } = removeTodo(three, 2); // [1, 3]
    const { task } = addTodo(afterRm, "Replacement");
    expect(task.id).toBe(4); // not 2
  });

  it("pins the accepted rule: an id may repeat once every higher id is gone", () => {
    // remove 2 and 3 from [1,2,3] -> [1]; next id is max(1)+1 = 2 again
    let tasks = [T1, T2, { id: 3, text: "Third", done: false }];
    tasks = removeTodo(tasks, 2).tasks;
    tasks = removeTodo(tasks, 3).tasks;
    expect(addTodo(tasks, "Recycled").task.id).toBe(2);
  });
});

describe("markDone", () => {
  it("sets done: true and returns the updated task (FR5)", () => {
    const { tasks, task } = markDone([T1, { ...T2, done: false }], 1);
    expect(task).toEqual({ id: 1, text: "Buy milk", done: true });
    expect(tasks).toEqual([
      { id: 1, text: "Buy milk", done: true },
      { id: 2, text: "Walk dog", done: false },
    ]);
  });

  it("returns null for an unknown id (FR9)", () => {
    expect(markDone([T1], 9)).toBeNull();
  });

  it("is idempotent on an already-done task (accepted behavior, owner-pinned)", () => {
    const { tasks, task } = markDone([T2], 2); // T2.done === true
    expect(task).toEqual({ id: 2, text: "Walk dog", done: true });
    expect(tasks).toEqual([T2]);
  });

  it("never mutates the input array", () => {
    const before = [T1];
    markDone(before, 1);
    expect(before).toEqual([T1]);
  });
});

describe("removeTodo", () => {
  it("removes only the targeted task (FR6)", () => {
    const { tasks, task } = removeTodo([T1, T2], 2);
    expect(task).toEqual(T2);
    expect(tasks).toEqual([T1]);
  });

  it("leaves other ids untouched (no renumbering, FR6)", () => {
    const three = [T1, T2, { id: 3, text: "Third", done: false }];
    const { tasks } = removeTodo(three, 2);
    expect(tasks.map((t) => t.id)).toEqual([1, 3]);
  });

  it("returns null for an unknown id (FR9)", () => {
    expect(removeTodo([T1], 9)).toBeNull();
  });

  it("never mutates the input array", () => {
    const before = [T1, T2];
    removeTodo(before, 1);
    expect(before).toEqual([T1, T2]);
  });
});

describe("formatList", () => {
  it("prints No tasks. for an empty store (FR4)", () => {
    expect(formatList([])).toBe("No tasks.");
  });

  it("formats incomplete tasks as [ ] N: text (FR3)", () => {
    expect(formatList([T1])).toBe("[ ] 1: Buy milk");
  });

  it("formats done tasks as [x] N: text (FR3)", () => {
    expect(formatList([T2])).toBe("[x] 2: Walk dog");
  });

  it("lists incomplete first, then done, ids ascending in each group (FR3)", () => {
    const tasks = [
      { id: 4, text: "Done late", done: true },
      { id: 3, text: "Open three", done: false },
      { id: 1, text: "Open one", done: false },
      { id: 2, text: "Done early", done: true },
    ];
    expect(formatList(tasks)).toBe(
      [
        "[ ] 1: Open one",
        "[ ] 3: Open three",
        "[x] 2: Done early",
        "[x] 4: Done late",
      ].join("\n"),
    );
  });

  it("passes text through unchanged (unicode, spaces)", () => {
    const task = { id: 1, text: "Café  ☕  two  spaces", done: false };
    expect(formatList([task])).toBe("[ ] 1: Café  ☕  two  spaces");
  });
});

describe("pinned success lines", () => {
  it("Added <id>: <text> (output contract)", () => {
    expect(addedMessage(T1)).toBe("Added 1: Buy milk");
  });

  it("Done <id>: <text> (output contract)", () => {
    expect(doneMessage(T1)).toBe("Done 1: Buy milk");
  });

  it("Removed <id>: <text> (output contract)", () => {
    expect(removedMessage(T2)).toBe("Removed 2: Walk dog");
  });
});
