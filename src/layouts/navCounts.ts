import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { HUBS, useHubEvent } from '@/core/realtime';
import type { AreaNavGroup } from './ApplicationShell';

/** A number of waiting items, or `true` for "needs attention" without a number. */
export type NavCount = number | boolean;
/** Loads one menu item's count; keyed by the item's `to`. */
export type NavCountLoaders = Readonly<Record<string, (signal: AbortSignal) => Promise<NavCount>>>;

// Page changes refresh the counts, but not more often than this; a new notification always does.
const MIN_REFRESH_MS = 10_000;

/**
 * Counts for the sidebar. Read on entry, after a new in-app notification, and on page changes (throttled),
 * so a request decided elsewhere drops out without a reload. A source that fails shows no count.
 * `key` names the set of loaders (who is signed in, which items show): a new key loads at once.
 */
export function useNavCounts(
  loaders: NavCountLoaders,
  key: string,
): Readonly<Record<string, NavCount>> {
  const { pathname } = useLocation();
  const [counts, setCounts] = useState<Readonly<Record<string, NavCount>>>({});
  const [pushed, setPushed] = useState(0);
  const latest = useRef(loaders);
  const lastLoad = useRef<{ at: number; pushed: number; key: string } | null>(null);
  const refresh = useCallback(() => setPushed((n) => n + 1), []);
  useHubEvent(HUBS.notifications, 'NotificationCreated', refresh, {}, 'sidebar-nav-counts');

  useEffect(() => {
    latest.current = loaders;
  });

  useEffect(() => {
    const last = lastLoad.current;
    if (last && last.key === key && last.pushed === pushed && Date.now() - last.at < MIN_REFRESH_MS)
      return;
    const controller = new AbortController();
    void Promise.all(
      Object.entries(latest.current).map(async ([to, load]) => {
        try {
          return [to, await load(controller.signal)] as const;
        } catch {
          return [to, false] as const;
        }
      }),
    ).then((rows) => {
      if (controller.signal.aborted) return;
      // Only a completed load holds off the next one; a load cut short by navigation does not.
      lastLoad.current = { at: Date.now(), pushed, key };
      setCounts(Object.fromEntries(rows));
    });
    return () => controller.abort();
  }, [key, pathname, pushed]);

  return counts;
}

/** The navigation with each item's count or attention dot. */
export function withNavCounts(
  navigation: readonly AreaNavGroup[],
  counts: Readonly<Record<string, NavCount>>,
): AreaNavGroup[] {
  return navigation.map((group) => ({
    ...group,
    items: group.items.map((item) => {
      const value = counts[item.to];
      if (typeof value === 'number' && value > 0) return { ...item, count: value };
      if (value === true) return { ...item, attention: true };
      return item;
    }),
  }));
}
