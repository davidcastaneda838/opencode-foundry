// Stored file refs (ideaRef/specRef/tasksRef) are project-root-relative
// display strings. The plugin server part runs inside the OpenCode
// background service, whose process CWD is wherever that service was
// started — not the project's — so any plugin-side file access must
// resolve refs against ctx.location.directory (ADR-0003).

import path from "node:path";

/** Resolve a stored ref against the plugin instance's location root.
 * Absolute refs pass through unchanged. */
export function resolveRef(root: string, ref: string): string {
  return path.isAbsolute(ref) ? ref : path.join(root, ref);
}
