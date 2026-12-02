// Adapter: host plugin storage -> core KV port (ADR-0002). The host shape
// is typed structurally so the plugin does not depend on unpublished SDK
// type names; the runtime object is ctx.storage.

import type { KV, KVEntry } from "foundry-core";

export interface HostStorage {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
  scan(options: {
    prefix: string;
    after?: string;
    limit?: number;
  }): Promise<{ entries: ReadonlyArray<{ key: string; value: unknown }>; next?: string }>;
}

export function kvFromStorage(storage: HostStorage): KV {
  return {
    get: async (k) => await storage.get(k),
    set: async (k, v) => {
      await storage.set(k, v);
    },
    remove: async (k) => {
      await storage.remove(k);
    },
    scan: async (prefix) => {
      const out: KVEntry[] = [];
      let after: string | undefined;
      for (;;) {
        const page = await storage.scan({ prefix, after, limit: 100 });
        out.push(...page.entries);
        if (!page.next) break;
        after = page.next;
      }
      return out;
    },
  };
}
