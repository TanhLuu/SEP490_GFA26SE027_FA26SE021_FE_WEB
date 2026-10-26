import { supportRoutingApi } from '../api/supportRoutingApi';
import { SupportRelatedContext } from '../components/SupportRelatedContext';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  DetailList,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import { SupportConversation } from '../components/SupportConversation';
import type { SupportRequestListItem } from '../model/contracts';
import { supportStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { platformPaths } from '../platformPaths';

const PAGE_SIZE = 20;

/** `/admin/support-requests`: support requests from every tenant. */
export function SupportQueuePage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const categories = useAsyncResource(supportRoutingApi.adminOptions);

  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminSupportRequests(
        {
          page,
          pageSize: PAGE_SIZE,
          search: search || undefined,
          status: statusFilter || undefined,
          category: categoryFilter || undefined,
          channel: channelFilter || undefined,
        },
        signal,
      ),
    [page, search, statusFilter, categoryFilter, channelFilter],
  );
  const requests = useAsyncResource(loader);

  const allItems = requests.data?.items ?? [];
  const totalCount = requests.data?.totalCount ?? 0;
  const openCount = allItems.filter((i) => i.status === 'OPEN').length;
  const inProgressCount = allItems.filter((i) => i.status === 'IN_PROGRESS').length;
  const resolvedCount = allItems.filter(
    (i) => i.status === 'RESOLVED' || i.status === 'CLOSED',
  ).length;

  const filteredItems = allItems;

  return (
    <ManagementWorkspace
      category="Tiếp nhận & hỗ trợ"
      icon="help"
      header={
        <>
          <PageHeader
            title="Yêu cầu hỗ trợ"
            description="Xử lý các yêu cầu thuộc trách nhiệm BizConnect từ hiệp hội và doanh nghiệp."
          />
        </>
      }
      summary={
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Tổng yêu cầu
              </p>
              <p className="mt-2 text-2xl font-bold text-fg">{!requests.data ? '—' : totalCount}</p>
              <span className="text-xs text-fg-muted">Khớp bộ lọc hiện tại</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-amber-600 uppercase tracking-wider">
                Chờ tiếp nhận
              </p>
              <p className="mt-2 text-2xl font-bold text-amber-600">
                {!requests.data ? '—' : openCount}
              </p>
              <span className="text-xs text-fg-muted">Trong trang hiện tại</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-blue-600 uppercase tracking-wider">
                Đang xử lý
              </p>
              <p className="mt-2 text-2xl font-bold text-blue-600">
                {!requests.data ? '—' : inProgressCount}
              </p>
              <span className="text-xs text-fg-muted">Trong trang hiện tại</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-emerald-600 uppercase tracking-wider">
                Đã giải quyết
              </p>
              <p className="mt-2 text-2xl font-bold text-emerald-600">
                {!requests.data ? '—' : resolvedCount}
              </p>
              <span className="text-xs text-fg-muted">Hoàn tất hỗ trợ</span>
            </div>
          </div>
        </>
      }
      toolbar={
        <>
          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-fg-muted">
                  <Icon name="search" className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  className="w-full min-h-11 rounded-lg border border-border bg-page pl-9 pr-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary shadow-xs transition-colors"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Tìm theo tiêu đề yêu cầu hoặc phân loại..."
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="min-h-11 rounded-lg border border-border bg-page px-3 py-2 text-sm text-fg focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary shadow-xs"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="OPEN">Chờ tiếp nhận (OPEN)</option>
                  <option value="IN_PROGRESS">Đang xử lý (IN_PROGRESS)</option>
                  <option value="RESOLVED">Đã giải quyết (RESOLVED)</option>
                  <option value="CLOSED">Đã đóng (CLOSED)</option>
                  <option value="WAITING_FOR_AA">Chờ người gửi phản hồi</option>
                  <option value="CANCELLED">Đã hủy</option>
                </select>

                <select
                  aria-label="Lọc loại vấn đề"
                  value={categoryFilter}
                  onChange={(event) => {
                    setCategoryFilter(event.target.value);
                    setPage(1);
                  }}
                  className="min-h-11 rounded-lg border border-border bg-page px-3 py-2"
                >
                  <option value="">Tất cả loại vấn đề</option>
                  {(categories.data ?? []).map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Lọc luồng hỗ trợ"
                  value={channelFilter}
                  onChange={(event) => {
                    setChannelFilter(event.target.value);
                    setPage(1);
                  }}
                  className="min-h-11 rounded-lg border border-border bg-page px-3 py-2"
                >
                  <option value="">Tất cả luồng gửi BizConnect</option>
                  <option value="AA_TO_SA">Hiệp hội → BizConnect</option>
                  <option value="BUSINESS_TO_SA">Doanh nghiệp → BizConnect</option>
                </select>
                {(search || statusFilter || categoryFilter || channelFilter) && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('');
                      setCategoryFilter('');
                      setChannelFilter('');
                      setPage(1);
                    }}
                  >
                    Đặt lại
                  </Button>
                )}
              </div>
            </div>
          </div>
        </>
      }
    >
      <div className="rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-title font-semibold text-fg">Danh sách yêu cầu</h2>
          <span className="text-xs text-fg-muted font-medium">Tổng cộng: {totalCount}</span>
        </div>

        {requests.status === 'error' && !requests.data ? (
          <div className="p-6">
            <ErrorBlock
              error={requests.error}
              message={platformErrorMessage(requests.error)}
              onRetry={requests.reload}
            />
          </div>
        ) : !requests.data ? (
          <div className="p-8">
            <LoadingBlock />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-8">
            <EmptyBlock
              icon="help"
              title="Không tìm thấy yêu cầu hỗ trợ"
              description="Không có yêu cầu hỗ trợ nào khớp với bộ lọc đã chọn."
            />
          </div>
        ) : (
          <>
            <DataTable<SupportRequestListItem>
              caption="Yêu cầu hỗ trợ"
              rows={filteredItems}
              rowKey={(row) => row.supportRequestId}
              columns={[
                {
                  header: 'Yêu cầu',
                  cell: (row) => (
                    <div className="py-1">
                      <Link
                        to={platformPaths.supportRequest(row.supportRequestId)}
                        className="font-semibold text-fg hover:text-primary transition-colors line-clamp-1"
                      >
                        {row.subject}
                      </Link>
                      <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded bg-subtle text-fg-secondary font-medium">
                        {row.categoryLabel ?? row.category}
                      </span>
                    </div>
                  ),
                },
                {
                  header: 'Người gửi',
                  hideOnMobile: true,
                  cell: (row) => (
                    <Requester tenantId={row.tenantId} companyId={row.requesterCompanyId} />
                  ),
                },
                {
                  header: 'Gửi lúc',
                  hideOnMobile: true,
                  cell: (row) => (
                    <span className="text-xs text-fg-secondary">
                      {formatDateTime(row.createdAt)}
                    </span>
                  ),
                },
                {
                  header: 'Trạng thái',
                  cell: (row) => <StatusBadge {...supportStatus(row.status)} />,
                },
                {
                  header: '',
                  align: 'right',
                  cell: (row) => (
                    <Link
                      to={platformPaths.supportRequest(row.supportRequestId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
                    >
                      <span>Xem</span>
                      <Icon name="arrowRight" className="h-3.5 w-3.5" />
                    </Link>
                  ),
                },
              ]}
            />
            <div className="p-4 border-t border-border">
              <Pagination
                page={requests.data.page}
                totalPages={requests.data.totalPages}
                totalCount={requests.data.totalCount}
                disabled={requests.status === 'loading'}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </div>
    </ManagementWorkspace>
  );
}

/** Who asked: an association (AA channel) or a company (business owner channel). */
function Requester({
  tenantId,
  companyId,
}: {
  tenantId: string | null;
  companyId?: string | null;
}) {
  if (tenantId)
    return (
      <Link to={platformPaths.tenant(tenantId)} className="text-primary hover:underline">
        <EntityName kind="tenant" id={tenantId} />
      </Link>
    );
  if (companyId)
    return (
      <Link
        to={`/admin/companies/${encodeURIComponent(companyId)}`}
        className="text-primary hover:underline"
      >
        <EntityName kind="company" id={companyId} />
      </Link>
    );
  return <span>—</span>;
}

export function SupportDetailPage() {
  const { id = '' } = useParams();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminSupportRequest(id, signal),
    [id],
  );
  const request = useAsyncResource(loader);
  const action = useResourceAction(request.reload);
  const data = request.data;
  if (request.status === 'error' && !data)
    return <ErrorBlock error={request.error} onRetry={request.reload} />;
  if (!data) return <LoadingBlock />;
  return (
    <ManagementWorkspace
      category="Xử lý yêu cầu"
      icon="help"
      contextFirstOnMobile
      back={
        <>
          <div className="flex items-center gap-2 text-sm text-fg-muted">
            <Link
              className="inline-flex items-center gap-1.5 font-medium text-fg-secondary hover:text-primary transition-colors"
              to={platformPaths.support}
            >
              <Icon name="arrowLeft" className="h-4 w-4" />
              <span>Danh sách yêu cầu</span>
            </Link>
            <span>/</span>
            <span className="text-fg font-medium truncate max-w-md">{data.subject}</span>
          </div>
        </>
      }
      header={
        <>
          <PageHeader
            title={data.subject}
            meta={<StatusBadge {...supportStatus(data.status)} />}
            description={`Phân loại: ${data.categoryLabel ?? data.category} · Gửi lúc: ${formatDateTime(data.createdAt)}`}
            actions={
              data.status === 'OPEN' ? (
                <Button
                  loading={action.pending}
                  onClick={() =>
                    void action.execute(
                      (signal) => platformApi.supportTransition(id, 'start', signal),
                      {
                        success: 'Đã tiếp nhận yêu cầu.',
                        onSuccess: (value) => request.setData(() => value),
                        reloadOnSuccess: false,
                      },
                    )
                  }
                >
                  Tiếp nhận
                </Button>
              ) : null
            }
          />
        </>
      }
      feedback={
        <>
          <ActionFeedbackAlert feedback={action.feedback} />
        </>
      }
      aside={
        <>
          <Panel title="Nội dung yêu cầu">
            <DetailList
              items={[
                { label: 'Phân loại', value: data.categoryLabel ?? data.category },
                {
                  label: data.tenantId ? 'Hiệp hội' : 'Doanh nghiệp',
                  value: <Requester tenantId={data.tenantId} companyId={data.requesterCompanyId} />,
                },
                { label: 'Gửi lúc', value: formatDateTime(data.createdAt) },
                {
                  label: 'Mô tả',
                  value: <span className="whitespace-pre-line">{data.description}</span>,
                  wide: true,
                },
              ]}
            />
          </Panel>
        </>
      }
    >
      <SupportRelatedContext requestId={id} />
      <div className="sa-support-conversation">
        <SupportConversation
          key={id}
          data={data}
          onChange={(value) => request.setData(() => value)}
          onRefresh={request.reload}
        />
      </div>
    </ManagementWorkspace>
  );
}
