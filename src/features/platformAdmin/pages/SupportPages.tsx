import { supportApi, SupportConversation } from '@/features/support';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { EntityName } from '@/features/directory';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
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
import {
  ClearFiltersButton,
  FilterSelect,
  FilterTabs,
  ListPanel,
  ListToolbar,
  SearchInput,
} from '@/shared/ui/ListToolbar';
import type { SupportRequestListItem } from '@/features/platform';
import { supportStatus, platformErrorMessage } from '@/features/platform';
import { platformPaths } from '../platformPaths';

/** `/admin/support-requests`: support requests from every tenant. */
export function SupportQueuePage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');

  const loader = useCallback(
    (signal: AbortSignal) =>
      supportApi.adminSupportRequests(
        {
          page,
          pageSize,
          search: search || undefined,
          status: statusFilter || undefined,
          channel: channelFilter || undefined,
        },
        signal,
      ),
    [page, pageSize, search, statusFilter, channelFilter],
  );
  const requests = useAsyncResource(loader);

  const filteredItems = requests.data?.items ?? [];
  const filtered = Boolean(search || statusFilter || channelFilter);

  return (
    <ManagementWorkspace
      category="Tiếp nhận & hỗ trợ"
      icon="help"
      header={
        <PageHeader
          title="Yêu cầu hỗ trợ"
          meta={
            requests.data ? (
              <span className="rounded-full bg-primary-subtle px-2 text-xs leading-[18px] font-semibold text-primary">
                {requests.data.totalCount.toLocaleString('vi-VN')}
              </span>
            ) : null
          }
          description="Yêu cầu gửi BizConnect từ hiệp hội và doanh nghiệp."
        />
      }
    >
      <ListPanel label="Danh sách yêu cầu hỗ trợ">
        <FilterTabs
          label="Trạng thái yêu cầu"
          value={statusFilter}
          options={[
            ['', 'Tất cả'],
            ['OPEN', 'Chờ xử lý'],
            ['IN_PROGRESS', 'Đang xử lý'],
            ['RESOLVED', 'Đã giải quyết'],
          ]}
          onChange={(value) => {
            setStatusFilter(value);
            setPage(1);
          }}
        />
        <ListToolbar>
          <SearchInput
            label="Tìm yêu cầu"
            placeholder="Tiêu đề yêu cầu"
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          <FilterSelect
            label="Người gửi"
            value={channelFilter}
            options={[
              ['', 'Tất cả'],
              ['AA_TO_SA', 'Hiệp hội'],
              ['BUSINESS_TO_SA', 'Doanh nghiệp'],
            ]}
            onChange={(value) => {
              setChannelFilter(value);
              setPage(1);
            }}
          />
          {filtered ? (
            <ClearFiltersButton
              onClick={() => {
                setSearch('');
                setStatusFilter('');
                setChannelFilter('');
                setPage(1);
              }}
            />
          ) : null}
        </ListToolbar>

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
              rowHref={(row) => platformPaths.supportRequest(row.supportRequestId)}
              columns={[
                {
                  header: 'Yêu cầu',
                  cell: (row) => (
                    <Link
                      to={platformPaths.supportRequest(row.supportRequestId)}
                      className="line-clamp-1 font-semibold text-fg hover:text-primary"
                    >
                      {row.subject}
                    </Link>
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
                    <span className="text-sm whitespace-nowrap text-fg-secondary tabular-nums">
                      {formatDateTime(row.createdAt)}
                    </span>
                  ),
                },
                {
                  header: 'Trạng thái',
                  cell: (row) => <StatusBadge {...supportStatus(row.status)} />,
                },
                {
                  header: 'Thao tác',
                  align: 'right',
                  cell: (row) => (
                    <Link
                      to={platformPaths.supportRequest(row.supportRequestId)}
                      aria-label={`Xem yêu cầu ${row.subject}`}
                      title="Xem yêu cầu"
                      className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                    >
                      <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                    </Link>
                  ),
                },
              ]}
            />
            <div className="border-t border-border">
              <Pagination
                page={requests.data.page}
                totalPages={requests.data.totalPages}
                totalCount={requests.data.totalCount}
                disabled={requests.status === 'loading'}
                onPageChange={setPage}
                pageSize={pageSize}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            </div>
          </>
        )}
      </ListPanel>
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
    (signal: AbortSignal) => supportApi.adminSupportRequest(id, signal),
    [id],
  );
  const request = useAsyncResource(loader);
  const data = request.data;
  if (request.status === 'error' && !data)
    return <ErrorBlock error={request.error} onRetry={request.reload} />;
  if (!data) return <LoadingBlock />;
  return (
    <ManagementWorkspace
      className="sa-support-detail"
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
            description={`Gửi lúc: ${formatDateTime(data.createdAt)}`}
          />
        </>
      }
      aside={
        <>
          <Panel title="Nội dung yêu cầu">
            <DetailList
              items={[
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
      <div className="sa-support-conversation">
        <SupportConversation
          key={id}
          data={data}
          onChange={(value) => request.setData(() => value)}
        />
      </div>
    </ManagementWorkspace>
  );
}
