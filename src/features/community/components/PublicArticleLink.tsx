import { useCallback, useState } from 'react';
import { portalUrls, publicNewsPaths } from '@/core/tenantSite';
import { platformApi } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button } from '@/shared/ui';

/**
 * Address of a public, published article on the association's own page, ready to paste anywhere. Shown only when the
 * association has a portal subdomain; nothing is posted to any other site.
 */
export function PublicArticleLink({
  tenantId,
  articleId,
}: {
  tenantId: string;
  articleId: string;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantProfile(tenantId, signal),
    [tenantId],
  );
  const profile = useAsyncResource(loader);
  const [copied, setCopied] = useState(false);
  const subdomain = profile.data?.subdomain;
  if (!subdomain) return null;
  const url = `${portalUrls(subdomain)[0]}${publicNewsPaths.detail(articleId)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-subtle/30 p-3">
      <span className="text-caption text-fg-secondary">Liên kết công khai:</span>
      <a
        className="min-w-0 flex-1 truncate text-caption text-primary hover:underline"
        href={url}
        target="_blank"
        rel="noreferrer"
      >
        {url}
      </a>
      <Button type="button" variant="outline" onClick={() => void copy()}>
        {copied ? 'Đã sao chép' : 'Sao chép liên kết'}
      </Button>
    </div>
  );
}
