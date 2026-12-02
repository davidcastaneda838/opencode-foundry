// Pure greeting formatter (FR2, FR3). Argument validation belongs to the CLI.
export function formatGreeting(name, formal = false) {
  return formal ? `Good day, ${name}.` : `Hello, ${name}!`;
}