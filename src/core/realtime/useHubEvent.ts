import { useEffect, useRef, useState } from 'react';
import { sharedHub, type HubPath } from './hubClient';

export interface HubSubscription {
  /** Hub method that joins the server group (for example "Subscribe"), with its arguments. */
  join?: { method: string; args: unknown[] };
  /** Hub method that leaves the group on unmount. */
  leave?: { method: string; args: unknown[] };
}

/**
 * Listens to one hub event while mounted. Returns whether the hub is connected, so callers can keep
 * an HTTP polling fallback only while realtime is unavailable. `key` must change whenever the
 * subscription target changes (for example the conversation id).
 */
export function useHubEvent(
  path: HubPath,
  event: string,
  handler: (payload: unknown) => void,
  subscription: HubSubscription,
  key: string,
): boolean {
  const hub = sharedHub(path);
  const [connected, setConnected] = useState(hub.connected);
  const handlerRef = useRef(handler);
  const subscriptionRef = useRef(subscription);
  useEffect(() => {
    handlerRef.current = handler;
    subscriptionRef.current = subscription;
  });

  useEffect(() => {
    let disposed = false;
    let off: () => void = () => {};
    const join = () => {
      const target = subscriptionRef.current.join;
      if (target) void hub.invoke(target.method, ...target.args).catch(() => undefined);
    };
    const unwatch = hub.watch((value) => {
      if (!disposed) setConnected(value);
    });
    const unresubscribe = hub.addResubscriber(join);
    void hub.start().then((ok) => {
      if (disposed || !ok) return;
      setConnected(true);
      off = hub.on(event, (payload) => handlerRef.current(payload));
      join();
    });
    return () => {
      disposed = true;
      off();
      unwatch();
      unresubscribe();
      const target = subscriptionRef.current.leave;
      if (target) void hub.invoke(target.method, ...target.args).catch(() => undefined);
    };
  }, [hub, event, key]);

  return connected;
}
