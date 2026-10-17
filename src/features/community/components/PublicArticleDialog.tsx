import { useCallback } from 'react';
import { apiRequest } from '@/core/api';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { FormDialog } from '@/shared/ui';
import type { ArticleResponse } from '../model/contracts';
import { ResourceView } from './CommunityUi';
import { ArticleBody } from './ArticleBody';
import { formatDateTime } from '@/shared/utils/formatDateTime';

export function PublicArticleDialog({
  tenantId,
  articleId,
  onClose,
}: {
  tenantId: string;
  articleId: string;
  onClose: () => void;
}) {
  const loader = useCallback(
    (signal: AbortSignal) =>
      apiRequest<ArticleResponse>(
        `/community-event/api/public/tenants/${encodeURIComponent(tenantId)}/articles/${encodeURIComponent(articleId)}`,
        { signal, authenticated: false },
      ),
    [tenantId, articleId],
  );
  const article = useAsyncResource(loader);
  return (
    <FormDialog
      open
      size="xl"
      title={article.data?.title ?? 'Bản tin Hiệp hội'}
      description={
        article.data?.publishedAt
          ? `Xuất bản ngày: ${formatDateTime(article.data.publishedAt)}`
          : undefined
      }
      onClose={onClose}
    >
      <ResourceView
        resource={article}
        loadingLabel="Đang tải bài viết…"
        errorCopy={{
          notFound: 'Bài viết không còn công khai hoặc đã được gỡ.',
          unavailable: 'Chưa tải được bài viết. Vui lòng thử lại sau.',
        }}
      >
        {(data) => <ArticleBody article={data} mode="public" />}
      </ResourceView>
    </FormDialog>
  );
}
