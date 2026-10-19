import { apiRequest, b2bPath } from '@/core/api';

type Entry = {
  requestId: string;
  references: number;
  text?: string;
  pending?: Promise<string>;
  controller?: AbortController;
};
const caches = new WeakMap<object, Map<string, Entry>>();
const queue: Array<() => void> = [];
let running = 0;
const MAX_RUNNING = 2;
const MAX_CACHED = 128;
const REQUEST_TIMEOUT_MS = 60_000;

function schedule<T>(task: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    queue.push(() => {
      running++;
      void task()
        .then(resolve, reject)
        .finally(() => {
          running--;
          drain();
        });
    });
    queueMicrotask(drain);
  });
}
function drain() {
  while (running < MAX_RUNNING && queue.length) queue.shift()?.();
}

/** Memory only: scoped to the auth session, account and exact recommendation snapshot. */
export function acquireExplanation(
  session: object,
  key: string,
  path: `/api/${string}`,
  tenantId: string,
) {
  let cache = caches.get(session);
  if (!cache) {
    cache = new Map();
    caches.set(session, cache);
  }
  let entry = cache.get(key);
  if (!entry) {
    entry = { requestId: crypto.randomUUID(), references: 0 };
    cache.set(key, entry);
  }
  const current = entry;
  current.references++;
  if (!current.text && !current.pending) {
    current.pending = schedule(async () => {
      if (!current.references) throw new DOMException('No longer displayed', 'AbortError');
      const controller = new AbortController();
      current.controller = controller;
      const deadline = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const result = await apiRequest<{ explanationText: string }>(b2bPath(path), {
          method: 'POST',
          signal: controller.signal,
          body: { tenantId, clientRequestId: current.requestId },
          authenticated: true,
          replayOnUnauthorized: false,
        });
        const text = result?.explanationText;
        if (typeof text !== 'string' || !text.trim() || text.length > 8000)
          throw new Error('Invalid explanation');
        current.text = text.trim();
        return current.text;
      } finally {
        clearTimeout(deadline);
      }
    }).finally(() => {
      current.pending = undefined;
      current.controller = undefined;
      if (cache.size > MAX_CACHED) {
        for (const [oldKey, old] of cache) {
          if (!old.references && !old.pending) cache.delete(oldKey);
          if (cache.size <= MAX_CACHED) break;
        }
      }
    });
  }
  return {
    promise: current.text
      ? Promise.resolve(current.text)
      : (current.pending ?? Promise.reject(new Error('Explanation was not scheduled'))),
    release() {
      current.references--;
      // React StrictMode may immediately re-subscribe. Do not duplicate its in-flight request.
      setTimeout(() => {
        if (!current.references) current.controller?.abort();
      }, 0);
    },
  };
}
