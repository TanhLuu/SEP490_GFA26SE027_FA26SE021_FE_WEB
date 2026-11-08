import type { AreaNavGroup, AreaNavItem } from './ApplicationShell';

export function matchLength(item: AreaNavItem, pathname: string): number {
  return [item.to, ...(item.activePaths ?? [])].reduce(
    (best, path) =>
      pathname === path || (!item.end && pathname.startsWith(`${path}/`))
        ? Math.max(best, path.length)
        : best,
    -1,
  );
}

/** The group and item that best match the current path (longest matching item wins). */
export function activeSelection(groups: readonly AreaNavGroup[], pathname: string) {
  let best: { group: AreaNavGroup; item: AreaNavItem; length: number } | null = null;
  for (const group of groups) {
    for (const item of group.items) {
      const length = matchLength(item, pathname);
      if (length >= 0 && (!best || length > best.length)) best = { group, item, length };
    }
  }
  return best;
}
