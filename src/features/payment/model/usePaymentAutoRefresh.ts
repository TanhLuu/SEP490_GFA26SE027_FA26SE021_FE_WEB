import { useEffect, useRef } from 'react';

/** Refresh payment facts while visible and on return from PayOS, without overlapping requests. */
export function usePaymentAutoRefresh(
  refresh: () => void | Promise<void>,
  {
    enabled = true,
    busy = false,
    poll = true,
  }: { enabled?: boolean; busy?: boolean; poll?: boolean } = {},
) {
  const latest = useRef({ refresh, enabled, busy, poll });
  useEffect(() => {
    latest.current = { refresh, enabled, busy, poll };
  }, [refresh, enabled, busy, poll]);
  useEffect(() => {
    let running = false;
    let disposed = false;
    const update = () => {
      if (
        disposed ||
        running ||
        document.visibilityState !== 'visible' ||
        !latest.current.enabled ||
        latest.current.busy
      )
        return;
      running = true;
      void Promise.resolve()
        .then(() => {
          if (!disposed) return latest.current.refresh();
        })
        .catch(() => {
          // The owning resource retains its error and last verified data.
        })
        .finally(() => {
          running = false;
        });
    };
    const timer = window.setInterval(() => {
      if (latest.current.poll) update();
    }, 15000);
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
}
