import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, FormDialog, Pagination } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { ArticleResponse } from '../model/contracts';
import { articleFileApi } from '../api/articleFileApi';
import { ResourceView } from './CommunityUi';
import { ArticleBody } from './ArticleBody';
import { PublicArticleLink } from './PublicArticleLink';
import { articleStatus, visibilityLabel } from '../model/labels';

interface Revision {
  revisionId: string;
  version: number;
  savedAt: string;
}

/** Readership and edit history of an article, inside the page's side panel. */
export function ArticleManagement({ article }: { article: ArticleResponse }) {
  const [history, setHistory] = useState(false);
  const { tenantId, articleId } = article;
  const statsLoader = useCallback(
    (signal: AbortSignal) =>
      articleFileApi.statistics<{ uniqueReaders: number; lastReadAt: string | null }>(
        tenantId,
        articleId,
        signal,
      ),
    [tenantId, articleId],
  );
  const stats = useAsyncResource(statsLoader);
  return (
    <div className="flex min-w-0 flex-col gap-3 border-t border-border pt-4">
      {article.status === 'PUBLISHED' && article.visibility === 'PUBLIC' ? (
        <PublicArticleLink tenantId={article.tenantId} articleId={article.articleId} />
      ) : null}
      <ResourceView resource={stats}>
        {(data) => (
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-body text-fg-secondary">
              <strong className="mr-1 text-2xl font-semibold tabular-nums text-fg">
                {data.uniqueReaders}
              </strong>
              tài khoản đã đọc
            </p>
            <p className="text-caption text-fg-secondary">
              {data.lastReadAt
                ? `Ghi nhận gần nhất: ${formatDateTime(data.lastReadAt)}`
                : 'Chưa có lượt đọc được ghi nhận'}
              . Lượt đọc được ghi nhận khi doanh nghiệp mở bài trên ứng dụng di động; mỗi tài khoản
              chỉ tính một lần.
            </p>
          </div>
        )}
      </ResourceView>
      <Button variant="outline" fullWidth onClick={() => setHistory(true)}>
        Xem lịch sử chỉnh sửa
      </Button>
      {history ? (
        <RevisionHistory
          tenantId={tenantId}
          articleId={articleId}
          onClose={() => setHistory(false)}
        />
      ) : null}
    </div>
  );
}

/** Saved versions in a dialog; picking one shows its content in place of the list. */
function RevisionHistory({
  tenantId,
  articleId,
  onClose,
}: {
  tenantId: string;
  articleId: string;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState<Revision | null>(null);
  const historyLoader = useCallback(
    (signal: AbortSignal) =>
      articleFileApi.revisions<{ items: Revision[]; totalCount: number; pageSize: number }>(
        tenantId,
        articleId,
        page,
        signal,
      ),
    [tenantId, articleId, page],
  );
  const revisions = useAsyncResource(historyLoader);
  return (
    <FormDialog
      open
      title={revision ? `Phiên bản ${revision.version}` : 'Lịch sử chỉnh sửa'}
      description={
        revision
          ? `Nội dung lưu trước lần sửa lúc ${formatDateTime(revision.savedAt)}.`
          : 'Mỗi lần sửa bài, nội dung trước đó được lưu thành một phiên bản.'
      }
      size="lg"
      onClose={onClose}
      footer={
        revision ? (
          <Button variant="outline" onClick={() => setRevision(null)}>
            Quay lại danh sách
          </Button>
        ) : undefined
      }
    >
      {revision ? (
        <RevisionContent
          tenantId={tenantId}
          articleId={articleId}
          revisionId={revision.revisionId}
        />
      ) : (
        <ResourceView resource={revisions}>
          {({ items, totalCount, pageSize }) => (
            <>
              {items.length ? (
                <ul className="flex flex-col divide-y divide-border">
                  {items.map((item) => (
                    <li key={item.revisionId}>
                      <button
                        type="button"
                        onClick={() => setRevision(item)}
                        className="flex w-full items-center justify-between gap-3 py-3 text-left text-body hover:text-primary focus-visible:outline-primary"
                      >
                        <span className="font-medium">Phiên bản {item.version}</span>
                        <span className="text-caption text-fg-secondary">
                          lưu lúc {formatDateTime(item.savedAt)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body text-fg-secondary">Chưa có phiên bản trước.</p>
              )}
              <Pagination
                page={page}
                totalPages={Math.max(1, Math.ceil(totalCount / pageSize))}
                totalCount={totalCount}
                onPageChange={setPage}
              />
            </>
          )}
        </ResourceView>
      )}
    </FormDialog>
  );
}

function RevisionContent({
  tenantId,
  articleId,
  revisionId,
}: {
  tenantId: string;
  articleId: string;
  revisionId: string;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      articleFileApi.revision<{ content: ArticleResponse }>(
        tenantId,
        articleId,
        revisionId,
        signal,
      ),
    [tenantId, articleId, revisionId],
  );
  const resource = useAsyncResource(load);
  return (
    <ResourceView resource={resource}>
      {(data) => (
        <>
          <h3 className="text-title">{data.content.title}</h3>
          <p className="text-caption text-fg-secondary">
            {articleStatus(data.content.status).label} · Phạm vi:{' '}
            {visibilityLabel(data.content.visibility)}
          </p>
          <ArticleBody article={data.content} mode="revision" revisionId={revisionId} />
        </>
      )}
    </ResourceView>
  );
}
