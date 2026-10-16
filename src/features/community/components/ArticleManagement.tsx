import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { apiRequest } from '@/core/api';
import { normalizeError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, FormDialog, Panel, Pagination } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { ArticleResponse } from '../model/contracts';
import { contentApi } from '../api/contentApi';
import { communityAdminPaths } from '../communityPaths';
import { LifecycleActions, ResourceView, type LifecycleAction } from './CommunityUi';
import { ArticleContent } from './ArticleContent';

interface Revision {
  revisionId: string;
  version: number;
  savedAt: string;
}
export function ArticleManagement({
  article,
  canManage,
  onChanged,
}: {
  article: ArticleResponse;
  canManage: boolean;
  onChanged: () => void;
}) {
  const navigate = useNavigate();
  const [history, setHistory] = useState(false);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState<Revision | null>(null);
  const base = `/community-event/api/tenants/${encodeURIComponent(article.tenantId)}/articles/${encodeURIComponent(article.articleId)}`;
  const statsLoader = useCallback(
    (signal: AbortSignal) =>
      apiRequest<{ uniqueReaders: number; lastReadAt: string | null }>(`${base}/statistics`, {
        authenticated: true,
        signal,
      }),
    [base],
  );
  const stats = useAsyncResource(statsLoader);
  const historyLoader = useCallback(
    (signal: AbortSignal) =>
      history
        ? apiRequest<Revision[]>(`${base}/revisions`, {
            authenticated: true,
            signal,
            query: { page },
          })
        : Promise.resolve([]),
    [base, history, page],
  );
  const revisions = useAsyncResource(historyLoader);
  const actions: LifecycleAction[] = [];
  if (canManage && article.status === 'ARCHIVED')
    actions.push({
      key: 'restore',
      label: 'Khôi phục bài viết',
      confirm: {
        title: 'Khôi phục bài viết?',
        description: 'Bài viết hiển thị lại với phạm vi đã chọn; không gửi lại thông báo.',
        confirmLabel: 'Khôi phục',
      },
      run: (signal) =>
        contentApi.restoreArticle(article.tenantId, article.articleId, article.version, signal),
    });
  if (canManage && article.status === 'DRAFT')
    actions.push({
      key: 'delete',
      label: 'Xóa bản nháp',
      variant: 'danger',
      confirm: {
        title: 'Xóa bản nháp?',
        description: 'Bản nháp và lịch sử của bài sẽ bị xóa. Không thể hoàn tác.',
        confirmLabel: 'Xóa bản nháp',
        danger: true,
      },
      run: async (signal) => {
        try {
          return await apiRequest<unknown>(base, {
            authenticated: true,
            method: 'DELETE',
            query: { version: article.version },
            signal,
          });
        } catch (cause) {
          const error = normalizeError(cause);
          if (error.category === 'network' || error.category === 'server') {
            try {
              await contentApi.article(article.tenantId, article.articleId, signal);
            } catch (verification) {
              if (normalizeError(verification).category === 'not_found') return;
            }
          }
          throw cause;
        }
      },
    });
  return (
    <Panel title="Thống kê và lịch sử">
      <ResourceView resource={stats}>
        {(data) => (
          <p className="text-body">
            {data.uniqueReaders} người đã đọc ·{' '}
            {data.lastReadAt
              ? `Ghi nhận gần nhất: ${formatDateTime(data.lastReadAt)}`
              : 'Chưa có lượt đọc được ghi nhận'}
          </p>
        )}
      </ResourceView>
      <p className="text-caption text-fg-secondary">
        Mỗi tài khoản chỉ tính một lần trên cả Web và Mobile; không đếm khách chưa đăng nhập.
      </p>
      <LifecycleActions
        actions={actions}
        errorCopy={{
          conflict:
            'Bài viết đã thay đổi. Hãy tải lại để kiểm tra trạng thái mới trước khi thao tác.',
          unavailable:
            'Chưa xác nhận được kết quả. Hãy tải lại bài viết để kiểm tra trước khi thử lại.',
        }}
        onDone={(key) => {
          if (key === 'delete') void navigate(communityAdminPaths.content);
          else onChanged();
        }}
      />
      <Button variant="outline" onClick={() => setHistory(!history)}>
        {history ? 'Ẩn lịch sử' : 'Xem lịch sử chỉnh sửa'}
      </Button>
      {history ? (
        <ResourceView resource={revisions}>
          {(items) => (
            <>
              {items.length ? (
                items.map((item) => (
                  <p key={item.revisionId}>
                    <Button variant="ghost" onClick={() => setRevision(item)}>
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
      <FormDialog
        open={!!revision}
        title={`Phiên bản ${revision?.version ?? ''}`}
        onClose={() => setRevision(null)}
      >
        {revision ? (
          <>
            <RevisionContent base={base} revisionId={revision.revisionId} />
            <p className="text-caption text-fg-secondary">
              Nội dung lưu trước lần sửa. Tệp được kiểm tra theo quyền của bài hiện tại.
            </p>
          </>
        ) : null}
      </FormDialog>
    </Panel>
  );
}

function RevisionContent({ base, revisionId }: { base: string; revisionId: string }) {
  const load = useCallback(
    (signal: AbortSignal) =>
      apiRequest<{ content: ArticleResponse }>(
        `${base}/revisions/${encodeURIComponent(revisionId)}`,
        { authenticated: true, signal },
      ),
    [base, revisionId],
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
