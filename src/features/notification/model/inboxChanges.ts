/** Same-tab signal that the inbox changed (read / read-all), so the header badge re-reads its count. */
const listeners = new Set<() => void>();

export function onInboxChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function inboxChanged(): void {
  for (const listener of listeners) listener();
}
