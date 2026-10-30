import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useCommunityAuthority } from '@/features/community/model/scopeContext';
import { When } from '@/features/community/components/CommunityUi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
} from '@/shared/ui';
import { insightsApi } from '../api/insightsApi';
import { insightsErrorMessage } from '../model/insightsModel';
import { MemberSupportActions } from '../components/MemberSupportActions';

function EngagementWorkspace({ tenantId }: { tenantId: string }) {
  const [page, setPage] = useState(1);
  const resource = useAsyncResource(
    useCallback(
      (signal: AbortSignal) => insightsApi.engagement(tenantId, { page, size: 20 }, signal),
      [tenantId, page],
    ),
  );
  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        title="Gợi ý chăm sóc hội viên"
        description="AI tổng hợp hoạt động được ghi nhận và gợi ý cách chăm sóc từng doanh nghiệp."
        actions={
          <Button
            variant="outline"
            disabled={resource.status === 'loading'}
            onClick={resource.reload}
          >
            Tải lại
          </Button>
        }
      />
      {resource.status === 'error' ? (
        <ErrorBlock
          error={resource.error}
          message={insightsErrorMessage(resource.error)}
          onRetry={resource.reload}
        />
      ) : null}
      {!resource.data && resource.status !== 'error' ? <LoadingBlock rows={3} /> : null}
      {resource.data ? (
        <Panel flush>
          {resource.data.items.length === 0 ? (
            <p role="status" className="p-8 text-center text-fg-secondary">
              Chưa có hội viên để tổng hợp hoạt động.
            </p>
          ) : (
            <DataTable
              caption="Tổng hợp hoạt động và gợi ý chăm sóc hội viên"
              rows={resource.data.items}
              rowKey={(item) => item.companyId}
              columns={[
                {
                  header: 'Tình hình tham gia được ghi nhận',
                  cell: (item) => (
                    <div className="min-w-64 space-y-3">
                      <div className="space-y-1">
                        {item.membershipId ? (
                          <Link
                            className="font-semibold text-primary hover:underline"
                            to={`/association/memberships/${encodeURIComponent(item.membershipId)}`}
                          >
                            <EntityName
                              kind="membership"
                              id={item.membershipId}
                              name={item.companyName}
                            />
                          </Link>
                        ) : (
                          <EntityName kind="company" id={item.companyId} name={item.companyName} />
                        )}
                        {item.industries.length ? (
                          <p className="text-caption text-fg-muted">{item.industries.join(', ')}</p>
                        ) : null}
                      </div>
                      {item.observations.length ? (
                        <ul className="list-disc space-y-2 pl-4 text-fg-secondary">
                          {item.observations.map((text) => (
                            <li key={text}>{text}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-fg-muted">
                          Chưa có bản tổng hợp AI. Chọn “AI phân tích” để xem hoạt động đã ghi nhận.
                        </p>
                      )}
                      {item.analyzedAt && item.facts ? (
                        <p className="text-caption text-fg-muted">
                          Kỳ số liệu: <When value={item.facts.windowStart} /> –{' '}
                          <When value={item.facts.windowEnd} />. Phân tích lúc{' '}
                          <When value={item.analyzedAt} />.
                        </p>
                      ) : null}
                    </div>
                  ),
                },
                {
                  header: 'Gợi ý chăm sóc hội viên',
                  cell: (item) => (
                    <MemberSupportActions
                      tenantId={tenantId}
                      item={item}
                      onUpdated={resource.reload}
                    />
                  ),
                },
              ]}
            />
          )}
          {resource.data.total > resource.data.size ? (
            <Pagination
              page={resource.data.page}
              totalPages={Math.ceil(resource.data.total / resource.data.size)}
              totalCount={resource.data.total}
              disabled={resource.status === 'loading'}
              onPageChange={setPage}
            />
          ) : null}
        </Panel>
      ) : null}
      <p className="text-caption text-fg-muted">
        Nội dung dựa trên số liệu tại thời điểm phân tích, giúp hiệp hội lựa chọn cách hỗ trợ; không
        chấm điểm hoặc kết luận ý định gia hạn của hội viên.
      </p>
    </div>
  );
}
export function EngagementPage() {
  const { tenantId } = useCommunityAuthority();
  return <EngagementWorkspace key={tenantId} tenantId={tenantId} />;
}
