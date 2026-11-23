import { useEffect, useRef, useState } from 'react';
import { sharedHub, type HubPath } from './hubClient';

const RETRY_MS = 5_000;

export interface HubSubscription {
  /** Hub method that joins the server group (for example "Subscribe"), with its arguments. */
  join?: { method: string; args: unknown[] };
  /** Hub method that leaves the group on unmount. */
  leave?: { method: string; args: unknown[] };
}

/**
 * Listens to one hub event while mounted. Returns whether its subscription is ready, so callers keep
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
  const [ready, setReady] = useState<{
    hub: ReturnType<typeof sharedHub>;
    event: string;
    key: string;
    connected: boolean;
  } | null>(null);
  const handlerRef = useRef(handler);
  const subscriptionRef = useRef(subscription);
  useEffect(() => {
    handlerRef.current = handler;
    subscriptionRef.current = subscription;
  });

  useEffect(() => {
    let disposed = false;
    let connecting = false;
    let generation = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const target = subscriptionRef.current;
    const setConnected = (connected: boolean) => setReady({ hub, event, key, connected });
    const retry = () => {
      if (!disposed && retryTimer === undefined) {
        retryTimer = setTimeout(() => {
          retryTimer = undefined;
          void connect();
        }, RETRY_MS);
      }
    };
    const connect = async () => {
      if (disposed || connecting) return;
      connecting = true;
      const attempt = generation;
      clearTimeout(retryTimer);
      retryTimer = undefined;
      try {
        if (!(await hub.start())) throw new Error('Realtime connection is unavailable.');
        if (disposed) return;
        if (target.join) await hub.invoke(target.join.method, ...target.join.args);
        if (!hub.connected || generation !== attempt)
          throw new Error('Realtime connection changed.');
        if (!disposed) setConnected(true);
      } catch {
        if (!disposed) {
          setConnected(false);
          retry();
        }
      } finally {
        connecting = false;
      }
    };
    // Register before connecting and retain the listener if the initial transport fails.
    const off = hub.on(event, (payload) => handlerRef.current(payload));
    const unwatch = hub.watch((value) => {
      if (!disposed && !value) {
        generation++;
        setConnected(false);
        retry();
      }
    });
    const unresubscribe = hub.addResubscriber(() => void connect());
    void connect();
    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      off();
      unwatch();
      unresubscribe();
      if (target.leave)
        void hub.invoke(target.leave.method, ...target.leave.args).catch(() => undefined);
    };
  }, [hub, event, key]);

  return ready?.hub === hub && ready.event === event && ready.key === key && ready.connected;
}
