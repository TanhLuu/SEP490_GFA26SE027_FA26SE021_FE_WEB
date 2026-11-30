/** Minimal key/value contract so storage policy can change without touching auth logic. */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/**
 * Wraps a Web Storage area. Storage can be unavailable (privacy modes, quota, disabled site data);
 * failures degrade to "nothing stored" instead of crashing the app.
 */
export function createWebStore(resolveArea: () => Storage): KeyValueStore {
  return {
    get(key) {
      try {
        return resolveArea().getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        resolveArea().setItem(key, value);
      } catch {
        // Persistence is best-effort; the in-memory session keeps working for this page.
      }
    },
    remove(key) {
      try {
        resolveArea().removeItem(key);
      } catch {
        // Nothing to clean up if storage is unavailable.
      }
    },
  };
}

/** Tab-scoped storage: cleared when the browser tab closes and never shared with other tabs. */
export const tabSessionStore: KeyValueStore = createWebStore(() => window.sessionStorage);

/** Same-origin sign-in shared across tabs. Only refresh-token metadata belongs here. */
export const authSessionStore: KeyValueStore = createWebStore(() => window.localStorage);

/** Volatile store used when persistence must be disabled (and in tests). */
export function createMemoryStore(): KeyValueStore {
  const values = new Map<string, string>();
  return {
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
  };
}
