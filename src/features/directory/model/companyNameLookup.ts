import { directoryApi } from '../api/directoryApi';

/** One queue per account/scope resolver; collect names without fetching full profiles. */
export function createCompanyNameLookup() {
  type Waiting = { resolve: (name: string | null) => void; reject: (error: unknown) => void };
  const waiting = new Map<string, Waiting[]>();
  let scheduled = false;
  const flush = () => {
    const entries = [...waiting.entries()];
    waiting.clear();
    scheduled = false;
    for (let start = 0; start < entries.length; start += 100) {
      const batch = entries.slice(start, start + 100);
      void directoryApi
        .companyNames(batch.map(([id]) => id))
        .then((result) => {
          const names = new Map(result.map((item) => [item.companyId, item.displayName]));
          batch.forEach(([id, listeners]) =>
            listeners.forEach(({ resolve }) => resolve(names.get(id) || null)),
          );
        })
        .catch((error: unknown) => {
          batch.forEach(([, listeners]) => listeners.forEach(({ reject }) => reject(error)));
        });
    }
  };
  return (id: string) =>
    new Promise<string | null>((resolve, reject) => {
      const listeners = waiting.get(id) ?? [];
      listeners.push({ resolve, reject });
      waiting.set(id, listeners);
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(flush);
      }
    });
}
