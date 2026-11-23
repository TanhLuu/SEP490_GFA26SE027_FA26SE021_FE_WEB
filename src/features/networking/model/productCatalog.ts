import type { BusinessNeedView } from './contracts';

export function groupProducts(posts: BusinessNeedView[]) {
  const groups = new Map<string, { id: string; label: string; posts: BusinessNeedView[] }>();
  for (const post of posts) {
    if (post.needType !== 'SELL' || post.status !== 'ACTIVE') continue;
    const category = post.productCategory;
    const id = category?.id ?? '';
    const group = groups.get(id) ?? {
      id,
      label: category
        ? [category.parentName, category.name].filter(Boolean).join(' › ')
        : 'Chưa phân loại',
      posts: [],
    };
    group.posts.push(post);
    groups.set(id, group);
  }
  return [...groups.values()].sort((a, b) =>
    !a.id ? 1 : !b.id ? -1 : a.label.localeCompare(b.label, 'vi'),
  );
}
