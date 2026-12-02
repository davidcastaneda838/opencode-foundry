# Idea: CLI todo app

A simple command-line todo list for Node.js 20+, invoked via an npm script:

- `todo add "Buy milk"` — adds a task, prints its id
- `todo list` — lists tasks (id, done-status, text), incomplete first
- `todo done <id>` — marks a task done
- `todo rm <id>` — removes a task

Tasks persist in a `.todo.json` file in the working directory. No runtime dependencies; Vitest as the only dev dependency. Unit tests must cover every command and the persistence behavior.
