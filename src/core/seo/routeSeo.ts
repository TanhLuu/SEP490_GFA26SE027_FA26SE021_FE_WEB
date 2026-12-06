/**
 * Metadata a route declares in its `handle`: a title and description for a page that is never
 * indexed (sign-in, payment results), or `'page'` when the page itself publishes metadata.
 */
export type RouteSeo = { title: string; description: string } | 'page';

export const seoHandle = (seo: RouteSeo) => ({ seo });

export function routeSeoOf(handle: unknown): RouteSeo | undefined {
  return handle && typeof handle === 'object' && 'seo' in handle
    ? (handle.seo as RouteSeo)
    : undefined;
}
