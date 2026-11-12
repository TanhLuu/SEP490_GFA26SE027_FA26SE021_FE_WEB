import type { AreaNavGroup, AreaNavItem } from './ApplicationShell';

/**
 * How well an item matches the location; -1 when it does not. An item may carry a query
 * (`/admin/companies?tab=verification`): every parameter must match, and the match then outranks
 * the same path without a query, so a page's sections can be separate menu entries.
 */
export function matchLength(item: AreaNavItem, pathname: string, search = ''): number {
  const current = new URLSearchParams(search);
  return [item.to, ...(item.activePaths ?? [])].reduce((best, entry) => {
    const [path = '', query] = entry.split('?');
    const pathMatches = pathname === path || (!item.end && pathname.startsWith(`${path}/`));
    if (!pathMatches) return best;
    if (!query) return Math.max(best, path.length);
    const wanted = new URLSearchParams(query);
    for (const [key, value] of wanted) if (current.get(key) !== value) return best;
    return Math.max(best, path.length + 1 + query.length);
  }, -1);
}

/** The group and item that best match the current location (longest matching item wins). */
export function activeSelection(groups: readonly AreaNavGroup[], pathname: string, search = '') {
  let best: { group: AreaNavGroup; item: AreaNavItem; length: number } | null = null;
  for (const group of groups) {
    for (const item of group.items) {
      const length = matchLength(item, pathname, search);
      if (length >= 0 && (!best || length > best.length)) best = { group, item, length };
    }
  }
  return best;
}
