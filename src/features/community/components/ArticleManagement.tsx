import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, FormDialog, Panel, Pagination } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { ArticleResponse } from '../model/contracts';
import { articleFileApi } from '../api/articleFileApi';
import { ResourceView } from './CommunityUi';
import { ArticleContent } from './ArticleContent';
import { PublicArticleLink } from './PublicArticleLink';

interface Revision {
  revisionId: string;
  version: number;
  savedAt: string;
}
export function ArticleManagement({ article }: { article: ArticleResponse }) {
  const [history, setHistory] = useState(false);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState<Revision | null>(null);
  const { tenantId, articleId } = article;
  const statsLoader = useCallback(
    (signal: AbortSignal) =>
      articleFileApi.statistics<{
        uniqueReaders: number;
        lastReadAt: string | null;
        memberCount?: number | null;
      }>(tenantId, articleId, signal),
    [tenantId, articleId],
  );
  const stats = useAsyncResource(statsLoader);
  const historyLoader = useCallback(
    (signal: AbortSignal) =>
      history
        ? articleFileApi.revisions<Revision[]>(tenantId, articleId, page, signal)
        : Promise.resolve([]),
    [tenantId, articleId, history, page],
  );
  const revisions = useAsyncResource(historyLoader);
  return (
    <>
      <Panel title="Lượt đọc và lịch sử">
        {article.status === 'PUBLISHED' && article.visibility === 'PUBLIC' ? (
          <PublicArticleLink tenantId={article.tenantId} articleId={article.articleId} />
        ) : null}
        <ResourceView resource={stats}>
          {(data) => {
            const percentage = data.memberCount
              ? Math.min(100, Math.round((data.uniqueReaders / data.memberCount) * 100))
              : null;
            return (
              <div className="flex min-w-0 flex-col gap-3">
                <p className="text-body text-fg-secondary">
                  <strong className="mr-1 text-2xl font-semibold tabular-nums text-fg">
                    {data.uniqueReaders}
                  </strong>
                  {data.memberCount ? `/ ${data.memberCount} hội viên đã đọc` : 'người đã đọc'}
                </p>
                {percentage !== null ? (
                  <div className="flex items-center gap-3">
                    <progress
                      aria-label="Tỷ lệ hội viên đã đọc"
                      max={100}
                      value={percentage}
                      className="h-2 min-w-0 flex-1 overflow-hidden rounded-pill accent-primary"
                    />
                    <span className="text-caption font-medium tabular-nums text-fg-secondary">
                      {percentage}%
                    </span>
                  </div>
                ) : null}
                <p className="text-caption text-fg-secondary">
                  {data.lastReadAt
                    ? `Ghi nhận gần nhất: ${formatDateTime(data.lastReadAt)}`
                    : 'Chưa có lượt đọc được ghi nhận'}
                </p>
              </div>
            );
          }}
        </ResourceView>
        <p className="text-caption text-fg-secondary">
          Mỗi tài khoản chỉ tính một lần trên cả Web và Mobile; không đếm khách chưa đăng nhập.
        </p>
        <Button
          variant="outline"
          fullWidth
          aria-expanded={history}
          onClick={() => setHistory(!history)}
        >
          {history ? 'Ẩn lịch sử' : 'Xem lịch sử chỉnh sửa'}
        </Button>
        {history ? (
          <ResourceView resource={revisions}>
            {(items) => (
              <>
                {items.length ? (
                  items.map((item) => (
                    <p key={item.revisionId}>
                      <Button
                        variant="ghost"
                        className="max-w-full justify-start text-left whitespace-normal"
                        onClick={() => setRevision(item)}
                      >
                        Phiên bản {item.version} · lưu trước thay đổi lúc{' '}
                        {formatDateTime(item.savedAt)}
                      </Button>
                    </p>
                  ))
                ) : (
                  <p className="text-body text-fg-secondary">
                    Chưa có phiên bản trước trên trang này.
                  </p>
                )}
                <Pagination
                  page={page}
                  totalPages={page + (items.length === 20 ? 1 : 0)}
                  onPageChange={setPage}
                />
              </>
            )}
          </ResourceView>
        ) : null}
      </Panel>
      <FormDialog
        open={!!revision}
        title={`Phiên bản ${revision?.version ?? ''}`}
        onClose={() => setRevision(null)}
      >
        {revision ? (
          <>
            <RevisionContent
              tenantId={tenantId}
              articleId={articleId}
              revisionId={revision.revisionId}
            />
            <p className="text-caption text-fg-secondary">
              Nội dung lưu trước lần sửa. Tệp được kiểm tra theo quyền của bài hiện tại.
            </p>
          </>
        ) : null}
      </FormDialog>
    </>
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
          <ArticleContent body={data.content.body} format={data.content.bodyFormat} />
        </>
      )}
    </ResourceView>
  );
}
