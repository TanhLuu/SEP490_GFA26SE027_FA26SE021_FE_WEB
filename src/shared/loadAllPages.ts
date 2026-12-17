/** Small option lists and per-tenant histories that must be filtered as a whole. */
export async function loadAllPages<T>(
  load: (page: number) => Promise<{ items: T[]; total?: number; totalCount?: number }>,
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const result = await load(page);
    items.push(...result.items);
    if (!result.items.length || items.length >= (result.total ?? result.totalCount ?? items.length))
      return items;
  }
}
